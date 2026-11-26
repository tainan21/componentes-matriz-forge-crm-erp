import { describe, expect, it } from 'vitest'
import { erpActions, rankActions, type TodayItem } from './today'

const NOW = Date.parse('2026-11-26T15:00:00Z')
const item = (key: string, o: Partial<TodayItem> = {}): TodayItem => ({ key, kind: 'task', urgency: 'today', title: key, reason: 'r', href: '/', dueAt: null, ownerId: null, action: 'Abrir', ...o })

describe('rankActions', () => {
  it('orders by urgency, then who is waiting, then deadline', () => {
    const out = rankActions([
      item('cold-deal', { kind: 'deal', urgency: 'cold' }),
      item('task-today', { dueAt: '2026-11-26T18:00:00Z' }),
      item('conv-today', { kind: 'conversation', dueAt: '2026-11-26T20:00:00Z' }),
      item('late-ticket', { kind: 'ticket', urgency: 'late' }),
      item('task-today-early', { dueAt: '2026-11-26T16:00:00Z' }),
    ])
    expect(out.map((i) => i.key)).toEqual(['late-ticket', 'conv-today', 'task-today-early', 'task-today', 'cold-deal'])
  })

  it('removes done items and sinks snoozed ones', () => {
    const out = rankActions([item('a', { urgency: 'late' }), item('b'), item('c', { urgency: 'cold' })], { done: new Set(['b']), snoozed: new Set(['a']) })
    expect(out.map((i) => i.key)).toEqual(['c', 'a'])
  })

  it('is pure and stable (does not mutate input)', () => {
    const input = [item('b'), item('a')]
    expect(rankActions(input).map((i) => i.key)).toEqual(['a', 'b'])
    expect(input.map((i) => i.key)).toEqual(['b', 'a'])
  })
})

describe('erpActions', () => {
  it('turns ERP signals into explained actions', () => {
    const out = erpActions(
      {
        pendingOrders: [{ id: 'o1', number: 42, customerName: 'Ana', createdAt: new Date(NOW - 30 * 60_000).toISOString() }],
        criticalStock: [{ id: 'i1', name: 'Farinha', status: 'out' }],
        unpaidCompleted: [{ id: 'o2', number: 7, customerName: null, completedAt: '2026-11-26T10:00:00Z' }],
      },
      NOW,
    )
    expect(out.map((i) => [i.kind, i.urgency])).toEqual([
      ['order', 'late'],
      ['stock', 'now'],
      ['payment', 'today'],
    ])
    expect(out[0].reason).toContain('30 min')
    expect(out.every((i) => i.action.length > 0)).toBe(true)
  })
})
