import { type CrmState, type ID, OPEN_STAGES } from './contracts'
import { serviceWindow } from './conversations'
import { slaOf } from './support'

/**
 * "Fila do dia": ONE ordered list of what needs a person now, across inbox, support, tasks,
 * leads and funnel. Pure and explainable: every item says why it is here. Urgency order:
 * a deadline already missed > a deadline closing today > things going cold.
 */

export type TodayKind = 'conversation' | 'ticket' | 'task' | 'lead' | 'deal'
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
}

export const URGENCY_META: Record<TodayUrgency, { label: string; rank: number }> = {
  late: { label: 'Atrasado', rank: 0 },
  now: { label: 'Agora', rank: 1 },
  today: { label: 'Hoje', rank: 2 },
  cold: { label: 'Esfriando', rank: 3 },
}

export const KIND_LABEL: Record<TodayKind, string> = { conversation: 'Conversa', ticket: 'Atendimento', task: 'Tarefa', lead: 'Lead', deal: 'Oportunidade' }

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
      ownerId: c.assigneeId,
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
      ownerId: t.assigneeId,
    })
  }

  for (const t of state.tasks) {
    if (t.done) continue
    const due = Date.parse(t.dueAt)
    if (due > eod) continue
    items.push({ key: `task:${t.id}`, kind: 'task', urgency: due < nowMs ? 'late' : 'today', title: t.title, reason: due < nowMs ? 'Venceu e ainda está aberta.' : 'Vence hoje.', href: '/crm/tasks', dueAt: t.dueAt, ownerId: t.assigneeId })
  }

  for (const l of state.leads ?? []) {
    if (l.status !== 'new') continue
    const age = nowMs - Date.parse(l.createdAt)
    if (age < 2 * H) continue
    items.push({ key: `lead:${l.id}`, kind: 'lead', urgency: age > D ? 'late' : 'today', title: `Primeiro contato com ${l.name}`, reason: `Lead novo há ${age > D ? `${Math.floor(age / D)} dia(s)` : `${Math.floor(age / H)} h`} sem contato.`, href: `/crm/leads/${l.id}`, dueAt: new Date(Date.parse(l.createdAt) + D).toISOString(), ownerId: l.ownerId })
  }

  for (const d of state.deals) {
    if (!OPEN_STAGES.includes(d.stage)) continue
    const idle = nowMs - Date.parse(d.updatedAt)
    if (idle < 7 * D) continue
    items.push({ key: `deal:${d.id}`, kind: 'deal', urgency: 'cold', title: d.title, reason: `Parada há ${Math.floor(idle / D)} dias.`, href: '/crm/pipeline', dueAt: d.updatedAt, ownerId: d.ownerId })
  }

  return items.sort((a, b) => URGENCY_META[a.urgency].rank - URGENCY_META[b.urgency].rank || (a.dueAt ?? '').localeCompare(b.dueAt ?? ''))
}
