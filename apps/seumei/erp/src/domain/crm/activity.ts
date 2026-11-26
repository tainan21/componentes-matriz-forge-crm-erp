import { type CrmState, type ID, INTERACTION_META, STAGE_META } from './contracts'

/**
 * 360 history of one customer: CRM facts (conversations, contacts, deals, tasks, tickets, lead)
 * merged with what the ERP reports (orders, notes). Pure and React-free; the screen adds icons.
 * Each entry says where it came from, so nothing looks like it was typed twice.
 */

export type ActivitySourceId = 'conversa' | 'contato' | 'negocio' | 'tarefa' | 'atendimento' | 'pedido' | 'erp' | 'lead'

export const ACTIVITY_SOURCES: readonly { id: ActivitySourceId; label: string; owner: 'crm' | 'erp' }[] = [
  { id: 'conversa', label: 'WhatsApp', owner: 'crm' },
  { id: 'contato', label: 'Contatos', owner: 'crm' },
  { id: 'negocio', label: 'Negócios', owner: 'crm' },
  { id: 'tarefa', label: 'Tarefas', owner: 'crm' },
  { id: 'atendimento', label: 'Atendimentos', owner: 'crm' },
  { id: 'lead', label: 'Lead', owner: 'crm' },
  { id: 'pedido', label: 'Pedidos (ERP)', owner: 'erp' },
  { id: 'erp', label: 'Notas do ERP', owner: 'erp' },
]

export interface ActivityEntry {
  id: string
  at: string
  source: ActivitySourceId
  title: string
  body?: string
  href?: string
}

export interface ErpHistoryInput {
  orders: readonly { id: string; number: number; at: string; totalCents: number; status: string; simulated: boolean }[]
  notes: readonly { id: string; at: string; text: string }[]
}

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const ORDER_STATUS: Record<string, string> = { completed: 'concluído', canceled: 'cancelado', pending: 'em aberto', confirmed: 'confirmado', preparing: 'em preparo', ready: 'pronto' }

export function customerActivity(state: CrmState, customerId: ID, erp: ErpHistoryInput, opts: { messages?: number } = {}): ActivityEntry[] {
  const out: ActivityEntry[] = []
  const conv = (state.conversations ?? []).find((c) => c.customerId === customerId)
  if (conv) {
    const msgs = (state.messages ?? []).filter((m) => m.conversationId === conv.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, opts.messages ?? 8)
    for (const m of msgs)
      out.push({
        id: m.id,
        at: m.at,
        source: 'conversa',
        title: m.direction === 'in' ? 'Mensagem do cliente' : m.direction === 'note' ? 'Nota interna na conversa' : m.templateName ? `Modelo enviado: ${m.templateName}` : 'Resposta enviada',
        body: m.text,
        href: `/crm/inbox/${conv.id}`,
      })
  }
  for (const i of state.interactions.filter((x) => x.customerId === customerId)) out.push({ id: i.id, at: i.at, source: 'contato', title: INTERACTION_META[i.kind].label, body: i.text })
  for (const d of state.deals.filter((x) => x.customerId === customerId)) {
    out.push({ id: `${d.id}:created`, at: d.createdAt, source: 'negocio', title: `Negócio aberto: ${d.title}`, body: brl(d.valueCents), href: '/crm/pipeline' })
    if (d.closedAt) out.push({ id: `${d.id}:closed`, at: d.closedAt, source: 'negocio', title: `${STAGE_META[d.stage].label}: ${d.title}`, body: d.lostReason ?? brl(d.valueCents), href: '/crm/pipeline' })
  }
  for (const t of state.tasks.filter((x) => x.customerId === customerId)) out.push({ id: t.id, at: t.doneAt ?? t.dueAt, source: 'tarefa', title: t.done ? `Tarefa concluída: ${t.title}` : `Tarefa: ${t.title}` })
  for (const k of (state.tickets ?? []).filter((x) => x.customerId === customerId)) {
    out.push({ id: `${k.id}:opened`, at: k.createdAt, source: 'atendimento', title: `Atendimento #${k.number} aberto`, body: k.subject, href: `/crm/support/${k.id}` })
    if (k.solvedAt) out.push({ id: `${k.id}:solved`, at: k.solvedAt, source: 'atendimento', title: `Atendimento #${k.number} resolvido`, body: k.subject, href: `/crm/support/${k.id}` })
  }
  for (const l of (state.leads ?? []).filter((x) => x.customerId === customerId && x.convertedAt)) out.push({ id: `${l.id}:converted`, at: l.convertedAt as string, source: 'lead', title: 'Virou cliente (lead convertido)', body: l.interest || undefined, href: `/crm/leads/${l.id}` })
  for (const o of erp.orders) out.push({ id: o.id, at: o.at, source: 'pedido', title: `Pedido #${o.number} ${ORDER_STATUS[o.status] ?? o.status}`, body: o.simulated ? `${brl(o.totalCents)} · demonstrativo` : brl(o.totalCents) })
  // ERP notes that mirror CRM events (note_<key>) are already shown from the CRM side.
  for (const n of erp.notes.filter((x) => !x.id.startsWith('note_'))) out.push({ id: n.id, at: n.at, source: 'erp', title: 'Anotação no ERP', body: n.text })
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
