import { CampaignRepliedPayloadSchema, type CrmState, type CustomerFacts, type ErpEvent, OrderCompletedPayloadSchema } from './contracts'
import { receiveInbound } from './conversations'

/**
 * CRM inbox for ERP events. Idempotent by key (the ledger is `erpInbox`): a repeated delivery
 * changes nothing and is still acknowledged, so the ERP can mark it delivered. An invalid payload
 * is reported as a failure (never silently dropped) and stays retryable on the ERP side.
 *  - `order.completed` → customer facts (last write wins by completion stamp);
 *  - `campaign.replied` → inbound message in the customer's conversation (opens the 24 h window).
 */

export interface InboxResult {
  state: CrmState
  acknowledged: string[]
  failed: { key: string; error: string }[]
}

const INBOX_CAP = 1000

export function receiveErpEvents(state: CrmState, events: readonly ErpEvent[], newId: (p: string) => string = (p) => `${p}_${Math.random().toString(36).slice(2, 10)}`): InboxResult {
  const seen = new Set(state.erpInbox ?? [])
  const acknowledged: string[] = []
  const failed: InboxResult['failed'] = []
  let facts: Record<string, CustomerFacts> | null = null
  let next = state
  const applied: string[] = []

  for (const e of events) {
    if (seen.has(e.idempotencyKey)) {
      acknowledged.push(e.idempotencyKey)
      continue
    }
    if (e.type === 'campaign.replied') {
      const parsed = CampaignRepliedPayloadSchema.safeParse(e.payload)
      if (!parsed.success) {
        failed.push({ key: e.idempotencyKey, error: 'Resposta de campanha incompleta.' })
        continue
      }
      const p = parsed.data
      const text = p.optedOut ? `${p.text} (pediu para sair de "${p.campaignName}". O ERP já bloqueou novos disparos.)` : p.text
      next = receiveInbound(next, { customerId: p.customerId, text, at: p.repliedAt, sourceKey: e.idempotencyKey }, { now: p.repliedAt, newId })
    } else if (e.type === 'order.completed') {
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
    } else {
      failed.push({ key: (e as ErpEvent).idempotencyKey, error: `Tipo de evento desconhecido: ${String((e as ErpEvent).type)}` })
      continue
    }
    seen.add(e.idempotencyKey)
    applied.push(e.idempotencyKey)
    acknowledged.push(e.idempotencyKey)
  }

  if (!applied.length) return { state, acknowledged, failed }
  return {
    state: { ...next, customerFacts: facts ?? next.customerFacts, erpInbox: [...(state.erpInbox ?? []), ...applied].slice(-INBOX_CAP) },
    acknowledged,
    failed,
  }
}
