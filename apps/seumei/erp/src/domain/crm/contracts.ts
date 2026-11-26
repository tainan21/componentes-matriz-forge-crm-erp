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

export type CrmEventType = 'deal.won' | 'deal.lost'

/** Envelope fields follow `domain/events/outbox` (one outbox mechanism for the suite). */
export interface CrmEvent extends OutboxEnvelope {
  id: ID
  type: CrmEventType
  /** `${dealId}:won` / `${dealId}:lost`. One event per outcome, whatever happens later. */
  idempotencyKey: string
  version: number
  at: ISODate
  payload: { dealId: ID; customerId: ID | null; title: string; valueCents: number }
  /** Set once the ERP acknowledged it. Undelivered events are retried on the next sync. */
  deliveredAt: ISODate | null
}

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

export interface ErpEvent extends OutboxEnvelope {
  type: 'order.completed'
  source: 'erp'
  payload: OrderCompletedPayload
}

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
}

/** What the CRM reads about a customer. Shape owned by the ERP; the CRM never writes it. */
export interface CustomerRef {
  id: ID
  name: string
  phone: string | null
  email: string | null
  /** Marketing consent as recorded in the ERP. Null = never asked (never presumed). */
  consentMarketing: boolean | null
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

export const INTERACTION_META: Record<InteractionKind, { label: string }> = {
  call: { label: 'Ligação' },
  whatsapp: { label: 'WhatsApp' },
  email: { label: 'E-mail' },
  visit: { label: 'Visita' },
  note: { label: 'Anotação' },
}
