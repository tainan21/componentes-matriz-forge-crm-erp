import { describe, expect, it } from 'vitest'
import { createInitialSnapshot, updateTraining } from '@/domain/onboarding/domain'
import { applicableTasks, completeHomeTask, homeRoute, homeStatus, isSettlingIn, reactivateHome, reconcileHome, retireHome, SETTLING_IN_MS } from './home'

function base(modules = ['catalog', 'orders'] as const) {
  const s = createInitialSnapshot({ tenantId: 't', companyId: 'c' }, 'now')
  s.setup.modules = [...modules]
  return s
}

describe('home (Início) retirement', () => {
  it('only lists tasks for enabled modules plus global ones', () => {
    const ids = applicableTasks(['catalog']).map((t) => t.id)
    expect(ids).toContain('catalog.first-product')
    expect(ids).toContain('dashboard.customize')
    expect(ids).not.toContain('stock.first-entry')
  })

  it('does not retire with tasks done but tour pending', () => {
    let s = base()
    for (const t of applicableTasks(s.setup.modules)) s = completeHomeTask(s, t.id, 'now')
    expect(homeStatus(s).retired).toBe(false)
    expect(homeRoute(s)).toBe('/erp')
  })

  it('retires on completion when the tour finishes last', () => {
    let s = base()
    for (const t of applicableTasks(s.setup.modules)) s = completeHomeTask(s, t.id, 'now')
    s = reconcileHome(updateTraining(s, { status: 'COMPLETED', tourId: 'erp:first-run@2' }, 'now'), 'now')
    expect(homeStatus(s).retiredBy).toBe('COMPLETION')
    expect(homeRoute(s)).toBe('/erp/dashboard')
  })

  it('retires on completion when the last task finishes after the tour', () => {
    let s = updateTraining(base(), { status: 'COMPLETED' }, 'now')
    const tasks = applicableTasks(s.setup.modules)
    for (const t of tasks) s = completeHomeTask(s, t.id, 'now')
    expect(homeStatus(s).retired).toBe(true)
  })

  it('ignores unknown and repeated tasks', () => {
    const s = base()
    expect(completeHomeTask(s, 'nope', 'now')).toBe(s)
    const once = completeHomeTask(s, 'catalog.first-product', 'now')
    expect(completeHomeTask(once, 'catalog.first-product', 'now')).toBe(once)
  })

  it('lets the user end and reactivate Início', () => {
    const retired = retireHome(base(), 'now')
    expect(homeStatus(retired).retiredBy).toBe('USER')
    expect(homeRoute(reactivateHome(retired, 'now'))).toBe('/erp')
  })
})

describe('activation (Missão 2)', () => {
  it('ring and list share one count: tasks + tour (F1)', () => {
    const s = base()
    const h = homeStatus(s)
    expect(h.steps).toBe(h.total + 1)
    expect(h.stepsDone).toBe(0)
    const done = homeStatus(updateTraining(s, { status: 'COMPLETED' }, 'now2'))
    expect(done.stepsDone).toBe(1)
    expect(done.progress).toBeCloseTo(1 / done.steps)
  })

  it('pins the first operation of each profile on top', () => {
    const food = base(['catalog', 'orders', 'stock'] as never)
    food.setup.businessType = 'FOOD'
    expect(homeStatus(food).tasks[0].id).toBe(homeStatus(food).firstOperation)
    expect(homeStatus(food).firstOperation).toBe('orders.first-sale')
    const retail = base(['catalog', 'orders'] as never)
    retail.setup.businessType = 'RETAIL'
    expect(homeStatus(retail).firstOperation).toBe('catalog.first-product')
  })

  it('first day is calm, then counters come back (F3)', () => {
    const s = base()
    const t0 = Date.parse('2026-11-20T10:00:00Z')
    s.experience.firstEntryAt = new Date(t0).toISOString()
    expect(isSettlingIn(s, t0 + 60_000)).toBe(true)
    expect(isSettlingIn(s, t0 + SETTLING_IN_MS + 1)).toBe(false)
    s.experience.home = { retiredAt: 'x', retiredBy: 'USER' }
    expect(isSettlingIn(s, t0)).toBe(false)
  })
})
