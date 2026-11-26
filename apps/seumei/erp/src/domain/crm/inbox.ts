import { type CrmState, type CustomerFacts, type ErpEvent, OrderCompletedPayloadSchema } from './contracts'

/**
 * CRM inbox for ERP events. Idempotent by key (the ledger is `erpInbox`): a repeated delivery
 * changes nothing and is still acknowledged, so the ERP can mark it delivered. An invalid payload
 * is reported as a failure (never silently dropped) and stays retryable on the ERP side.
 */

export interface InboxResult {
  state: CrmState
  acknowledged: string[]
  failed: { key: string; error: string }[]
}

const INBOX_CAP = 1000

export function receiveErpEvents(state: CrmState, events: readonly ErpEvent[]): InboxResult {
  const seen = new Set(state.erpInbox ?? [])
  const acknowledged: string[] = []
  const failed: InboxResult['failed'] = []
  let facts: Record<string, CustomerFacts> | null = null
  const applied: string[] = []

  for (const e of events) {
    if (seen.has(e.idempotencyKey)) {
      acknowledged.push(e.idempotencyKey)
      continue
    }
    if (e.type !== 'order.completed') {
      failed.push({ key: e.idempotencyKey, error: `Tipo de evento desconhecido: ${String(e.type)}` })
      continue
    }
    const parsed = OrderCompletedPayloadSchema.safeParse(e.payload)
    if (!parsed.success) {
      failed.push({ key: e.idempotencyKey, error: 'Dados do pedido incompletos. Revise o pedido no ERP e tente de novo.' })
      continue
    }
    const p = parsed.data
    facts ??= { ...(state.customerFacts ?? {}) }
    const current = facts[p.customerId]
    // Last write wins by the ERP's completion stamp: an older event arriving late never rolls back.
    if (!current || p.completedAt >= current.asOf) {
      facts[p.customerId] = { ltvCents: p.customerLtvCents, orderCount: p.customerOrderCount, lastOrderAt: p.completedAt, lastOrderId: p.orderId, asOf: p.completedAt }
    }
    seen.add(e.idempotencyKey)
    applied.push(e.idempotencyKey)
    acknowledged.push(e.idempotencyKey)
  }

  if (!applied.length) return { state, acknowledged, failed }
  return {
    state: { ...state, customerFacts: facts ?? state.customerFacts, erpInbox: [...(state.erpInbox ?? []), ...applied].slice(-INBOX_CAP) },
    acknowledged,
    failed,
  }
}
