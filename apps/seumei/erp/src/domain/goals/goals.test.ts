import { describe, expect, it } from 'vitest'
import { localIso } from '@/domain/operations/time'
import { contactBlock, fillTemplate, upcomingBirthdays } from '@/domain/relationship/reactivation'
import type { Customer, Goal } from '@/mocks/types'
import { type Sale, achievementsFor, currentStreak, goalProgress, leaderboard, metricValue, periodOf, validateGoal } from './goals'

const now = Date.parse(localIso('2026-11-10', 15 * 60))
const goal = (patch: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Mês', metric: 'revenue', scope: { kind: 'company' }, period: 'month', target: 300_000, archived: false, createdAt: '', createdBy: 'm', ...patch })
const sale = (day: string, cents: number, memberId: string | null = 'm1'): Sale => ({ day, cents, memberId, professionalId: null, kind: 'order' })

describe('goals', () => {
  it('computes the month period and elapsed days', () => {
    const p = periodOf('month', now)
    expect([p.start, p.end, p.days, p.elapsedDays]).toEqual(['2026-11-01', '2026-11-30', 30, 10])
  })

  it('reads pace against elapsed time, not against the full target', () => {
    const sales = Array.from({ length: 10 }, (_, i) => sale(`2026-11-${String(i + 1).padStart(2, '0')}`, 15_000))
    const p = goalProgress(goal(), sales, now)
    expect(p.pct).toBe(50)
    expect(p.expectedPct).toBe(33)
    expect(p.status).toBe('ahead')
    expect(p.projected).toBe(450_000)
  })

  it('ignores sales outside the period and scope', () => {
    const p = goalProgress(goal({ scope: { kind: 'member', id: 'm2' } }), [sale('2026-10-30', 99_999, 'm2'), sale('2026-11-02', 1_000, 'm2'), sale('2026-11-02', 5_000, 'm1')], now)
    expect(p.current).toBe(1_000)
  })

  it('avg ticket and counts', () => {
    const s = [sale('2026-11-01', 1_000), sale('2026-11-01', 3_000)]
    expect(metricValue('avg_ticket', s)).toBe(2_000)
    expect(metricValue('sales', s)).toBe(2)
  })

  it('unlocks achievements from data only', () => {
    const p = goalProgress(goal({ target: 10_000 }), [sale('2026-11-09', 12_500)], now)
    const ids = achievementsFor(p).filter((a) => a.unlocked).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['start', 'half', 'goal', 'super']))
    expect(ids).not.toContain('streak')
  })

  it('streak tolerates an empty today', () => {
    expect(currentStreak([{ value: 1 }, { value: 1 }, { value: 1 }, { value: 0 }])).toBe(3)
    expect(currentStreak([{ value: 1 }, { value: 0 }, { value: 1 }])).toBe(1)
  })

  it('ranks people by paid value', () => {
    const rows = leaderboard([sale('2026-11-02', 5_000, 'a'), sale('2026-11-03', 9_000, 'b')], periodOf('month', now), [{ id: 'a', name: 'A', kind: 'member' }, { id: 'b', name: 'B', kind: 'member' }])
    expect(rows.map((r) => r.id)).toEqual(['b', 'a'])
  })

  it('validates input', () => {
    expect(validateGoal({ name: '', target: 1, metric: 'revenue' })).toBeTruthy()
    expect(validateGoal({ name: 'x', target: 1.5, metric: 'sales' })).toBeTruthy()
    expect(validateGoal({ name: 'x', target: 100, metric: 'revenue' })).toBeNull()
  })
})

describe('reactivation', () => {
  const c = (patch: Partial<Customer>): Customer => ({ id: 'c', name: 'Ana Souza', phone: '11912345678', email: null, consent: { marketing: null, updatedAt: null, source: null }, preferredChannel: 'whatsapp', stage: 'active', tags: [], notes: [], nextAction: null, source: 'manual', createdAt: '', mergedInto: null, ...patch })

  it('finds birthdays inside the window, nearest first', () => {
    const rows = upcomingBirthdays([c({ id: '1', birthday: '11-15' }), c({ id: '2', birthday: '11-10' }), c({ id: '3', birthday: '12-25' })], now, 7)
    expect(rows.map((r) => [r.customer.id, r.inDays])).toEqual([['2', 0], ['1', 5]])
  })

  it('blocks contact without consent or phone', () => {
    expect(contactBlock(c({ consent: { marketing: false, updatedAt: null, source: null } }))).toBe('no-consent')
    expect(contactBlock(c({ phone: null }))).toBe('no-phone')
    expect(contactBlock(c({}))).toBeNull()
  })

  it('fills templates with first name', () => {
    expect(fillTemplate('Oi, {nome} da {empresa}', { nome: 'Ana Souza', empresa: 'Studio' })).toBe('Oi, Ana da Studio')
  })
})
