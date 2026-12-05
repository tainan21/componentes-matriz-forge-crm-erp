import { z } from 'zod'
import type { OutboxEnvelope } from '@/domain/events/outbox'

/**
 * SeuMei CRM — data contract (v1, simplified).
 *
 * Ownership (one owner per entity, the other side only reads or receives events):
 *  - Customer identity, contact and consent → ERP (master record). The CRM references `customerId`.
 *  - Deals (funil), tasks and interactions    → CRM.
 *  - Orders, cash, finance                     → ERP.
 *
 * Every event the CRM emits carries `idempotencyKey` + `version`; the ERP keeps the keys it has
 * processed, so a repeated delivery is a no-op on both sides.
 */

export const CRM_SCHEMA_VERSION = 1 as const

export const DEAL_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const
export const DealStageSchema = z.enum(DEAL_STAGES)
export type DealStage = z.infer<typeof DealStageSchema>
export const OPEN_STAGES: readonly DealStage[] = ['lead', 'qualified', 'proposal', 'negotiation']

export const INTERACTION_KINDS = ['call', 'whatsapp', 'email', 'visit', 'note'] as const
export const InteractionKindSchema = z.enum(INTERACTION_KINDS)
export type InteractionKind = z.infer<typeof InteractionKindSchema>

export type ID = string
export type ISODate = string

export interface Deal {
  id: ID
  /** ERP customer id. Null = prospect not yet in the ERP (still allowed in the funnel). */
  customerId: ID | null
  title: string
  valueCents: number
  stage: DealStage
  ownerId: ID
  createdAt: ISODate
  updatedAt: ISODate
  closedAt: ISODate | null
  lostReason: string | null
  /** Bumped on every change; travels in events so the ERP can ignore stale ones. */
  version: number
}

export interface CrmTask {
  id: ID
  customerId: ID | null
  dealId: ID | null
  title: string
  dueAt: ISODate
  done: boolean
  doneAt: ISODate | null
  assigneeId: ID
  /** `erp-import`: moved once from the ERP when the CRM was installed (same id, never duplicated). */
  origin: 'crm' | 'erp-import'
}

export interface Interaction {
  id: ID
  customerId: ID
  dealId: ID | null
  kind: InteractionKind
  text: string
  at: ISODate
  actorId: ID
}

export type CrmEventType = CrmEvent['type']

/** Envelope fields follow `domain/events/outbox` (one outbox mechanism for the suite). */
interface CrmEventBase extends OutboxEnvelope {
  id: ID
  idempotencyKey: string
  version: number
  at: ISODate
  /** Set once the ERP acknowledged it. Undelivered events are retried on the next sync. */
  deliveredAt: ISODate | null
}

/** `${dealId}:won` / `${dealId}:lost`. One event per outcome, whatever happens later. */
export interface DealEvent extends CrmEventBase {
  type: 'deal.won' | 'deal.lost'
  payload: { dealId: ID; customerId: ID | null; title: string; valueCents: number }
}

/**
 * `${leadId}:converted`. The CRM proposes a deterministic customer id (or the id of an ERP
 * customer it matched by phone/e-mail); the ERP creates the customer only if it does not exist.
 */
export interface LeadConvertedEvent extends CrmEventBase {
  type: 'lead.converted'
  payload: { leadId: ID; customerId: ID; name: string; phone: string | null; email: string | null; companyName: string | null; matchedExisting: boolean }
}

/** `${ticketId}:opened` / `${ticketId}:solved`. The ERP shows a "ticket aberto" seal. */
export interface TicketEvent extends CrmEventBase {
  type: 'ticket.opened' | 'ticket.solved'
  payload: { ticketId: ID; customerId: ID; subject: string; orderId: ID | null }
}

export type CrmEvent = DealEvent | LeadConvertedEvent | TicketEvent

export const isDealEvent = (e: { type: string }): e is DealEvent => e.type === 'deal.won' || e.type === 'deal.lost'
export const isTicketEvent = (e: { type: string }): e is TicketEvent => e.type === 'ticket.opened' || e.type === 'ticket.solved'

/** ERP → CRM. Emitted once per order when it is completed (key `${orderId}:completed`). */
export const OrderCompletedPayloadSchema = z.object({
  orderId: z.string().min(1),
  customerId: z.string().min(1),
  orderNumber: z.number().int().nonnegative(),
  orderTotalCents: z.number().int().min(0),
  /** Customer totals AFTER this order, computed by the ERP (the owner). The latest version wins. */
  customerLtvCents: z.number().int().min(0),
  customerOrderCount: z.number().int().min(0),
  completedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida.'),
})
export type OrderCompletedPayload = z.infer<typeof OrderCompletedPayloadSchema>

export interface OrderCompletedEvent extends OutboxEnvelope {
  type: 'order.completed'
  source: 'erp'
  payload: OrderCompletedPayload
}

/** ERP → CRM. A customer answered a campaign (key `${broadcastId}:${customerId}`): lands in the inbox. */
export const CampaignRepliedPayloadSchema = z.object({
  broadcastId: z.string().min(1),
  campaignName: z.string().min(1),
  customerId: z.string().min(1),
  text: z.string().min(1).max(2000),
  repliedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida.'),
  optedOut: z.boolean(),
})
export type CampaignRepliedPayload = z.infer<typeof CampaignRepliedPayloadSchema>

export interface CampaignRepliedEvent extends OutboxEnvelope {
  type: 'campaign.replied'
  source: 'erp'
  payload: CampaignRepliedPayload
}

export type ErpEvent = OrderCompletedEvent | CampaignRepliedEvent

/** CRM read-model of what the ERP reported about a customer's purchases. Never edited by the CRM. */
export interface CustomerFacts {
  ltvCents: number
  orderCount: number
  lastOrderAt: ISODate
  lastOrderId: ID
  /** completedAt of the event that produced these numbers (last write wins by this stamp). */
  asOf: ISODate
}

export interface CrmState {
  schema: typeof CRM_SCHEMA_VERSION
  companyId: ID
  seededAt: ISODate
  deals: Deal[]
  tasks: CrmTask[]
  interactions: Interaction[]
  outbox: CrmEvent[]
  /** ERP task ids already imported (migration ledger, idempotent). */
  importedErpTaskIds: ID[]
  /** Idempotency keys of ERP events already applied (inbox ledger). Missing = none. */
  erpInbox?: string[]
  /** Purchase summary per customer, fed by `order.completed`. Missing = none received yet. */
  customerFacts?: Record<ID, CustomerFacts>
  /** One-to-one conversations (CRM-owned). Missing = not seeded yet (older saved states). */
  conversations?: Conversation[]
  messages?: ChatMessage[]
  /** Pre-sale people not yet in the ERP. Missing = not seeded yet. */
  leads?: Lead[]
  /** Support tickets with SLA. Missing = not seeded yet. */
  tickets?: Ticket[]
  /** Knowledge base (feeds agents and the AI). Missing = not seeded yet. */
  articles?: Article[]
}

/* ---------- Leads (pre-sale, owner: CRM until converted) ---------- */

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'converted', 'discarded'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]
export const LEAD_SOURCES = ['whatsapp', 'instagram', 'site', 'indicacao', 'balcao', 'outro'] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]

export interface Lead {
  id: ID
  name: string
  phone: string | null
  email: string | null
  /** Company (B2B lead). On conversion it becomes a PJ customer in the ERP. */
  companyName: string | null
  source: LeadSource
  status: LeadStatus
  ownerId: ID | null
  /** 0–100, computed by `scoreLead` (pure, explainable). */
  score: number
  interest: string
  createdAt: ISODate
  updatedAt: ISODate
  /** Set once converted: the ERP customer this lead became (never two customers). */
  customerId: ID | null
  convertedAt: ISODate | null
  discardReason: string | null
  version: number
}

export const LEAD_STATUS_META: Record<LeadStatus, { label: string; tone: 'neutral' | 'info' | 'brand' | 'success' | 'warning' }> = {
  new: { label: 'Novo', tone: 'info' },
  contacted: { label: 'Em contato', tone: 'neutral' },
  qualified: { label: 'Qualificado', tone: 'brand' },
  converted: { label: 'Virou cliente', tone: 'success' },
  discarded: { label: 'Descartado', tone: 'warning' },
}

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram', site: 'Site', indicacao: 'Indicação', balcao: 'Balcão', outro: 'Outro' }

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v ? v : null))
    .nullable()
    .default(null)

export const LeadInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Use pelo menos 2 caracteres.').max(80, 'Use no máximo 80 caracteres.'),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/\D/g, ''))
      .refine((v) => !v || (v.length >= 10 && v.length <= 13), 'Telefone com DDD, só números.')
      .transform((v) => (v ? v : null))
      .nullable()
      .default(null),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail inválido.')
      .transform((v) => (v ? v : null))
      .nullable()
      .default(null),
    companyName: optionalText(80),
    source: z.enum(LEAD_SOURCES).default('whatsapp'),
    ownerId: z.string().min(1).nullable().default(null),
    interest: z.string().trim().max(200, 'Use no máximo 200 caracteres.').default(''),
  })
  .refine((v) => v.phone || v.email, { message: 'Informe telefone ou e-mail para conseguir falar com a pessoa.', path: ['phone'] })
export type LeadInput = z.input<typeof LeadInputSchema>

/* ---------- Support (owner: CRM) ---------- */

export const TICKET_STATUSES = ['open', 'pending', 'solved'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]
export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export interface TicketReply {
  id: ID
  at: ISODate
  authorId: ID | null
  /** `customer` = from the customer, `agent` = public reply, `note` = internal. */
  kind: 'customer' | 'agent' | 'note'
  text: string
}

export interface Ticket {
  id: ID
  number: number
  customerId: ID
  /** ERP order the ticket is about (read-only reference). */
  orderId: ID | null
  subject: string
  status: TicketStatus
  priority: TicketPriority
  assigneeId: ID | null
  createdAt: ISODate
  /** First agent reply (SLA of first response). */
  firstResponseAt: ISODate | null
  solvedAt: ISODate | null
  replies: TicketReply[]
  version: number
}

/* ---------- Knowledge (owner: CRM) ---------- */

export interface Article {
  id: ID
  title: string
  category: string
  body: string
  /** Visible to customers (and usable by the AI in replies) or internal only. */
  visibility: 'public' | 'internal'
  updatedAt: ISODate
  helpful: number
}

/* ---------- Conversations (one-to-one, owner: CRM) ---------- */

/** `in` = from the customer · `out` = to the customer · `note` = internal, never sent. */
export type ChatDirection = 'in' | 'out' | 'note'
export type ChatStatus = 'sent' | 'delivered' | 'read' | 'failed'
export type ConversationStatus = 'open' | 'pending' | 'closed'

export interface ChatMessage {
  id: ID
  conversationId: ID
  direction: ChatDirection
  text: string
  at: ISODate
  /** Delivery state of outbound messages. Null for inbound messages and notes. */
  status: ChatStatus | null
  authorId: ID | null
  /** Set when the message is an approved template (the only way out of the 24 h window). */
  templateId?: ID | null
  templateName?: string | null
  failureReason?: string | null
  /** Idempotency key of the source (e.g. `campaignId:customerId` for a campaign reply). */
  sourceKey?: string | null
}

export interface Conversation {
  id: ID
  /** ERP customer id (master record). One conversation per customer and channel. */
  customerId: ID
  channel: 'whatsapp'
  assigneeId: ID | null
  status: ConversationStatus
  unread: number
  /** Last message from the customer: opens the 24 h service window. */
  lastInboundAt: ISODate | null
  lastMessageAt: ISODate
  preview: string
  lastDirection: ChatDirection
  pinned: boolean
  version: number
}

/** What the CRM reads about a customer. Shape owned by the ERP; the CRM never writes it. */
export interface CustomerRef {
  id: ID
  name: string
  phone: string | null
  email: string | null
  /** Marketing consent as recorded in the ERP. Null = never asked (never presumed). */
  consentMarketing: boolean | null
  /** Pessoa física or jurídica (company). Missing in the ERP = PF. */
  kind: 'pf' | 'pj'
  totalCents: number
  orderCount: number
  lastOrderAt: ISODate | null
}

/** ERP-side task shape the migration reads (structural, so the CRM never imports ERP mocks). */
export interface ErpTaskRef {
  id: ID
  customerId: ID | null
  title: string
  dueAt: ISODate
  done: boolean
  assigneeId: ID
}

/* ---------- Inputs (validated at the boundary) ---------- */

const title = z.string().trim().min(2, 'Use pelo menos 2 caracteres.').max(120, 'Use no máximo 120 caracteres.')

export const DealInputSchema = z.object({
  title,
  customerId: z.string().min(1).nullable(),
  valueCents: z.number().int('Valor inválido.').min(0, 'O valor não pode ser negativo.').max(1_000_000_000, 'Valor muito alto.'),
  stage: DealStageSchema.default('lead'),
  ownerId: z.string().min(1),
})
export type DealInput = z.input<typeof DealInputSchema>

export const TaskInputSchema = z.object({
  title,
  customerId: z.string().min(1).nullable(),
  dealId: z.string().min(1).nullable().default(null),
  dueAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida.'),
  assigneeId: z.string().min(1),
})
export type TaskInput = z.input<typeof TaskInputSchema>

export const InteractionInputSchema = z.object({
  customerId: z.string().min(1),
  dealId: z.string().min(1).nullable().default(null),
  kind: InteractionKindSchema,
  text: z.string().trim().min(2, 'Conte em poucas palavras o que aconteceu.').max(500, 'Use no máximo 500 caracteres.'),
})
export type InteractionInput = z.input<typeof InteractionInputSchema>

export const STAGE_META: Record<DealStage, { label: string; hint: string }> = {
  lead: { label: 'Contato', hint: 'Demonstrou interesse' },
  qualified: { label: 'Qualificado', hint: 'Tem necessidade e orçamento' },
  proposal: { label: 'Proposta', hint: 'Proposta enviada' },
  negotiation: { label: 'Negociação', hint: 'Ajustando detalhes' },
  won: { label: 'Ganho', hint: 'Fechou negócio' },
  lost: { label: 'Perdido', hint: 'Não avançou' },
}

/** Chance de fechar por etapa, usada na previsão ponderada do funil. */
export const STAGE_PROBABILITY: Record<DealStage, number> = {
  lead: 0.1,
  qualified: 0.25,
  proposal: 0.5,
  negotiation: 0.75,
  won: 1,
  lost: 0,
}

/** Motivos sugeridos ao perder: texto livre continua aceito, mas os mesmos rótulos permitem agrupar. */
export const LOST_REASONS = ['Preço', 'Prazo', 'Escolheu concorrente', 'Sem resposta', 'Sem orçamento', 'Não era o momento'] as const

export const INTERACTION_META: Record<InteractionKind, { label: string }> = {
  call: { label: 'Ligação' },
  whatsapp: { label: 'WhatsApp' },
  email: { label: 'E-mail' },
  visit: { label: 'Visita' },
  note: { label: 'Anotação' },
}
