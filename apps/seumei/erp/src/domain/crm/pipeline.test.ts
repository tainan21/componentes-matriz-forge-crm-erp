import { describe, expect, it } from 'vitest'
import { hasApp, missingModulesFor, modulesRequiredByApps, normalizeApps } from '@/domain/apps/installed'
import type { CrmState, CustomerRef } from './contracts'
import { addTask, CrmError, createDeal, crmMetrics, customerSummary, importErpTasks, lostReasonBreakdown, markDelivered, moveDeal, pendingEvents, pipelineForecast, toggleTask } from './pipeline'
import { createCrmSeed } from './seed'

const NOW = Date.parse('2026-11-20T12:00:00-03:00')
let n = 0
const ctx = () => ({ now: new Date(NOW).toISOString(), newId: (p: string) => `${p}_${++n}` })

const customers: CustomerRef[] = [
  { id: 'cus_a', name: 'Ana', phone: null, email: null, consentMarketing: true, kind: "pf", totalCents: 90_000, orderCount: 9, lastOrderAt: null },
  { id: 'cus_b', name: 'Bruno', phone: null, email: null, consentMarketing: null, kind: "pf", totalCents: 10_000, orderCount: 1, lastOrderAt: null },
]

const empty = (): CrmState => ({ ...createCrmSeed({ companyId: 'co_test', now: NOW, businessType: null, customers: [], memberIds: [] }), deals: [], tasks: [], interactions: [], outbox: [], importedErpTaskIds: [] })

describe('CRM seed', () => {
  it('is deterministic and only references ERP customers it was given', () => {
    const a = createCrmSeed({ companyId: 'co', now: NOW, businessType: 'FOOD', customers, memberIds: ['mbr_owner'] })
    const b = createCrmSeed({ companyId: 'co', now: NOW, businessType: 'FOOD', customers, memberIds: ['mbr_owner'] })
    expect(a).toEqual(b)
    expect(a.deals.length).toBeGreaterThan(3)
    const ids = new Set(customers.map((c) => c.id))
    for (const d of a.deals) expect(d.customerId === null || ids.has(d.customerId)).toBe(true)
    for (const t of a.tasks) expect(t.customerId === null || ids.has(t.customerId)).toBe(true)
  })

  it('seeded won deals never sit undelivered in the outbox (no fake ERP history on first load)', () => {
    const s = createCrmSeed({ companyId: 'co', now: NOW, businessType: 'SERVICES', customers, memberIds: [] })
    expect(pendingEvents(s)).toHaveLength(0)
  })
})

describe('deals', () => {
  it('validates input and reports field errors', () => {
    expect(() => createDeal(empty(), { title: ' ', customerId: null, valueCents: -1, stage: 'lead', ownerId: 'm' }, ctx())).toThrow(CrmError)
    try {
      createDeal(empty(), { title: '', customerId: null, valueCents: 0, stage: 'lead', ownerId: 'm' }, ctx())
    } catch (e) {
      expect((e as CrmError).fieldErrors.title).toBeTruthy()
    }
  })

  it('winning emits exactly one idempotent event, even after reopen and win again', () => {
    const c = ctx()
    const created = createDeal(empty(), { title: 'Coffee break', customerId: 'cus_a', valueCents: 50_000, stage: 'proposal', ownerId: 'm' }, c)
    const deal = created.deal
    let state = moveDeal(created.state, deal.id, 'won', c)
    state = moveDeal(state, deal.id, 'negotiation', c)
    state = moveDeal(state, deal.id, 'won', c)
    const won = state.outbox.filter((e) => e.type === 'deal.won')
    expect(won).toHaveLength(1)
    expect(won[0].idempotencyKey).toBe(`${deal.id}:won`)
    expect(won[0].payload.customerId).toBe('cus_a')
  })

  it('moving to the same stage returns the same reference', () => {
    const { state, deal } = createDeal(empty(), { title: 'Proposta X', customerId: null, valueCents: 0, stage: 'lead', ownerId: 'm' }, ctx())
    expect(moveDeal(state, deal.id, 'lead', ctx())).toBe(state)
  })

  it('losing records a reason and closes the deal', () => {
    const c = ctx()
    const created = createDeal(empty(), { title: 'Proposta X', customerId: null, valueCents: 100, stage: 'lead', ownerId: 'm' }, c)
    const s = moveDeal(created.state, created.deal.id, 'lost', c, '  preço  ')
    const d = s.deals[0]
    expect(d.lostReason).toBe('preço')
    expect(d.closedAt).not.toBeNull()
  })

  it('delivery marks events once and leaves nothing pending', () => {
    const c = ctx()
    const created = createDeal(empty(), { title: 'Proposta X', customerId: 'cus_a', valueCents: 100, stage: 'won', ownerId: 'm' }, c)
    const keys = pendingEvents(created.state).map((e) => e.idempotencyKey)
    const s = markDelivered(created.state, keys, c.now)
    expect(pendingEvents(s)).toHaveLength(0)
    expect(markDelivered(s, [], c.now)).toBe(s)
  })
})

describe('tasks and ERP migration', () => {
  it('imports legacy ERP tasks once (idempotent)', () => {
    const legacy = [{ id: 'crt_1', customerId: 'cus_a', title: 'Ligar', dueAt: '2026-11-19T12:00:00.000Z', done: false, assigneeId: 'mbr_owner' }]
    const once = importErpTasks(empty(), legacy)
    const twice = importErpTasks(once, legacy)
    expect(once.tasks).toHaveLength(1)
    expect(once.tasks[0].origin).toBe('erp-import')
    expect(twice).toBe(once)
  })

  it('a deleted imported task is not re-imported', () => {
    const legacy = [{ id: 'crt_1', customerId: null, title: 'A', dueAt: '2026-11-19T12:00:00.000Z', done: false, assigneeId: 'm' }]
    const once = importErpTasks(empty(), legacy)
    const removed = { ...once, tasks: [] }
    expect(importErpTasks(removed, legacy).tasks).toHaveLength(0)
  })

  it('metrics count overdue tasks and win rate over 30 days', () => {
    const c = ctx()
    let s = addTask(empty(), { title: 'Atrasada', customerId: 'cus_a', dealId: null, dueAt: '2026-11-10T12:00:00-03:00', assigneeId: 'm' }, c).state
    s = addTask(s, { title: 'Futura', customerId: null, dealId: null, dueAt: '2026-12-10T12:00:00-03:00', assigneeId: 'm' }, c).state
    const won = createDeal(s, { title: 'Ganha', customerId: 'cus_a', valueCents: 1000, stage: 'won', ownerId: 'm' }, c)
    const lost = createDeal(won.state, { title: 'Perdida', customerId: null, valueCents: 500, stage: 'lead', ownerId: 'm' }, c)
    s = moveDeal(lost.state, lost.deal.id, 'lost', c)
    const m = crmMetrics(s, NOW)
    expect(m.overdueTasks).toBe(1)
    expect(m.openTasks).toBe(2)
    expect(m.winRate30d).toBe(0.5)
    expect(m.wonValueCents30d).toBe(1000)
    const done = toggleTask(s, s.tasks.find((t) => t.title === 'Atrasada')!.id, c)
    expect(crmMetrics(done, NOW).overdueTasks).toBe(0)
  })

  it('customer summary exposes "atualizado em" for the ERP', () => {
    const c = ctx()
    const { state } = createDeal(empty(), { title: 'Proposta X', customerId: 'cus_b', valueCents: 100, stage: 'lead', ownerId: 'm' }, c)
    const s = customerSummary(state, 'cus_b')
    expect(s.openDeals).toHaveLength(1)
    expect(s.updatedAt).toBe(c.now)
    expect(customerSummary(state, 'cus_a').updatedAt).toBeNull()
  })
})

describe('installable apps', () => {
  it('ERP is always installed and unknown ids are dropped', () => {
    expect(normalizeApps(['crm', 'nope', 'crm'])).toEqual(['erp', 'crm'])
    expect(hasApp({ apps: [] }, 'erp')).toBe(true)
    expect(hasApp({ apps: ['erp'] }, 'crm')).toBe(false)
  })

  it('CRM requires the relationship module and reports what is missing', () => {
    expect(modulesRequiredByApps(['erp', 'crm'])).toContain('customers')
    expect(missingModulesFor('crm', [])).toContain('customers')
    expect(missingModulesFor('crm', ['customers'])).toEqual([])
  })
})

describe('forecast and lost reasons', () => {
  it('weights open deals by stage probability and ignores closed ones', () => {
    let s = empty()
    s = createDeal(s, { title: 'Buffet A', customerId: null, valueCents: 100_000, stage: 'proposal', ownerId: 'm' }, ctx()).state
    s = createDeal(s, { title: 'Buffet B', customerId: null, valueCents: 40_000, stage: 'negotiation', ownerId: 'm' }, ctx()).state
    const won = createDeal(s, { title: 'Buffet C', customerId: null, valueCents: 999_000, stage: 'lead', ownerId: 'm' }, ctx())
    s = moveDeal(won.state, won.deal.id, 'won', ctx())
    const f = pipelineForecast(s)
    expect(f.openValueCents).toBe(140_000)
    expect(f.weightedValueCents).toBe(50_000 + 30_000)
  })

  it('groups lost reasons case-insensitively, most frequent first', () => {
    let s = empty()
    for (const reason of ['Preço', 'preço ', 'Prazo', undefined]) {
      const c = createDeal(s, { title: 'Kit evento', customerId: null, valueCents: 1_000, stage: 'lead', ownerId: 'm' }, ctx())
      s = moveDeal(c.state, c.deal.id, 'lost', ctx(), reason)
    }
    const r = lostReasonBreakdown(s)
    expect(r[0]).toMatchObject({ reason: 'Preço', count: 2, valueCents: 2_000 })
    expect(r.map((x) => x.reason)).toContain('Sem motivo informado')
  })
})
