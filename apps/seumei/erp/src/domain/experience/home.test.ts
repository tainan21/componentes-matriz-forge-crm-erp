import { describe, expect, it } from 'vitest'
import { createInitialSnapshot, updateTraining } from '@/domain/onboarding/domain'
import { applicableTasks, completeHomeTask, homeRoute, homeStatus, reactivateHome, reconcileHome, retireHome } from './home'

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
