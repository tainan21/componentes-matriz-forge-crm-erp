import { type MessageTemplate, renderTemplate } from '@/domain/messaging/templates'
import type { ChatDirection, ChatMessage, Conversation, ConversationStatus, CrmState, CustomerRef, ID } from './contracts'
import { type CrmCtx, CrmError } from './pipeline'

/**
 * One-to-one conversations (owner: CRM). Pure reducers, same rules as the pipeline: each returns
 * a new state (or the same reference when nothing changed) and throws CrmError with a message the
 * person can act on. The 24 h rule lives HERE, not in the UI: replying outside the window without
 * an approved template is impossible, whatever the screen does.
 */

export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000
/** WhatsApp text message limit. */
export const TEXT_LIMIT = 4096

export type ChannelHealth = 'ok' | 'down'

export interface ServiceWindow {
  open: boolean
  closesAt: string | null
  remainingMs: number
}

export function serviceWindow(c: Pick<Conversation, 'lastInboundAt'>, nowMs: number): ServiceWindow {
  if (!c.lastInboundAt) return { open: false, closesAt: null, remainingMs: 0 }
  const closes = Date.parse(c.lastInboundAt) + SERVICE_WINDOW_MS
  const remainingMs = Math.max(0, closes - nowMs)
  return { open: remainingMs > 0, closesAt: new Date(closes).toISOString(), remainingMs }
}

/** "fecha em 3 h" / "fecha em 12 min" / "fechada". */
export function windowLabel(w: ServiceWindow): string {
  if (!w.open) return 'Janela de 24 h fechada'
  const min = Math.ceil(w.remainingMs / 60_000)
  return min >= 60 ? `Janela aberta, fecha em ${Math.floor(min / 60)} h` : `Janela aberta, fecha em ${min} min`
}

export const WINDOW_CLOSED_MESSAGE = 'A janela de 24 horas fechou. Para falar com o cliente agora, envie um modelo aprovado.'
const CHANNEL_DOWN_REASON = 'O WhatsApp está fora do ar. A mensagem não saiu.'

const list = (s: CrmState) => s.conversations ?? []
const msgs = (s: CrmState) => s.messages ?? []

function findConversation(state: CrmState, id: ID): Conversation {
  const c = list(state).find((x) => x.id === id)
  if (!c) throw new CrmError('Conversa não encontrada.')
  return c
}

function patch(state: CrmState, id: ID, fn: (c: Conversation) => Conversation): CrmState {
  return { ...state, conversations: list(state).map((c) => (c.id === id ? fn(c) : c)) }
}

const previewOf = (text: string) => (text.length > 90 ? `${text.slice(0, 89)}…` : text)

function appendOutbound(state: CrmState, conv: Conversation, msg: ChatMessage, actorId: ID): CrmState {
  const note = msg.direction === 'note'
  const next = patch(state, conv.id, (c) => ({
    ...c,
    unread: 0,
    // Whoever answers an unassigned conversation takes it (notes never assign).
    assigneeId: c.assigneeId ?? (note ? null : actorId),
    status: !note && c.status === 'closed' ? 'open' : c.status,
    lastMessageAt: note ? c.lastMessageAt : msg.at,
    preview: note ? c.preview : previewOf(msg.text),
    lastDirection: note ? c.lastDirection : 'out',
    version: c.version + 1,
  }))
  return { ...next, messages: [...msgs(next), msg] }
}

export interface SendTextInput {
  conversationId: ID
  text: string
  /** Internal note: visible to the team only, allowed with the window closed. */
  note?: boolean
}

export function sendText(state: CrmState, input: SendTextInput, actorId: ID, ctx: CrmCtx, channel: ChannelHealth): CrmState {
  const text = input.text.trim()
  if (!text) throw new CrmError('Escreva a mensagem antes de enviar.', { text: 'Escreva a mensagem.' })
  if (text.length > TEXT_LIMIT) throw new CrmError(`Use no máximo ${TEXT_LIMIT} caracteres.`, { text: 'Mensagem longa demais.' })
  const conv = findConversation(state, input.conversationId)
  const note = Boolean(input.note)
  if (!note && !serviceWindow(conv, Date.parse(ctx.now)).open) throw new CrmError(WINDOW_CLOSED_MESSAGE)
  const failed = !note && channel === 'down'
  const msg: ChatMessage = {
    id: ctx.newId('msg'),
    conversationId: conv.id,
    direction: note ? 'note' : 'out',
    text,
    at: ctx.now,
    status: note ? null : failed ? 'failed' : 'sent',
    authorId: actorId,
    failureReason: failed ? CHANNEL_DOWN_REASON : null,
  }
  return appendOutbound(state, conv, msg, actorId)
}

export interface SendTemplateInput {
  conversationId: ID
  template: MessageTemplate
  vars: Record<string, string | undefined>
  /** Marketing consent from the ERP master record. Null = never asked (never presumed). */
  consentMarketing: boolean | null
}

/** Why a template cannot be used for this customer, or null when it can. */
export function templateBlockReason(t: Pick<MessageTemplate, 'status' | 'category'>, consentMarketing: boolean | null): string | null {
  if (t.status !== 'approved') return 'Este modelo ainda não foi aprovado pelo WhatsApp.'
  if (t.category === 'marketing' && consentMarketing !== true) return 'Este cliente não aceitou receber marketing. Use um modelo de utilidade.'
  return null
}

export function sendTemplate(state: CrmState, input: SendTemplateInput, actorId: ID, ctx: CrmCtx, channel: ChannelHealth): CrmState {
  const blocked = templateBlockReason(input.template, input.consentMarketing)
  if (blocked) throw new CrmError(blocked)
  const conv = findConversation(state, input.conversationId)
  const failed = channel === 'down'
  const msg: ChatMessage = {
    id: ctx.newId('msg'),
    conversationId: conv.id,
    direction: 'out',
    text: renderTemplate(input.template.body, input.vars),
    at: ctx.now,
    status: failed ? 'failed' : 'sent',
    authorId: actorId,
    templateId: input.template.id,
    templateName: input.template.name,
    failureReason: failed ? CHANNEL_DOWN_REASON : null,
  }
  return appendOutbound(state, conv, msg, actorId)
}

/** "Tentar de novo" for a failed message. Free text still respects the 24 h window. */
export function retryMessage(state: CrmState, messageId: ID, ctx: CrmCtx, channel: ChannelHealth): CrmState {
  const m = msgs(state).find((x) => x.id === messageId)
  if (!m || m.status !== 'failed') return state
  if (channel === 'down') throw new CrmError('O WhatsApp continua fora do ar. Tente de novo em instantes.')
  if (!m.templateId && !serviceWindow(findConversation(state, m.conversationId), Date.parse(ctx.now)).open) throw new CrmError(WINDOW_CLOSED_MESSAGE)
  return { ...state, messages: msgs(state).map((x) => (x.id === messageId ? { ...x, status: 'sent' as const, failureReason: null, at: ctx.now } : x)) }
}

export interface InboundInput {
  customerId: ID
  text: string
  at: string
  /** Idempotency key of the source (campaign reply, webhook id). Repeats are ignored. */
  sourceKey?: string
}

/** A customer message: opens (or continues) the conversation and reopens the 24 h window. */
export function receiveInbound(state: CrmState, input: InboundInput, ctx: CrmCtx): CrmState {
  if (input.sourceKey && msgs(state).some((m) => m.sourceKey === input.sourceKey)) return state
  const text = input.text.trim()
  if (!text) return state
  let conv = list(state).find((c) => c.customerId === input.customerId && c.channel === 'whatsapp')
  let base = state
  if (!conv) {
    conv = { id: ctx.newId('conv'), customerId: input.customerId, channel: 'whatsapp', assigneeId: null, status: 'open', unread: 0, lastInboundAt: null, lastMessageAt: input.at, preview: '', lastDirection: 'in', pinned: false, version: 0 }
    base = { ...state, conversations: [...list(state), conv] }
  }
  const msg: ChatMessage = { id: ctx.newId('msg'), conversationId: conv.id, direction: 'in', text, at: input.at, status: null, authorId: null, sourceKey: input.sourceKey ?? null }
  const next = patch(base, conv.id, (c) => ({
    ...c,
    unread: c.unread + 1,
    status: c.status === 'closed' ? 'open' : c.status,
    lastInboundAt: !c.lastInboundAt || input.at > c.lastInboundAt ? input.at : c.lastInboundAt,
    lastMessageAt: input.at > c.lastMessageAt ? input.at : c.lastMessageAt,
    preview: previewOf(text),
    lastDirection: 'in',
    version: c.version + 1,
  }))
  return { ...next, messages: [...msgs(next), msg] }
}

export function markConversationRead(state: CrmState, id: ID): CrmState {
  const c = list(state).find((x) => x.id === id)
  if (!c || c.unread === 0) return state
  return patch(state, id, (x) => ({ ...x, unread: 0 }))
}

export function assignConversation(state: CrmState, id: ID, assigneeId: ID | null): CrmState {
  const c = findConversation(state, id)
  if (c.assigneeId === assigneeId) return state
  return patch(state, id, (x) => ({ ...x, assigneeId, version: x.version + 1 }))
}

export function setConversationStatus(state: CrmState, id: ID, status: ConversationStatus): CrmState {
  const c = findConversation(state, id)
  if (c.status === status) return state
  return patch(state, id, (x) => ({ ...x, status, unread: status === 'closed' ? 0 : x.unread, version: x.version + 1 }))
}

export function togglePin(state: CrmState, id: ID): CrmState {
  findConversation(state, id)
  return patch(state, id, (x) => ({ ...x, pinned: !x.pinned }))
}

/* ---------- Read side ---------- */

export type InboxFilter = 'open' | 'mine' | 'unread' | 'unassigned' | 'pending' | 'closed'

export const INBOX_FILTERS: readonly { id: InboxFilter; label: string }[] = [
  { id: 'open', label: 'Abertas' },
  { id: 'mine', label: 'Minhas' },
  { id: 'unread', label: 'Não lidas' },
  { id: 'unassigned', label: 'Sem dono' },
  { id: 'pending', label: 'Pendentes' },
  { id: 'closed', label: 'Resolvidas' },
]

export const CONVERSATION_STATUS_LABEL: Record<ConversationStatus, string> = { open: 'Aberta', pending: 'Pendente', closed: 'Resolvida' }

export function matchesInboxFilter(c: Conversation, f: InboxFilter, me: ID): boolean {
  switch (f) {
    case 'open':
      return c.status !== 'closed'
    case 'mine':
      return c.status !== 'closed' && c.assigneeId === me
    case 'unread':
      return c.unread > 0
    case 'unassigned':
      return c.status !== 'closed' && !c.assigneeId
    case 'pending':
      return c.status === 'pending'
    case 'closed':
      return c.status === 'closed'
  }
}

export function inboxCounts(convs: readonly Conversation[], me: ID): Record<InboxFilter, number> {
  const out = { open: 0, mine: 0, unread: 0, unassigned: 0, pending: 0, closed: 0 } satisfies Record<InboxFilter, number>
  for (const c of convs) for (const f of INBOX_FILTERS) if (matchesInboxFilter(c, f.id, me)) out[f.id]++
  return out
}

/** Pinned first, then the most recent message. */
export function sortConversations(convs: readonly Conversation[]): Conversation[] {
  return [...convs].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastMessageAt.localeCompare(a.lastMessageAt))
}

export function messagesOf(state: CrmState, conversationId: ID): ChatMessage[] {
  return msgs(state)
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.at.localeCompare(b.at))
}

/** Badge of the menu: conversations with unread customer messages. */
export function unreadConversations(state: CrmState): number {
  return list(state).filter((c) => c.unread > 0 && c.status !== 'closed').length
}

export function conversationOf(state: CrmState, customerId: ID): Conversation | null {
  return list(state).find((c) => c.customerId === customerId) ?? null
}

/* ---------- Demo seed (mapped to ERP customer ids, never invents a customer) ---------- */

type Line = [dir: ChatDirection, minutesAgo: number, text: string, status?: ChatMessage['status']]

interface Script {
  status: ConversationStatus
  assigned: boolean
  unread: number
  pinned?: boolean
  lines: Line[]
}

const H = 60
const D = 24 * H

const SCRIPTS: Script[] = [
  { status: 'open', assigned: false, unread: 2, lines: [['in', 18, 'Oi! Vocês fazem entrega no meu bairro?'], ['in', 16, 'É para hoje à tarde, se der.']] },
  { status: 'open', assigned: true, unread: 0, pinned: true, lines: [['in', 3 * H, 'Bom dia! Queria confirmar o pedido de sexta.'], ['out', 3 * H - 10, 'Bom dia! Está confirmado, separamos tudo.', 'read'], ['in', 2 * H, 'Perfeito, obrigado!'], ['note', 2 * H - 5, 'Cliente fiel, sempre pede às sextas. Oferecer o combo novo.']] },
  { status: 'pending', assigned: true, unread: 1, lines: [['out', 6 * H, 'Segue o orçamento que combinamos. Qualquer dúvida, me chame.', 'delivered'], ['in', 5 * H, 'Vou ver com meu sócio e te respondo.']] },
  { status: 'open', assigned: true, unread: 0, lines: [['in', 30 * H, 'Vocês aceitam Pix?'], ['out', 29 * H, 'Aceitamos sim! Pix, cartão e dinheiro.', 'read'], ['in', 28 * H, 'Ótimo. Depois eu passo aí.']] },
  { status: 'open', assigned: true, unread: 0, lines: [['in', 50 * H, 'Meu pedido atrasou, consegue ver?'], ['out', 49 * H, 'Já estou verificando com a equipe.', 'failed']] },
  { status: 'closed', assigned: true, unread: 0, lines: [['in', 3 * D, 'Chegou tudo certinho, obrigada!'], ['out', 3 * D - 20, 'Que bom! Conte sempre com a gente.', 'read']] },
  { status: 'open', assigned: false, unread: 1, lines: [['in', 55, 'Qual o horário de funcionamento no sábado?']] },
  { status: 'open', assigned: true, unread: 0, lines: [['in', 9 * H, 'Tem como reservar para amanhã?'], ['out', 8 * H, 'Tem sim! Para quantas pessoas?', 'read'], ['in', 8 * H - 15, 'Para 4 pessoas, às 20h.'], ['out', 8 * H - 20, 'Reservado. Até amanhã!', 'delivered']] },
]

export interface ConversationSeedOptions {
  customers: readonly CustomerRef[]
  memberIds: readonly ID[]
  now: number
}

export function seedConversations(o: ConversationSeedOptions): Pick<CrmState, 'conversations' | 'messages'> {
  const pool = [...o.customers].sort((a, b) => Number(Boolean(b.phone)) - Number(Boolean(a.phone)) || b.totalCents - a.totalCents)
  const owners = o.memberIds.length ? o.memberIds : ['mbr_owner']
  const conversations: Conversation[] = []
  const messages: ChatMessage[] = []
  SCRIPTS.slice(0, pool.length).forEach((s, i) => {
    const id = `conv_seed_${i + 1}`
    const at = (min: number) => new Date(o.now - min * 60_000).toISOString()
    const assigneeId = s.assigned ? owners[i % owners.length] : null
    s.lines.forEach(([direction, min, text, status], j) =>
      messages.push({ id: `msg_seed_${i + 1}_${j + 1}`, conversationId: id, direction, text, at: at(min), status: direction === 'out' ? (status ?? 'sent') : null, authorId: direction === 'in' ? null : (assigneeId ?? owners[0]), failureReason: status === 'failed' ? CHANNEL_DOWN_REASON : null }),
    )
    const visible = s.lines.filter((l) => l[0] !== 'note')
    const last = visible[visible.length - 1]
    const lastIn = [...s.lines].reverse().find((l) => l[0] === 'in')
    conversations.push({
      id,
      customerId: pool[i].id,
      channel: 'whatsapp',
      assigneeId,
      status: s.status,
      unread: s.unread,
      lastInboundAt: lastIn ? at(lastIn[1]) : null,
      lastMessageAt: at(last[1]),
      preview: previewOf(last[2]),
      lastDirection: last[0],
      pinned: Boolean(s.pinned),
      version: 1,
    })
  })
  return { conversations, messages }
}

/** Older saved CRM states have no conversations: seed them once, keep everything else. */
export function ensureConversations(state: CrmState, o: ConversationSeedOptions): CrmState {
  if (state.conversations) return state
  return { ...state, ...seedConversations(o) }
}
