import { describe, expect, it } from 'vitest'
import { compensationOf, payrollPreview, salesByMember } from './payroll'

const inNov = (iso: string) => iso.startsWith('2026-11')
const order = (actorId: string, cents: number, p: Partial<{ simulated: boolean; status: 'completed' | 'canceled'; createdAt: string }> = {}) => ({
  simulated: false,
  status: 'completed' as const,
  createdAt: '2026-11-10T12:00:00.000Z',
  timeline: [{ at: '', text: '', actorId }],
  items: [{ unitPriceCents: cents, quantity: 1 }] as never,
  discountCents: 0,
  ...p,
})

describe('people', () => {
  it('attributes sales to whoever created the order, ignoring simulated, canceled and other months', () => {
    const s = salesByMember([order('a', 1000), order('a', 500), order('b', 999, { simulated: true }), order('b', 999, { status: 'canceled' }), order('b', 999, { createdAt: '2026-10-01T12:00:00.000Z' })], inNov)
    expect(s.get('a')).toBe(1500)
    expect(s.has('b')).toBe(false)
  })

  it('previews payroll: base + commission + benefits − open advances of the month', () => {
    const members = [
      { id: 'a', role: 'cashier' as const, status: 'active' as const },
      { id: 'z', role: 'manager' as const, status: 'invited' as const },
    ]
    const data = {
      compensation: [{ memberId: 'a', baseCents: 200_000, commissionRate: 0.05, benefits: [{ id: 'vt', label: 'VT', cents: 10_000 }] }],
      advances: [
        { id: '1', memberId: 'a', cents: 30_000, at: '2026-11-05T12:00:00.000Z', note: '', settled: false },
        { id: '2', memberId: 'a', cents: 99_999, at: '2026-11-05T12:00:00.000Z', note: '', settled: true },
      ],
    }
    const { lines } = payrollPreview(members, data, new Map([['a', 100_000]]), inNov)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ base: 200_000, commission: 5_000, benefits: 10_000, advances: 30_000, net: 185_000 })
  })

  it('uses demonstrative defaults by role until the company fills values', () => {
    expect(compensationOf(undefined, { id: 'x', role: 'owner' }).benefits).toEqual([])
    expect(compensationOf(undefined, { id: 'x', role: 'attendant' }).commissionRate).toBeGreaterThan(0)
  })
})
