import { type CrmState, type ID, OPEN_STAGES } from './contracts'
import { serviceWindow } from './conversations'
import { slaOf } from './support'

/**
 * "Fila do dia": ONE ordered list of what needs a person now, across inbox, support, tasks,
 * leads and funnel. Pure and explainable: every item says why it is here. Urgency order:
 * a deadline already missed > a deadline closing today > things going cold.
 */

export type TodayKind = 'conversation' | 'ticket' | 'task' | 'lead' | 'deal' | 'order' | 'stock' | 'payment'
export type TodayUrgency = 'late' | 'now' | 'today' | 'cold'

export interface TodayItem {
  key: string
  kind: TodayKind
  urgency: TodayUrgency
  title: string
  reason: string
  href: string
  /** Deadline used to order items inside the same urgency (ISO). */
  dueAt: string | null
  ownerId: ID | null
  /** Label of the one-click action (Enter). */
  action: string
}

export const URGENCY_META: Record<TodayUrgency, { label: string; rank: number }> = {
  late: { label: 'Atrasado', rank: 0 },
  now: { label: 'Agora', rank: 1 },
  today: { label: 'Hoje', rank: 2 },
  cold: { label: 'Esfriando', rank: 3 },
}

export const KIND_LABEL: Record<TodayKind, string> = { conversation: 'Conversa', ticket: 'Atendimento', task: 'Tarefa', lead: 'Lead', deal: 'Oportunidade', order: 'Pedido', stock: 'Estoque', payment: 'Recebimento' }

/** Inside the same urgency, what touches a waiting customer comes first. */
const KIND_WEIGHT: Record<TodayKind, number> = { conversation: 0, order: 1, ticket: 2, payment: 3, lead: 4, task: 5, stock: 6, deal: 7 }

const ACTION: Record<TodayKind, string> = { conversation: 'Responder', ticket: 'Abrir atendimento', task: 'Abrir tarefa', lead: 'Fazer contato', deal: 'Retomar', order: 'Confirmar pedido', stock: 'Repor', payment: 'Cobrar' }

const H = 3_600_000
const D = 24 * H

function endOfDay(nowMs: number) {
  const d = new Date(nowMs)
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

export function todayQueue(state: CrmState, nowMs: number, nameOf: (customerId: ID | null) => string): TodayItem[] {
  const eod = endOfDay(nowMs)
  const items: TodayItem[] = []

  for (const c of state.conversations ?? []) {
    if (c.status === 'closed' || c.lastDirection !== 'in' || c.unread === 0) continue
    const w = serviceWindow(c, nowMs)
    const closing = w.open && w.remainingMs < 4 * H
    items.push({
      key: `conv:${c.id}`,
      kind: 'conversation',
      urgency: !w.open ? 'late' : closing ? 'now' : 'today',
      title: `Responder ${nameOf(c.customerId)}`,
      reason: !w.open ? 'A janela de 24 h fechou: só com modelo aprovado.' : closing ? `A janela fecha em ${Math.max(1, Math.round(w.remainingMs / 60_000))} min.` : `${c.unread} mensagem(ns) sem resposta.`,
      href: `/crm/inbox/${c.id}`,
      dueAt: w.closesAt,
      ownerId: c.assigneeId, action: ACTION.conversation,
    })
  }

  for (const t of state.tickets ?? []) {
    if (t.status === 'solved') continue
    const s = slaOf(t, nowMs)
    if (s.status !== 'breached' && s.status !== 'near') continue
    items.push({
      key: `tkt:${t.id}`,
      kind: 'ticket',
      urgency: s.status === 'breached' ? 'late' : 'now',
      title: `#${t.number} ${t.subject}`,
      reason: s.status === 'breached' ? `Prazo de ${s.phase === 'first-response' ? 'primeira resposta' : 'solução'} estourado.` : `Prazo de ${s.phase === 'first-response' ? 'primeira resposta' : 'solução'} perto do fim.`,
      href: `/crm/support/${t.id}`,
      dueAt: s.dueAt,
      ownerId: t.assigneeId, action: ACTION.ticket,
    })
  }

  for (const t of state.tasks) {
    if (t.done) continue
    const due = Date.parse(t.dueAt)
    if (due > eod) continue
    items.push({ key: `task:${t.id}`, kind: 'task', urgency: due < nowMs ? 'late' : 'today', title: t.title, reason: due < nowMs ? 'Venceu e ainda está aberta.' : 'Vence hoje.', href: '/crm/tasks', dueAt: t.dueAt, ownerId: t.assigneeId, action: ACTION.task })
  }

  for (const l of state.leads ?? []) {
    if (l.status !== 'new') continue
    const age = nowMs - Date.parse(l.createdAt)
    if (age < 2 * H) continue
    items.push({ key: `lead:${l.id}`, kind: 'lead', urgency: age > D ? 'late' : 'today', title: `Primeiro contato com ${l.name}`, reason: `Lead novo há ${age > D ? `${Math.floor(age / D)} dia(s)` : `${Math.floor(age / H)} h`} sem contato.`, href: `/crm/leads/${l.id}`, dueAt: new Date(Date.parse(l.createdAt) + D).toISOString(), ownerId: l.ownerId, action: ACTION.lead })
  }

  for (const d of state.deals) {
    if (!OPEN_STAGES.includes(d.stage)) continue
    const idle = nowMs - Date.parse(d.updatedAt)
    if (idle < 7 * D) continue
    items.push({ key: `deal:${d.id}`, kind: 'deal', urgency: 'cold', title: d.title, reason: `Parada há ${Math.floor(idle / D)} dias.`, href: '/crm/pipeline', dueAt: d.updatedAt, ownerId: d.ownerId, action: ACTION.deal })
  }

  return rankActions(items)
}

/**
 * Pure ranking of the next best actions: urgency, then who is waiting (kind), then the closest
 * deadline, then a stable key. Snoozed keys sink to the end; done keys leave the list.
 */
export function rankActions(items: readonly TodayItem[], o: { snoozed?: ReadonlySet<string>; done?: ReadonlySet<string> } = {}): TodayItem[] {
  const snoozed = o.snoozed ?? new Set<string>()
  const done = o.done ?? new Set<string>()
  return items
    .filter((i) => !done.has(i.key))
    .slice()
    .sort(
      (a, b) =>
        Number(snoozed.has(a.key)) - Number(snoozed.has(b.key)) ||
        URGENCY_META[a.urgency].rank - URGENCY_META[b.urgency].rank ||
        KIND_WEIGHT[a.kind] - KIND_WEIGHT[b.kind] ||
        (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9') ||
        a.key.localeCompare(b.key),
    )
}

/** ERP signals that belong in the same queue (read through the port, never from CRM tables). */
export interface ErpSignals {
  pendingOrders: { id: ID; number: number; customerName: string | null; createdAt: string }[]
  criticalStock: { id: ID; name: string; status: 'low' | 'out' }[]
  unpaidCompleted: { id: ID; number: number; customerName: string | null; completedAt: string | null }[]
}

export function erpActions(s: ErpSignals, nowMs: number): TodayItem[] {
  const items: TodayItem[] = []
  for (const o of s.pendingOrders) {
    const waitMin = Math.max(0, Math.round((nowMs - Date.parse(o.createdAt)) / 60_000))
    items.push({ key: `order:${o.id}`, kind: 'order', urgency: waitMin > 15 ? 'late' : 'now', title: `Pedido #${o.number}${o.customerName ? ` · ${o.customerName}` : ''}`, reason: waitMin > 15 ? `Esperando confirmação há ${waitMin} min.` : 'Acabou de chegar.', href: `/erp/orders/${o.id}`, dueAt: o.createdAt, ownerId: null, action: ACTION.order })
  }
  for (const i of s.criticalStock) {
    items.push({ key: `stock:${i.id}`, kind: 'stock', urgency: i.status === 'out' ? 'now' : 'today', title: `${i.name} ${i.status === 'out' ? 'acabou' : 'está acabando'}`, reason: i.status === 'out' ? 'Sem saldo: pode travar vendas e produção.' : 'Abaixo do mínimo definido.', href: '/erp/stock', dueAt: null, ownerId: null, action: ACTION.stock })
  }
  for (const o of s.unpaidCompleted) {
    items.push({ key: `pay:${o.id}`, kind: 'payment', urgency: 'today', title: `Receber pedido #${o.number}${o.customerName ? ` · ${o.customerName}` : ''}`, reason: 'Entregue e ainda sem pagamento confirmado.', href: `/erp/orders/${o.id}`, dueAt: o.completedAt, ownerId: null, action: ACTION.payment })
  }
  return items
}
