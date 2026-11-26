import { z } from 'zod'
import { type Article, type CrmState, type CustomerRef, type ID, type Ticket, type TicketEvent, type TicketPriority, TICKET_PRIORITIES, type TicketReply } from './contracts'
import { type CrmCtx, CrmError } from './pipeline'

/**
 * Support (owner: CRM): tickets with SLA and a knowledge base. Opening and solving a ticket tell
 * the ERP (`ticket.opened` / `ticket.solved`, fixed idempotency keys) so the customer record there
 * shows that a case exists. SLA math is pure and uses wall-clock hours (simple and explainable).
 */

export const PRIORITY_META: Record<TicketPriority, { label: string; firstResponseH: number; resolveH: number; tone: 'neutral' | 'info' | 'warning' | 'danger' }> = {
  low: { label: 'Baixa', firstResponseH: 24, resolveH: 72, tone: 'neutral' },
  normal: { label: 'Normal', firstResponseH: 8, resolveH: 48, tone: 'info' },
  high: { label: 'Alta', firstResponseH: 4, resolveH: 24, tone: 'warning' },
  urgent: { label: 'Urgente', firstResponseH: 1, resolveH: 8, tone: 'danger' },
}

export const TICKET_STATUS_META = {
  open: { label: 'Aberto', tone: 'info' },
  pending: { label: 'Aguardando cliente', tone: 'neutral' },
  solved: { label: 'Resolvido', tone: 'success' },
} as const

const H = 3_600_000
const list = (s: CrmState) => s.tickets ?? []

/* ---------- SLA (pure) ---------- */

export type SlaStatus = 'ok' | 'near' | 'breached' | 'met' | 'paused'

export interface Sla {
  /** Which clock is running. */
  phase: 'first-response' | 'resolution' | 'done'
  status: SlaStatus
  dueAt: string | null
  /** Ms left (negative when late). Null when done/paused. */
  remainingMs: number | null
}

/** "near" = less than 25% of the window left. Waiting on the customer pauses the clock. */
export function slaOf(t: Pick<Ticket, 'priority' | 'createdAt' | 'firstResponseAt' | 'solvedAt' | 'status'>, nowMs: number): Sla {
  const meta = PRIORITY_META[t.priority]
  const created = Date.parse(t.createdAt)
  if (t.status === 'solved') {
    const ok = t.solvedAt ? Date.parse(t.solvedAt) - created <= meta.resolveH * H : true
    return { phase: 'done', status: ok ? 'met' : 'breached', dueAt: null, remainingMs: null }
  }
  const firstPhase = !t.firstResponseAt
  const windowMs = (firstPhase ? meta.firstResponseH : meta.resolveH) * H
  const due = created + windowMs
  const dueAt = new Date(due).toISOString()
  if (!firstPhase && t.status === 'pending') return { phase: 'resolution', status: 'paused', dueAt, remainingMs: null }
  const remainingMs = due - nowMs
  const status: SlaStatus = remainingMs < 0 ? 'breached' : remainingMs < windowMs * 0.25 ? 'near' : 'ok'
  return { phase: firstPhase ? 'first-response' : 'resolution', status, dueAt, remainingMs }
}

/** Open tickets near or past the deadline (nav badge, "Fila do dia"). */
export function ticketsAtRisk(state: CrmState, nowMs: number): Ticket[] {
  return list(state).filter((t) => t.status !== 'solved' && ['near', 'breached'].includes(slaOf(t, nowMs).status))
}

/** Breached first, then nearest deadline, then priority. */
export function sortTicketQueue(tickets: readonly Ticket[], nowMs: number): Ticket[] {
  const rank = (t: Ticket) => {
    const s = slaOf(t, nowMs)
    return t.status === 'solved' ? Number.MAX_SAFE_INTEGER : (s.remainingMs ?? 1e15)
  }
  return [...tickets].sort((a, b) => rank(a) - rank(b) || TICKET_PRIORITIES.indexOf(b.priority) - TICKET_PRIORITIES.indexOf(a.priority))
}

/* ---------- Reducers ---------- */

export const TicketInputSchema = z.object({
  customerId: z.string().min(1, 'Escolha o cliente.'),
  subject: z.string().trim().min(4, 'Descreva o assunto em poucas palavras.').max(120, 'Use no máximo 120 caracteres.'),
  text: z.string().trim().min(3, 'Conte o que aconteceu.').max(2000, 'Use no máximo 2000 caracteres.'),
  priority: z.enum(TICKET_PRIORITIES).default('normal'),
  orderId: z.string().min(1).nullable().default(null),
  assigneeId: z.string().min(1).nullable().default(null),
})
export type TicketInput = z.input<typeof TicketInputSchema>

function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {}
  for (const i of e.issues) out[i.path.map(String).join('.') || '_'] ??= i.message
  return out
}

function emit(state: CrmState, t: Ticket, type: TicketEvent['type'], ctx: CrmCtx): CrmState['outbox'] {
  const key = `${t.id}:${type === 'ticket.opened' ? 'opened' : 'solved'}`
  if (state.outbox.some((e) => e.idempotencyKey === key)) return state.outbox
  const event: TicketEvent = { id: ctx.newId('evt'), type, idempotencyKey: key, version: t.version, at: ctx.now, payload: { ticketId: t.id, customerId: t.customerId, subject: t.subject, orderId: t.orderId }, deliveredAt: null }
  return [...state.outbox, event]
}

export function openTicket(state: CrmState, raw: TicketInput, customers: readonly CustomerRef[], ctx: CrmCtx): { state: CrmState; ticket: Ticket } {
  const r = TicketInputSchema.safeParse(raw)
  if (!r.success) throw new CrmError('Revise os campos destacados.', fieldErrors(r.error))
  const v = r.data
  if (!customers.some((c) => c.id === v.customerId)) throw new CrmError('Cliente não encontrado no cadastro do ERP.', { customerId: 'Escolha um cliente da lista.' })
  const number = list(state).reduce((m, t) => Math.max(m, t.number), 1000) + 1
  const ticket: Ticket = {
    id: ctx.newId('tkt'),
    number,
    customerId: v.customerId,
    orderId: v.orderId,
    subject: v.subject,
    status: 'open',
    priority: v.priority,
    assigneeId: v.assigneeId,
    createdAt: ctx.now,
    firstResponseAt: null,
    solvedAt: null,
    replies: [{ id: ctx.newId('rep'), at: ctx.now, authorId: null, kind: 'customer', text: v.text }],
    version: 1,
  }
  const next = { ...state, tickets: [ticket, ...list(state)] }
  return { state: { ...next, outbox: emit(next, ticket, 'ticket.opened', ctx) }, ticket }
}

function patch(state: CrmState, id: ID, fn: (t: Ticket) => Ticket): CrmState {
  const t = list(state).find((x) => x.id === id)
  if (!t) throw new CrmError('Atendimento não encontrado.')
  const next = fn(t)
  return { ...state, tickets: list(state).map((x) => (x.id === id ? { ...next, version: t.version + 1 } : x)) }
}

/**
 * `agent` = public reply (stops the first-response clock and waits on the customer),
 * `note` = internal, `customer` = the customer answered (back to the queue).
 */
export function replyTicket(state: CrmState, id: ID, reply: { kind: TicketReply['kind']; text: string; authorId: ID | null }, ctx: CrmCtx): CrmState {
  const text = reply.text.trim()
  if (!text) throw new CrmError('Escreva a resposta antes de enviar.', { text: 'Escreva algo.' })
  if (text.length > 2000) throw new CrmError('Use no máximo 2000 caracteres.', { text: 'Texto longo demais.' })
  return patch(state, id, (t) => {
    if (t.status === 'solved' && reply.kind !== 'note') throw new CrmError('Reabra o atendimento para responder.')
    const r: TicketReply = { id: ctx.newId('rep'), at: ctx.now, authorId: reply.authorId, kind: reply.kind, text }
    return {
      ...t,
      replies: [...t.replies, r],
      firstResponseAt: reply.kind === 'agent' ? (t.firstResponseAt ?? ctx.now) : t.firstResponseAt,
      status: reply.kind === 'agent' ? 'pending' : reply.kind === 'customer' ? 'open' : t.status,
    }
  })
}

export function solveTicket(state: CrmState, id: ID, ctx: CrmCtx): CrmState {
  const next = patch(state, id, (t) => (t.status === 'solved' ? t : { ...t, status: 'solved', solvedAt: ctx.now }))
  const t = list(next).find((x) => x.id === id) as Ticket
  return { ...next, outbox: emit(next, t, 'ticket.solved', ctx) }
}

/** Reopening keeps the history; a second "solved" stays deduplicated by its key. */
export function reopenTicket(state: CrmState, id: ID): CrmState {
  return patch(state, id, (t) => ({ ...t, status: 'open', solvedAt: null }))
}

export function assignTicket(state: CrmState, id: ID, assigneeId: ID | null): CrmState {
  return patch(state, id, (t) => ({ ...t, assigneeId }))
}

export function setTicketPriority(state: CrmState, id: ID, priority: TicketPriority): CrmState {
  return patch(state, id, (t) => ({ ...t, priority }))
}

/* ---------- Knowledge ---------- */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
const STOP = new Set(['para', 'como', 'que', 'com', 'uma', 'meu', 'minha', 'nao', 'por', 'dos', 'das', 'tem', 'esta', 'pedido'])
const words = (s: string) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)))

/** Articles that share the most words with the text (title counts double). Pure. */
export function suggestArticles(articles: readonly Article[], text: string, opts: { limit?: number; publicOnly?: boolean } = {}): Article[] {
  const q = words(text)
  if (q.size === 0) return []
  return articles
    .filter((a) => !opts.publicOnly || a.visibility === 'public')
    .map((a) => {
      let score = 0
      for (const w of words(a.title)) if (q.has(w)) score += 2
      for (const w of words(a.body)) if (q.has(w)) score += 1
      return { a, score }
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, opts.limit ?? 3)
    .map((x) => x.a)
}

export const ArticleInputSchema = z.object({
  title: z.string().trim().min(4, 'Use pelo menos 4 caracteres.').max(120, 'Use no máximo 120 caracteres.'),
  category: z.string().trim().min(2, 'Escolha uma categoria.').max(40),
  body: z.string().trim().min(10, 'Escreva a resposta completa.').max(4000, 'Use no máximo 4000 caracteres.'),
  visibility: z.enum(['public', 'internal']).default('internal'),
})
export type ArticleInput = z.input<typeof ArticleInputSchema>

export function saveArticle(state: CrmState, raw: ArticleInput, ctx: CrmCtx, id?: ID): { state: CrmState; article: Article } {
  const r = ArticleInputSchema.safeParse(raw)
  if (!r.success) throw new CrmError('Revise os campos destacados.', fieldErrors(r.error))
  const current = (state.articles ?? []).find((a) => a.id === id)
  const article: Article = { id: current?.id ?? ctx.newId('art'), helpful: current?.helpful ?? 0, ...r.data, updatedAt: ctx.now }
  const rest = (state.articles ?? []).filter((a) => a.id !== article.id)
  return { state: { ...state, articles: [article, ...rest] }, article }
}

export function markHelpful(state: CrmState, id: ID): CrmState {
  return { ...state, articles: (state.articles ?? []).map((a) => (a.id === id ? { ...a, helpful: a.helpful + 1 } : a)) }
}

/* ---------- Demo seed ---------- */

const ARTICLE_SEEDS: Omit<Article, 'id' | 'updatedAt'>[] = [
  { title: 'Prazo de entrega e atraso', category: 'Entrega', visibility: 'public', helpful: 12, body: 'Entregamos em até 2 horas na região. Se o pedido atrasar mais de 30 minutos, avise o cliente pelo WhatsApp com a nova previsão e ofereça a taxa de entrega de volta.' },
  { title: 'Troca de produto com defeito', category: 'Trocas', visibility: 'public', helpful: 8, body: 'Produto com defeito pode ser trocado em até 7 dias com o número do pedido. Peça uma foto do item, registre no atendimento e combine a retirada ou a nova entrega.' },
  { title: 'Formas de pagamento aceitas', category: 'Pagamento', visibility: 'public', helpful: 5, body: 'Aceitamos Pix, cartão de crédito e débito e dinheiro na entrega. Pix tem confirmação na hora; para cartão na entrega, avise o entregador.' },
  { title: 'Como estornar um pagamento', category: 'Pagamento', visibility: 'internal', helpful: 3, body: 'O estorno é feito no ERP, na tela do pedido (Financeiro > Estorno). Pix volta em até 1 dia útil, cartão em até 2 faturas. Registre o estorno no atendimento.' },
  { title: 'Pedido para eventos e empresas', category: 'Vendas', visibility: 'public', helpful: 4, body: 'Para eventos acima de 30 pessoas pedimos 3 dias de antecedência e 50% de sinal. Empresas podem ter faturamento mensal após o primeiro pedido.' },
]

type TicketSeed = [subject: string, text: string, priority: TicketPriority, hoursAgo: number, replied: boolean, status: Ticket['status']]

const TICKET_SEEDS: TicketSeed[] = [
  ['Pedido chegou atrasado', 'Meu pedido de ontem chegou com mais de uma hora de atraso.', 'high', 3.5, false, 'open'],
  ['Produto veio com defeito', 'A embalagem veio rasgada e o produto amassado. Quero trocar.', 'normal', 7, false, 'open'],
  ['Dúvida sobre pagamento por Pix', 'Paguei por Pix e ainda aparece como pendente.', 'urgent', 0.9, false, 'open'],
  ['Orçamento para evento', 'Queria saber como funciona para um evento de 50 pessoas.', 'low', 30, true, 'pending'],
  ['Cobrança em duplicidade', 'Fui cobrado duas vezes no cartão.', 'high', 70, true, 'solved'],
]

export function seedSupport(o: { customers: readonly CustomerRef[]; memberIds: readonly ID[]; now: number }): Pick<CrmState, 'tickets' | 'articles'> {
  const at = (h: number) => new Date(o.now - h * H).toISOString()
  const articles = ARTICLE_SEEDS.map((a, i) => ({ ...a, id: `art_seed_${i + 1}`, updatedAt: at(24 * (i + 2)) }))
  const people = o.customers.slice(0, TICKET_SEEDS.length)
  const tickets = people.map((c, i): Ticket => {
    const [subject, text, priority, hoursAgo, replied, status] = TICKET_SEEDS[i]
    const replies: TicketReply[] = [{ id: `rep_seed_${i}_1`, at: at(hoursAgo), authorId: null, kind: 'customer', text }]
    if (replied) replies.push({ id: `rep_seed_${i}_2`, at: at(hoursAgo - 0.5), authorId: o.memberIds[0] ?? null, kind: 'agent', text: 'Oi! Já estamos vendo isso para você. Te respondo por aqui.' })
    return {
      id: `tkt_seed_${i + 1}`,
      number: 1001 + i,
      customerId: c.id,
      orderId: null,
      subject,
      status,
      priority,
      assigneeId: i % 2 === 0 ? (o.memberIds[0] ?? null) : null,
      createdAt: at(hoursAgo),
      firstResponseAt: replied ? at(hoursAgo - 0.5) : null,
      solvedAt: status === 'solved' ? at(hoursAgo - 6) : null,
      replies,
      version: 1,
    }
  })
  return { tickets, articles }
}

export function ensureSupport(state: CrmState, o: { customers: readonly CustomerRef[]; memberIds: readonly ID[]; now: number }): CrmState {
  if (state.tickets && state.articles) return state
  const seed = seedSupport(o)
  return { ...state, tickets: state.tickets ?? seed.tickets, articles: state.articles ?? seed.articles }
}
