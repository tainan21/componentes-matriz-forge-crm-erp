import { describe, expect, it } from 'vitest'
import { stockHealth, suggestPurchase } from '@/domain/supply/intelligence'
import { breakdown, comboCost, comboListPrice, priceForContribution, priceForMarkup } from './pricing'

describe('pricing', () => {
  it('computes markup, gross margin and contribution after fees', () => {
    const b = breakdown(2000, 800, 0.05)
    expect(b.markup).toBeCloseTo(2.5)
    expect(b.grossMargin).toBeCloseTo(0.6)
    expect(b.fees).toBe(100)
    expect(b.contribution).toBe(1100)
    expect(b.contributionRatio).toBeCloseTo(0.55)
    expect(breakdown(1000, 0).markup).toBeNull()
  })

  it('finds the price for a target contribution, or null when unreachable', () => {
    expect(priceForContribution(800, 0.55, 0.05)).toBe(2000)
    expect(priceForContribution(800, 0.9, 0.1)).toBeNull()
    expect(priceForMarkup(800, 2.5)).toBe(2000)
  })

  it('combo cost comes from components; unknown never looks like 99% margin', () => {
    const cost = new Map([
      ['a', 200],
      ['b', 150],
    ])
    expect(comboCost([{ variantId: 'a', quantity: 2 }, { variantId: 'b', quantity: 1 }], (id) => cost.get(id))).toEqual({ cents: 550, missing: [] })
    expect(comboCost([{ variantId: 'a', quantity: 1 }, { variantId: 'x', quantity: 1 }], (id) => cost.get(id))).toEqual({ cents: null, missing: ['x'] })
    expect(comboCost([], () => 0).cents).toBeNull()
    expect(comboListPrice([{ variantId: 'a', quantity: 2 }], () => 600)).toBe(1200)
  })
})

describe('stock health', () => {
  const now = Date.parse('2026-11-18T12:00:00.000Z')
  const at = (daysAgo: number) => new Date(now - daysAgo * 86_400_000 + 1000).toISOString()
  const item = { minimum: 2, costCents: 100, incoming: 0, active: true }

  it('flags idle, stockout, excess and healthy items', () => {
    const out = stockHealth(
      [
        { ...item, id: 'idle', balance: 10, dailyUse: 0 },
        { ...item, id: 'rupt', balance: 5, dailyUse: 1 },
        { ...item, id: 'exc', balance: 100, dailyUse: 1 },
        { ...item, id: 'ok', balance: 10, dailyUse: 1 },
      ],
      [
        { ingredientId: 'rupt', type: 'entry', quantity: 5, at: at(2) },
        { ingredientId: 'rupt', type: 'consumption', quantity: -3, at: at(5) },
        { ingredientId: 'exc', type: 'consumption', quantity: -10, at: at(3) },
        { ingredientId: 'ok', type: 'consumption', quantity: -10, at: at(3) },
      ],
      now,
    )
    const by = new Map(out.map((o) => [o.id, o]))
    expect(by.get('idle')!.health).toBe('idle')
    expect(by.get('idle')!.tiedCents).toBe(1000)
    expect(by.get('rupt')!.health).toBe('stockout')
    expect(by.get('rupt')!.stockoutDays).toBeGreaterThan(0)
    expect(by.get('exc')!.health).toBe('excess')
    expect(by.get('ok')!.health).toBe('healthy')
    expect(by.get('ok')!.turnover).toBeGreaterThan(0)
  })

  it('suggests purchase by consumption, lead time and what is on the way', () => {
    expect(suggestPurchase({ ...item, id: 'a', balance: 4, dailyUse: 1 }, 2, 7)).toEqual({ quantity: 7, cents: 700 })
    expect(suggestPurchase({ ...item, id: 'a', balance: 4, dailyUse: 1, incoming: 10 }, 2, 7)).toBeNull()
    expect(suggestPurchase({ ...item, id: 'a', balance: 4, dailyUse: 0 }, 2, 7)).toBeNull()
  })
})
