import type { MessageTemplate, TemplateCategory } from '@/domain/messaging/templates'

/**
 * One-to-many WhatsApp sends (owner: ERP). Pure planning + rules that cannot be skipped:
 *  - LGPD: marketing only with explicit opt-in (`true`; `null` is never presumed), suppression
 *    list always wins, "SAIR" opts out at once and is recorded with its source;
 *  - WhatsApp: only an APPROVED template opens a conversation; category drives cost;
 *  - Frequency cap (no more than one marketing send per person in N days) and quiet hours.
 * Replies become `campaign.replied` events (key `${broadcastId}:${customerId}`) that open or
 * continue the conversation in the CRM inbox.
 */

export interface SegmentRule {
  stages: string[]
  /** Only people with at least one tag from this list (empty = any). */
  tags: string[]
  /** Last purchase at least N days ago (0 = ignore). */
  inactiveDays: number
  minOrders: number
}

export const EMPTY_SEGMENT: SegmentRule = { stages: [], tags: [], inactiveDays: 0, minOrders: 0 }

export interface Recipient {
  id: string
  name: string
  phone: string | null
  stage: string
  tags: readonly string[]
  orderCount: number
  lastOrderAt: string | null
  consentMarketing: boolean | null
  /** Last marketing message this person got (any campaign). */
  lastMarketingAt: string | null
}

export type BlockReason = 'no-consent' | 'consent-unknown' | 'suppressed' | 'no-phone' | 'duplicate-phone' | 'frequency'

export const BLOCK_META: Record<BlockReason, { label: string; hint: string }> = {
  'no-consent': { label: 'Recusaram marketing', hint: 'Disseram não ou responderam SAIR.' },
  'consent-unknown': { label: 'Consentimento não registrado', hint: 'Nunca perguntamos. Peça na próxima compra.' },
  suppressed: { label: 'Na lista de bloqueio', hint: 'Pediram para não receber mais nada.' },
  'no-phone': { label: 'Sem WhatsApp', hint: 'Cadastro sem telefone.' },
  'duplicate-phone': { label: 'Telefone repetido', hint: 'Mesmo número em dois cadastros: envia uma vez só.' },
  frequency: { label: 'Receberam há pouco', hint: 'Limite de 1 mensagem de marketing por pessoa no período.' },
}

export interface QuietHours {
  /** Hour (0–23) when sends stop. */
  start: number
  /** Hour (0–23) when sends may resume. */
  end: number
}

export const DEFAULT_RULES = { frequencyDays: 7, quiet: { start: 21, end: 8 } as QuietHours }

/** Estimated price per delivered message, in cents (Meta Brazil list price, rounded). */
export const COST_PER_MESSAGE_CENTS: Record<TemplateCategory, number> = { marketing: 35, utility: 5, authentication: 5 }

const DAY = 86_400_000
const digits = (p: string) => p.replace(/\D/g, '')

export function matchesSegment(r: Recipient, rule: SegmentRule, nowMs: number): boolean {
  if (rule.stages.length && !rule.stages.includes(r.stage)) return false
  if (rule.tags.length && !rule.tags.some((t) => r.tags.includes(t))) return false
  if (r.orderCount < rule.minOrders) return false
  if (rule.inactiveDays > 0) {
    if (!r.lastOrderAt) return r.orderCount === 0 ? false : true
    if (nowMs - Date.parse(r.lastOrderAt) < rule.inactiveDays * DAY) return false
  }
  return true
}

function inQuiet(h: number, q: QuietHours) {
  return q.start > q.end ? h >= q.start || h < q.end : h >= q.start && h < q.end
}

/** Moves a time out of quiet hours to the next allowed hour (local time). */
export function nextAllowedTime(atMs: number, q: QuietHours = DEFAULT_RULES.quiet): number {
  const d = new Date(atMs)
  if (!inQuiet(d.getHours(), q)) return atMs
  const out = new Date(d)
  out.setMinutes(0, 0, 0)
  if (d.getHours() >= q.end) out.setDate(out.getDate() + 1)
  out.setHours(q.end)
  return out.getTime()
}

export interface BroadcastPlan {
  segmentSize: number
  eligible: Recipient[]
  blocked: { reason: BlockReason; count: number }[]
  costCents: number
  sendAtMs: number
  movedByQuietHours: boolean
  /** Hard stops: the send button stays disabled while any exists. */
  errors: string[]
}

export function planBroadcast(o: {
  recipients: readonly Recipient[]
  rule: SegmentRule
  template: Pick<MessageTemplate, 'status' | 'category'> | null
  suppressed: ReadonlySet<string>
  nowMs: number
  scheduledAtMs?: number | null
  frequencyDays?: number
  quiet?: QuietHours
}): BroadcastPlan {
  const freq = o.frequencyDays ?? DEFAULT_RULES.frequencyDays
  const segment = o.recipients.filter((r) => matchesSegment(r, o.rule, o.nowMs))
  const marketing = o.template?.category === 'marketing'
  const counts = new Map<BlockReason, number>()
  const seenPhones = new Set<string>()
  const eligible: Recipient[] = []
  for (const r of segment) {
    const phone = r.phone ? digits(r.phone) : ''
    const reason: BlockReason | null = !phone
      ? 'no-phone'
      : o.suppressed.has(phone)
        ? 'suppressed'
        : marketing && r.consentMarketing === false
          ? 'no-consent'
          : marketing && r.consentMarketing === null
            ? 'consent-unknown'
            : seenPhones.has(phone)
              ? 'duplicate-phone'
              : marketing && r.lastMarketingAt && o.nowMs - Date.parse(r.lastMarketingAt) < freq * DAY
                ? 'frequency'
                : null
    if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1)
    else {
      seenPhones.add(phone)
      eligible.push(r)
    }
  }
  const wanted = o.scheduledAtMs ?? o.nowMs
  const sendAtMs = nextAllowedTime(wanted, o.quiet)
  const errors: string[] = []
  if (!o.template) errors.push('Escolha um modelo de mensagem.')
  else if (o.template.status !== 'approved') errors.push('O modelo ainda não foi aprovado pelo WhatsApp.')
  if (o.template && eligible.length === 0) errors.push('Ninguém deste público pode receber a mensagem.')
  return {
    segmentSize: segment.length,
    eligible,
    blocked: (Object.keys(BLOCK_META) as BlockReason[]).filter((k) => counts.has(k)).map((reason) => ({ reason, count: counts.get(reason) as number })),
    costCents: o.template ? eligible.length * COST_PER_MESSAGE_CENTS[o.template.category] : 0,
    sendAtMs,
    movedByQuietHours: sendAtMs !== wanted,
    errors,
  }
}

/** "SAIR", "parar", "stop"… alone in the message = opt-out (LGPD: one tap, no questions). */
export function isOptOutReply(text: string): boolean {
  return /^\s*(sair|parar|pare|stop|cancelar|descadastrar)\s*[.!]?\s*$/i.test(text)
}

export type DeliveryOutcome = 'sent' | 'replied' | 'opted-out'

export interface BroadcastDelivery {
  customerId: string
  outcome: DeliveryOutcome
  reply: string | null
  at: string
}

export interface Broadcast {
  id: string
  campaignId: string
  templateId: string
  templateName: string
  category: TemplateCategory
  rule: SegmentRule
  sendAt: string
  createdAt: string
  costCents: number
  blocked: { reason: BlockReason; count: number }[]
  deliveries: BroadcastDelivery[]
}

const REPLIES = ['Quero sim! Como faço?', 'Vocês entregam hoje?', 'Obrigado, vou passar aí.', 'Qual o valor?']

/**
 * Demo stand-in for the WhatsApp webhook: deterministic by customer id (~1 in 4 replies,
 * ~1 in 15 answers SAIR) so a reload shows the same result.
 */
export function simulateDeliveries(eligible: readonly Pick<Recipient, 'id'>[], sendAtMs: number): BroadcastDelivery[] {
  return eligible.map((r, i) => {
    let h = 0
    for (const ch of r.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const at = new Date(sendAtMs + (5 + (h % 90)) * 60_000).toISOString()
    if (h % 15 === 0) return { customerId: r.id, outcome: 'opted-out', reply: 'SAIR', at }
    if (h % 4 === 0) return { customerId: r.id, outcome: 'replied', reply: REPLIES[(h + i) % REPLIES.length], at }
    return { customerId: r.id, outcome: 'sent', reply: null, at: new Date(sendAtMs).toISOString() }
  })
}

export function broadcastTotals(b: Pick<Broadcast, 'deliveries'>) {
  const sent = b.deliveries.length
  const replied = b.deliveries.filter((d) => d.outcome === 'replied').length
  const optedOut = b.deliveries.filter((d) => d.outcome === 'opted-out').length
  return { sent, replied, optedOut, replyRate: sent ? replied / sent : 0 }
}
