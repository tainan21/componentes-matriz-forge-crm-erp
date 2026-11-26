import { derive, orderTotalOf } from '@/mocks/selectors'
import type { ErpState, Order } from '@/mocks/types'
import type { CrmEvent, CustomerRef, ErpEvent, ErpTaskRef } from '@/domain/crm/contracts'

/**
 * Adapter between the ERP mock repository and the CRM (port = what the CRM needs, adapter = how
 * today's mock provides it). Tomorrow a `CustomerPort` backed by the ERP API replaces this file;
 * the CRM screens and reducers do not change.
 */

export function customerRefsFromErp(state: ErpState): CustomerRef[] {
  return derive(state)
    .customers.filter((c) => !c.mergedInto)
    .map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      consentMarketing: c.consent.marketing,
      totalCents: c.totalCents,
      orderCount: c.orderCount,
      lastOrderAt: c.lastOrderAt,
    }))
}

export function erpTaskRefs(state: ErpState): ErpTaskRef[] {
  return state.crmTasks.map((t) => ({ id: t.id, customerId: t.customerId, title: t.title, dueAt: t.dueAt, done: t.done, assigneeId: t.assigneeId }))
}

/**
 * ERP → CRM `order.completed` (one per order, key `${orderId}:completed`). Carries the customer
 * totals the ERP computes after this order, so the CRM only stores the latest version.
 * Returns null for orders without a customer (nothing to tell the CRM) or not completed.
 */
export function orderCompletedEvent(state: Pick<ErpState, 'orders'>, order: Order, newId: (p: string) => string): ErpEvent | null {
  if (order.status !== 'completed' || !order.customerId || !order.completedAt) return null
  let ltv = 0
  let count = 0
  for (const o of state.orders) {
    if (o.customerId !== order.customerId || o.status === 'canceled') continue
    count++
    if (!o.simulated) ltv += orderTotalOf(o)
  }
  return {
    id: newId('evt'),
    type: 'order.completed',
    source: 'erp',
    channel: 'crm',
    idempotencyKey: `${order.id}:completed`,
    version: 1,
    at: order.completedAt,
    deliveredAt: null,
    attempts: 0,
    lastError: null,
    payload: {
      orderId: order.id,
      customerId: order.customerId,
      orderNumber: order.number,
      orderTotalCents: order.simulated ? 0 : orderTotalOf(order),
      customerLtvCents: ltv,
      customerOrderCount: count,
      completedAt: order.completedAt,
    },
  }
}

/** CRM events the ERP has not processed yet (dedupe by idempotency key on the ERP side). */
export function unprocessedByErp(state: ErpState, events: readonly CrmEvent[]): CrmEvent[] {
  const seen = new Set(state.crmInbox ?? [])
  return events.filter((e) => !seen.has(e.idempotencyKey))
}
