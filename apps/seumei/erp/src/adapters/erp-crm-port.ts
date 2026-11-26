import { derive, orderTotalOf } from '@/mocks/selectors'
import type { Customer, ErpState, Order } from '@/mocks/types'
import type { CrmEvent, CustomerRef, ErpEvent, ErpTaskRef, LeadConvertedEvent } from '@/domain/crm/contracts'
import { defaultTemplates, type MessageTemplate } from '@/domain/messaging/templates'
import type { BusinessType } from '@/domain/onboarding/contracts'
import type { Recipient } from '@/domain/relationship/broadcast'
import type { ErpSignals } from '@/domain/crm/today'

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
      kind: c.kind ?? 'pf',
      totalCents: c.totalCents,
      orderCount: c.orderCount,
      lastOrderAt: c.lastOrderAt,
    }))
}

/** What the CRM's 360 view reads from the ERP about one customer (orders and notes). Read-only. */
export interface ErpCustomerHistory {
  orders: { id: string; number: number; at: string; totalCents: number; status: string; simulated: boolean }[]
  notes: { id: string; at: string; text: string }[]
}

export function customerHistoryFromErp(state: Pick<ErpState, 'orders' | 'customers'>, customerId: string): ErpCustomerHistory {
  return {
    orders: state.orders
      .filter((o) => o.customerId === customerId)
      .map((o) => ({ id: o.id, number: o.number, at: o.completedAt ?? o.createdAt, totalCents: orderTotalOf(o), status: o.status, simulated: Boolean(o.simulated) })),
    notes: (state.customers.find((c) => c.id === customerId)?.notes ?? []).map((n) => ({ id: n.id, at: n.at, text: n.text })),
  }
}

type LeadPayload = LeadConvertedEvent['payload']
const phoneKey = (v: string | null) => (v ?? '').replace(/\D/g, '').slice(-11)

/** ERP customer that is the same person as a converted lead (id, phone or e-mail). */
export function sameCustomerAs<C extends Pick<Customer, 'id' | 'phone' | 'email' | 'mergedInto'>>(customers: C[], p: Pick<LeadPayload, 'customerId' | 'phone' | 'email'>): C | undefined {
  const phone = phoneKey(p.phone)
  const email = p.email?.toLowerCase()
  return customers.find((c) => !c.mergedInto && (c.id === p.customerId || (phone.length >= 10 && phoneKey(c.phone) === phone) || (email && c.email?.toLowerCase() === email)))
}

/** The ERP master record created from a converted lead. Consent is never presumed. */
export function customerFromLead(p: LeadPayload, at: string, actorId: string): Customer {
  return {
    id: p.customerId,
    name: p.companyName ?? p.name,
    phone: p.phone,
    email: p.email,
    consent: { marketing: null, updatedAt: null, source: null },
    preferredChannel: p.phone ? 'whatsapp' : p.email ? 'email' : 'none',
    stage: 'new',
    tags: ['veio do CRM'],
    notes: [{ id: `note_${p.leadId}:converted`, at, text: p.companyName ? `Lead convertido no CRM. Contato: ${p.name}.` : 'Lead convertido no CRM.', actorId }],
    nextAction: null,
    source: 'manual',
    createdAt: at,
    mergedInto: null,
    kind: p.companyName ? 'pj' : 'pf',
  }
}

/** Templates the ERP owns. The CRM composer reads them; it never creates or edits one. */
export function messageTemplatesFromErp(state: Pick<ErpState, 'whatsappTemplates'>, businessType: BusinessType | null): MessageTemplate[] {
  return state.whatsappTemplates ?? defaultTemplates(businessType)
}

/** Broadcast recipients from the ERP master record (+ the last marketing send each one got). */
export function recipientsFromErp(state: ErpState): Recipient[] {
  const lastMarketing = new Map<string, string>()
  for (const b of state.broadcasts ?? []) {
    if (b.category !== 'marketing') continue
    for (const d of b.deliveries) if (!lastMarketing.has(d.customerId) || b.sendAt > (lastMarketing.get(d.customerId) as string)) lastMarketing.set(d.customerId, b.sendAt)
  }
  return derive(state)
    .customers.filter((c) => !c.mergedInto)
    .map((c) => ({ id: c.id, name: c.name, phone: c.phone, stage: c.stage, tags: c.tags, orderCount: c.orderCount, lastOrderAt: c.lastOrderAt, consentMarketing: c.consent.marketing, lastMarketingAt: lastMarketing.get(c.id) ?? null }))
}

export function suppressedPhones(state: Pick<ErpState, 'suppressionList'>): Set<string> {
  return new Set((state.suppressionList ?? []).map((x) => x.phone))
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

/** ERP signals for the "Fila do dia" (simulated orders never count). */
export function erpSignalsFromErp(state: ErpState): ErpSignals {
  const real = state.orders.filter((o) => !o.simulated)
  return {
    pendingOrders: real.filter((o) => o.status === 'pending').map((o) => ({ id: o.id, number: o.number, customerName: o.customerName, createdAt: o.createdAt })),
    criticalStock: derive(state)
      .ingredients.filter((i) => i.status !== 'ok')
      .map((i) => ({ id: i.id, name: i.name, status: i.status as 'low' | 'out' })),
    unpaidCompleted: real.filter((o) => o.status === 'completed' && o.payment.status === 'pending').map((o) => ({ id: o.id, number: o.number, customerName: o.customerName, completedAt: o.completedAt })),
  }
}
