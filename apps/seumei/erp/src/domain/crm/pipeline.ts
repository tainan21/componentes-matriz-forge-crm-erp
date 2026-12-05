import type { z } from 'zod'
import { dueEvents, markDeliveredKeys, markFailedKeys, retryKey } from '@/domain/events/outbox'
import {
  type CrmEvent,
  type CrmState,
  type CrmTask,
  type Deal,
  type DealEvent,
  type DealInput,
  DealInputSchema,
  type DealStage,
  DealStageSchema,
  type ErpTaskRef,
  type InteractionInput,
  InteractionInputSchema,
  LOST_REASONS,
  OPEN_STAGES,
  STAGE_PROBABILITY,
  type TaskInput,
  TaskInputSchema,
} from './contracts'

/**
 * Pure CRM reducers. Each returns a NEW state (or the same reference when nothing changed),
 * validates its input and never touches ERP-owned data. The store (mocks/crm-store) persists;
 * a real backend would run the same functions behind its endpoints.
 */

export class CrmError extends Error {
  constructor(
    message: string,
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message)
  }
}

export interface CrmCtx {
  now: string
  newId: (prefix: string) => string
}

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {}
  for (const i of issues) out[i.path.map(String).join('.') || '_'] ??= i.message
  return out
}

function parse<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const r = schema.safeParse(raw)
  if (!r.success) throw new CrmError('Revise os campos destacados.', fieldErrors(r.error.issues))
  return r.data
}

export const isOpen = (d: Pick<Deal, 'stage'>) => OPEN_STAGES.includes(d.stage)

export function createDeal(state: CrmState, raw: DealInput, ctx: CrmCtx): { state: CrmState; deal: Deal } {
  const input = parse(DealInputSchema, raw)
  const deal: Deal = {
    id: ctx.newId('deal'),
    customerId: input.customerId,
    title: input.title,
    valueCents: input.valueCents,
    stage: input.stage,
    ownerId: input.ownerId,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    closedAt: input.stage === 'won' || input.stage === 'lost' ? ctx.now : null,
    lostReason: null,
    version: 1,
  }
  let next: CrmState = { ...state, deals: [deal, ...state.deals] }
  if (deal.stage === 'won') next = enqueue(next, deal, 'deal.won', ctx)
  return { state: next, deal }
}

function enqueue(state: CrmState, deal: Deal, type: DealEvent['type'], ctx: CrmCtx): CrmState {
  const idempotencyKey = `${deal.id}:${type === 'deal.won' ? 'won' : 'lost'}`
  if (state.outbox.some((e) => e.idempotencyKey === idempotencyKey)) return state
  const event: DealEvent = {
    id: ctx.newId('evt'),
    type,
    idempotencyKey,
    version: deal.version,
    at: ctx.now,
    payload: { dealId: deal.id, customerId: deal.customerId, title: deal.title, valueCents: deal.valueCents },
    deliveredAt: null,
  }
  return { ...state, outbox: [...state.outbox, event] }
}

/**
 * Moves a deal. Won/lost close it (and emit one event each, ever). Reopening a closed deal clears
 * `closedAt` but never emits a second event: the ERP already acted on the first one.
 */
export function moveDeal(state: CrmState, id: string, rawStage: DealStage, ctx: CrmCtx, lostReason?: string): CrmState {
  const stage = parse(DealStageSchema, rawStage)
  const current = state.deals.find((d) => d.id === id)
  if (!current) throw new CrmError('Oportunidade não encontrada.')
  if (current.stage === stage) return state
  const closing = stage === 'won' || stage === 'lost'
  const deal: Deal = {
    ...current,
    stage,
    updatedAt: ctx.now,
    closedAt: closing ? ctx.now : null,
    lostReason: stage === 'lost' ? (lostReason?.trim().slice(0, 200) || 'Sem motivo informado') : null,
    version: current.version + 1,
  }
  let next: CrmState = { ...state, deals: state.deals.map((d) => (d.id === id ? deal : d)) }
  if (stage === 'won') next = enqueue(next, deal, 'deal.won', ctx)
  if (stage === 'lost') next = enqueue(next, deal, 'deal.lost', ctx)
  return next
}

export function addTask(state: CrmState, raw: TaskInput, ctx: CrmCtx): { state: CrmState; task: CrmTask } {
  const input = parse(TaskInputSchema, raw)
  const task: CrmTask = { id: ctx.newId('tsk'), ...input, dueAt: new Date(input.dueAt).toISOString(), done: false, doneAt: null, origin: 'crm' }
  return { state: { ...state, tasks: [task, ...state.tasks] }, task }
}

export function toggleTask(state: CrmState, id: string, ctx: CrmCtx): CrmState {
  if (!state.tasks.some((t) => t.id === id)) throw new CrmError('Tarefa não encontrada.')
  return { ...state, tasks: state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: t.done ? null : ctx.now } : t)) }
}

export function logInteraction(state: CrmState, raw: InteractionInput, actorId: string, ctx: CrmCtx): CrmState {
  const input = parse(InteractionInputSchema, raw)
  return { ...state, interactions: [{ id: ctx.newId('int'), ...input, at: ctx.now, actorId }, ...state.interactions] }
}

/**
 * One-time migration of the ERP's legacy tasks into the CRM (owner decision: tasks belong to the CRM).
 * Idempotent by ERP task id: running it again never duplicates.
 */
export function importErpTasks(state: CrmState, erpTasks: readonly ErpTaskRef[]): CrmState {
  const seen = new Set(state.importedErpTaskIds)
  const fresh = erpTasks.filter((t) => !seen.has(t.id) && !state.tasks.some((x) => x.id === t.id))
  if (!fresh.length && erpTasks.every((t) => seen.has(t.id))) return state
  const imported: CrmTask[] = fresh.map((t) => ({ id: t.id, customerId: t.customerId, dealId: null, title: t.title, dueAt: t.dueAt, done: t.done, doneAt: t.done ? t.dueAt : null, assigneeId: t.assigneeId, origin: 'erp-import' }))
  return { ...state, tasks: [...state.tasks, ...imported], importedErpTaskIds: [...new Set([...state.importedErpTaskIds, ...erpTasks.map((t) => t.id)])] }
}

/** Events ready to send (not delivered, not parked as failed). */
export function pendingEvents(state: CrmState): CrmEvent[] {
  return dueEvents(state.outbox)
}

export function markDelivered(state: CrmState, keys: readonly string[], now: string): CrmState {
  const outbox = markDeliveredKeys(state.outbox, keys, now)
  return outbox === state.outbox ? state : { ...state, outbox: [...outbox] }
}

export function markFailed(state: CrmState, failures: readonly { key: string; error: string }[], now: string): CrmState {
  const outbox = markFailedKeys(state.outbox, failures, now)
  return outbox === state.outbox ? state : { ...state, outbox: [...outbox] }
}

export function retryEvent(state: CrmState, key: string): CrmState {
  const outbox = retryKey(state.outbox, key)
  return outbox === state.outbox ? state : { ...state, outbox: [...outbox] }
}

/* ---------- Read models ---------- */

export interface CrmMetrics {
  openCount: number
  openValueCents: number
  wonValueCents30d: number
  wonCount30d: number
  /** Won / (won + lost) over the last 30 days. Null when nothing closed. */
  winRate30d: number | null
  openTasks: number
  overdueTasks: number
  byStage: Record<DealStage, { count: number; valueCents: number }>
}

export function crmMetrics(state: CrmState, nowMs: number): CrmMetrics {
  const since = nowMs - 30 * 86_400_000
  const byStage = Object.fromEntries((['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as DealStage[]).map((s) => [s, { count: 0, valueCents: 0 }])) as CrmMetrics['byStage']
  for (const d of state.deals) {
    byStage[d.stage].count++
    byStage[d.stage].valueCents += d.valueCents
  }
  const open = state.deals.filter(isOpen)
  const closed30 = state.deals.filter((d) => d.closedAt && Date.parse(d.closedAt) >= since)
  const won30 = closed30.filter((d) => d.stage === 'won')
  const lost30 = closed30.filter((d) => d.stage === 'lost')
  const openTasks = state.tasks.filter((t) => !t.done)
  return {
    openCount: open.length,
    openValueCents: open.reduce((a, d) => a + d.valueCents, 0),
    wonValueCents30d: won30.reduce((a, d) => a + d.valueCents, 0),
    wonCount30d: won30.length,
    winRate30d: won30.length + lost30.length ? won30.length / (won30.length + lost30.length) : null,
    openTasks: openTasks.length,
    overdueTasks: openTasks.filter((t) => Date.parse(t.dueAt) < nowMs).length,
    byStage,
  }
}

export interface PipelineForecast {
  /** Soma das oportunidades abertas, sem ponderar. */
  openValueCents: number
  /** Valor esperado: cada oportunidade aberta vezes a chance da etapa. */
  weightedValueCents: number
  byStage: { stage: DealStage; count: number; valueCents: number; weightedCents: number; probability: number }[]
}

export function pipelineForecast(state: CrmState): PipelineForecast {
  const byStage = OPEN_STAGES.map((stage) => {
    const deals = state.deals.filter((d) => d.stage === stage)
    const valueCents = deals.reduce((a, d) => a + d.valueCents, 0)
    const probability = STAGE_PROBABILITY[stage]
    return { stage, count: deals.length, valueCents, probability, weightedCents: Math.round(valueCents * probability) }
  })
  return {
    openValueCents: byStage.reduce((a, s) => a + s.valueCents, 0),
    weightedValueCents: byStage.reduce((a, s) => a + s.weightedCents, 0),
    byStage,
  }
}

/** Motivos de perda agrupados (sem diferenciar maiúsculas), do mais frequente ao menos. */
export function lostReasonBreakdown(state: CrmState): { reason: string; count: number; valueCents: number }[] {
  const groups = new Map<string, { reason: string; count: number; valueCents: number }>()
  for (const d of state.deals) {
    if (d.stage !== 'lost') continue
    const raw = d.lostReason?.trim() || 'Sem motivo informado'
    const key = raw.toLocaleLowerCase('pt-BR')
    const reason = LOST_REASONS.find((r) => r.toLocaleLowerCase('pt-BR') === key) ?? raw
    const g = groups.get(key) ?? { reason, count: 0, valueCents: 0 }
    g.count++
    g.valueCents += d.valueCents
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.valueCents - a.valueCents)
}

export interface CustomerCrmSummary {
  openDeals: Deal[]
  wonCents: number
  openTasks: CrmTask[]
  nextTask: CrmTask | null
  lastInteractionAt: string | null
  /** Most recent CRM change for this customer: shown as "atualizado em" in the ERP. */
  updatedAt: string | null
  /** From `order.completed` (ERP is the owner). Null until the first completed order arrives. */
  ltvCents: number | null
  lastOrderAt: string | null
}

export function customerSummary(state: CrmState, customerId: string): CustomerCrmSummary {
  const deals = state.deals.filter((d) => d.customerId === customerId)
  const tasks = state.tasks.filter((t) => t.customerId === customerId)
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  const interactions = state.interactions.filter((i) => i.customerId === customerId)
  const stamps = [...deals.map((d) => d.updatedAt), ...interactions.map((i) => i.at), ...tasks.map((t) => t.doneAt ?? t.dueAt)].sort()
  return {
    openDeals: deals.filter(isOpen),
    wonCents: deals.filter((d) => d.stage === 'won').reduce((a, d) => a + d.valueCents, 0),
    openTasks,
    nextTask: openTasks[0] ?? null,
    lastInteractionAt: interactions.map((i) => i.at).sort().at(-1) ?? null,
    updatedAt: stamps.at(-1) ?? null,
    ltvCents: state.customerFacts?.[customerId]?.ltvCents ?? null,
    lastOrderAt: state.customerFacts?.[customerId]?.lastOrderAt ?? null,
  }
}
