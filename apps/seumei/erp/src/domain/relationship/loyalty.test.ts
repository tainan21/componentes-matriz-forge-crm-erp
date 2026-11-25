import { describe, expect, it } from 'vitest'
import { DEFAULT_LOYALTY, pointsByCustomer, sanitizeLoyalty, segmentOf } from './loyalty'

const now = Date.parse('2026-11-18T12:00:00.000Z')
const ago = (d: number) => new Date(now - d * 86_400_000).toISOString()

describe('segments', () => {
  it('classifies by recency, frequency and value', () => {
    expect(segmentOf({ id: 'a', orderCount: 0, totalCents: 0, lastOrderAt: null }, now)).toBeNull()
    expect(segmentOf({ id: 'a', orderCount: 8, totalCents: 50_000, lastOrderAt: ago(3) }, now)).toBe('champions')
    expect(segmentOf({ id: 'a', orderCount: 4, totalCents: 8_000, lastOrderAt: ago(10) }, now)).toBe('loyal')
    expect(segmentOf({ id: 'a', orderCount: 1, totalCents: 2_000, lastOrderAt: ago(5), firstOrderAt: ago(5) }, now)).toBe('new')
    expect(segmentOf({ id: 'a', orderCount: 5, totalCents: 9_000, lastOrderAt: ago(45) }, now)).toBe('at_risk')
    expect(segmentOf({ id: 'a', orderCount: 5, totalCents: 9_000, lastOrderAt: ago(120) }, now)).toBe('lost')
  })
})

describe('loyalty points', () => {
  const orders = [
    { customerId: 'c1', createdAt: ago(5), totalCents: 2_590, simulated: false, canceled: false },
    { customerId: 'c1', createdAt: ago(400), totalCents: 10_000, simulated: false, canceled: false },
    { customerId: 'c1', createdAt: ago(5), totalCents: 10_000, simulated: true, canceled: false },
    { customerId: 'c2', createdAt: ago(5), totalCents: 10_000, simulated: false, canceled: true },
  ]
  it('counts only real, valid orders and nothing when disabled', () => {
    expect(pointsByCustomer(orders, DEFAULT_LOYALTY, now).size).toBe(0)
    const p = pointsByCustomer(orders, { ...DEFAULT_LOYALTY, enabled: true, pointsPerReal: 2 }, now)
    expect(p.get('c1')).toBe(51)
    expect(p.has('c2')).toBe(false)
  })
  it('sanitizes the program', () => {
    expect(sanitizeLoyalty({ pointsPerReal: -1, rewardAt: 5, rewardLabel: '  ' })).toMatchObject({ pointsPerReal: 0.1, rewardAt: 10, rewardLabel: DEFAULT_LOYALTY.rewardLabel })
  })
})
