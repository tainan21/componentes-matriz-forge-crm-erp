import { describe, expect, it } from 'vitest'
import { orderCompletedEvent } from '@/adapters/erp-crm-port'
import { deliveryState, enqueueOnce, markDeliveredKeys, markFailedKeys, outboxCounts, outboxRows, retryKey } from '@/domain/events/outbox'
import type { Order } from '@/mocks/types'
import { CRM_SCHEMA_VERSION, type CrmState, type ErpEvent } from './contracts'
import { receiveErpEvents } from './inbox'
import { customerSummary } from './pipeline'

const T = '2026-11-20T15:00:00.000Z'
let n = 0
const newId = (p: string) => `${p}_${++n}`

function order(over: Partial<Order> = {}): Order {
  return {
    id: 'ord_1',
    number: 101,
    channel: 'counter',
    fulfillment: 'pickup',
    status: 'completed',
    payment: { method: 'pix', status: 'paid', paidAt: T },
    customerId: 'cus_ana',
    customerName: 'Ana',
    items: [{ id: 'i1', productId: 'p1', variantId: 'v1', name: 'Café', quantity: 2, unitPriceCents: 1500 }],
    discountCents: 0,
    simulated: false,
    notes: '',
    priority: false,
    createdAt: T,
    updatedAt: T,
    readyAt: T,
    calledAt: null,
    completedAt: T,
    canceledReason: null,
    timeline: [],
    ...over,
  } as Order
}

const crm = (): CrmState => ({ schema: CRM_SCHEMA_VERSION, companyId: 'c', seededAt: T, deals: [], tasks: [], interactions: [], outbox: [], importedErpTaskIds: [] })

describe('order.completed ERP → CRM', () => {
  it('is keyed orderId:completed and carries the ERP-computed customer totals', () => {
    const o = order()
    const prev = order({ id: 'ord_0', completedAt: '2026-11-01T10:00:00.000Z', items: [{ id: 'i0', productId: 'p1', variantId: 'v1', name: 'Bolo', quantity: 1, unitPriceCents: 4000 } as Order['items'][number]] })
    const e = orderCompletedEvent({ orders: [prev, o] }, o, newId)!
    expect(e.idempotencyKey).toBe('ord_1:completed')
    expect(e.version).toBe(1)
    expect(e.payload).toMatchObject({ orderTotalCents: 3000, customerLtvCents: 7000, customerOrderCount: 2 })
  })

  it('is not emitted for anonymous or unfinished orders', () => {
    expect(orderCompletedEvent({ orders: [] }, order({ customerId: null }), newId)).toBeNull()
    expect(orderCompletedEvent({ orders: [] }, order({ status: 'ready' }), newId)).toBeNull()
  })

  it('enqueue is once per key, even if the order is completed twice', () => {
    const o = order()
    const a = orderCompletedEvent({ orders: [o] }, o, newId)!
    const b = orderCompletedEvent({ orders: [o] }, o, newId)!
    const list = enqueueOnce(enqueueOnce([], a), b)
    expect(list).toHaveLength(1)
  })

  it('applying the same event twice changes nothing (idempotent) and still acknowledges', () => {
    const o = order()
    const e = orderCompletedEvent({ orders: [o] }, o, newId)!
    const first = receiveErpEvents(crm(), [e])
    expect(first.acknowledged).toEqual(['ord_1:completed'])
    expect(customerSummary(first.state, 'cus_ana')).toMatchObject({ ltvCents: 3000, lastOrderAt: T })
    const again = receiveErpEvents(first.state, [e, e])
    expect(again.state).toBe(first.state)
    expect(again.acknowledged).toEqual(['ord_1:completed', 'ord_1:completed'])
    expect(again.state.erpInbox).toEqual(['ord_1:completed'])
  })

  it('an older event arriving late never rolls the totals back', () => {
    const late: ErpEvent = { ...orderCompletedEvent({ orders: [order()] }, order(), newId)!, idempotencyKey: 'ord_0:completed' }
    late.payload = { ...late.payload, orderId: 'ord_0', customerLtvCents: 1000, customerOrderCount: 1, completedAt: '2026-11-01T10:00:00.000Z' }
    const fresh = orderCompletedEvent({ orders: [order()] }, order(), newId)!
    const s = receiveErpEvents(receiveErpEvents(crm(), [fresh]).state, [late]).state
    expect(s.customerFacts?.cus_ana.ltvCents).toBe(3000)
    expect(s.erpInbox).toHaveLength(2)
  })

  it('an invalid payload fails visibly and can be retried', () => {
    const bad = { ...orderCompletedEvent({ orders: [order()] }, order(), newId)!, payload: { orderId: 'x' } } as unknown as ErpEvent
    const r = receiveErpEvents(crm(), [bad])
    expect(r.acknowledged).toEqual([])
    expect(r.failed).toHaveLength(1)
    const outbox = markFailedKeys([bad], r.failed, T)
    expect(deliveryState(outbox[0])).toBe('failed')
    expect(outbox[0].attempts).toBe(1)
    const retried = retryKey(outbox, bad.idempotencyKey)
    expect(deliveryState(retried[0])).toBe('pending')
  })

  it('the Eventos read-model counts pending, delivered and failed', () => {
    const o = order()
    const e1 = orderCompletedEvent({ orders: [o] }, o, newId)!
    const e2 = { ...e1, idempotencyKey: 'ord_2:completed', at: '2026-11-21T10:00:00.000Z' }
    const e3 = { ...e1, idempotencyKey: 'ord_3:completed', at: '2026-11-22T10:00:00.000Z' }
    const list = markFailedKeys(markDeliveredKeys([e1, e2, e3], ['ord_1:completed'], T), [{ key: 'ord_3:completed', error: 'x' }], T)
    const rows = outboxRows(list, 'crm')
    expect(rows.map((r) => r.key)).toEqual(['ord_3:completed', 'ord_2:completed', 'ord_1:completed'])
    expect(outboxCounts(rows)).toEqual({ pending: 1, delivered: 1, failed: 1 })
    expect(outboxRows(list, 'whatsapp')).toEqual([])
  })
})
