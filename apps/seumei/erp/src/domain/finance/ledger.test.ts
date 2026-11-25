import { describe, expect, it } from 'vitest'
import type { FinanceEntry } from '@/mocks/types'
import { accountGroupOf, aging, buildDre, cashFlow, costCenterOf } from './ledger'

let n = 0
const e = (p: Partial<FinanceEntry>): FinanceEntry => ({
  id: `f${++n}`,
  kind: 'expense',
  description: 'x',
  amountCents: 1000,
  status: 'confirmed',
  source: { type: 'manual', id: null },
  category: 'Outros',
  competenceDate: '2026-11-10T12:00:00.000Z',
  dueDate: null,
  paymentDate: '2026-11-10T12:00:00.000Z',
  method: 'pix',
  simulated: false,
  history: [],
  ...p,
})

describe('account groups and cost centers', () => {
  it('classifies known categories ignoring accents and case', () => {
    expect(accountGroupOf(e({ category: 'Água' }))).toBe('fixed_expenses')
    expect(accountGroupOf(e({ category: 'insumos' }))).toBe('variable_costs')
    expect(accountGroupOf(e({ category: 'Folha' }))).toBe('personnel')
    expect(accountGroupOf(e({ category: 'Serviços' }))).toBe('fixed_expenses')
    expect(accountGroupOf(e({ kind: 'receipt', category: 'Serviços' }))).toBe('revenue')
  })

  it('falls back by kind and never flips the direction of money', () => {
    expect(accountGroupOf(e({ category: 'Algo novo' }))).toBe('other_expenses')
    expect(accountGroupOf(e({ kind: 'receipt', category: 'Insumos' }))).toBe('revenue')
    expect(accountGroupOf(e({ kind: 'refund', category: 'Vendas' }))).toBe('deductions')
  })

  it('derives cost centers from origin, explicit value wins', () => {
    expect(costCenterOf(e({ source: { type: 'purchase', id: 'p' }, category: 'Insumos' }))).toBe('Compras')
    expect(costCenterOf(e({ kind: 'receipt', source: { type: 'order', id: 'o' }, category: 'Vendas' }))).toBe('Vendas')
    expect(costCenterOf(e({ category: 'Aluguel' }))).toBe('Administrativo')
    expect(costCenterOf({ ...e({ category: 'Aluguel' }), costCenter: 'Produção' })).toBe('Produção')
  })
})

describe('DRE', () => {
  it('builds subtotals on competence basis, excluding forecast, canceled and simulated', () => {
    const entries = [
      e({ kind: 'receipt', category: 'Vendas', amountCents: 100_000 }),
      e({ kind: 'refund', category: 'Devoluções', amountCents: 5_000 }),
      e({ category: 'Insumos', amountCents: 30_000, status: 'pending' }),
      e({ category: 'Aluguel', amountCents: 20_000 }),
      e({ category: 'Folha', amountCents: 25_000 }),
      e({ kind: 'receipt', category: 'Vendas', amountCents: 999_999, status: 'forecast' }),
      e({ category: 'Aluguel', amountCents: 999_999, status: 'canceled' }),
      e({ category: 'Aluguel', amountCents: 999_999, simulated: true }),
      e({ category: 'Aluguel', amountCents: 999_999, competenceDate: '2026-10-10T12:00:00.000Z' }),
    ]
    const { lines, entries: counted } = buildDre(entries, '2026-11')
    const get = (id: string) => lines.find((l) => l.id === id)!.cents
    expect(counted).toBe(5)
    expect(get('revenue')).toBe(100_000)
    expect(get('net')).toBe(95_000)
    expect(get('contribution')).toBe(65_000)
    expect(get('operating')).toBe(20_000)
    expect(get('result')).toBe(20_000)
    expect(lines.find((l) => l.id === 'contribution')!.share).toBeCloseTo(0.65)
  })

  it('reports no data for an empty month', () => {
    expect(buildDre([], '2026-11').hasData).toBe(false)
  })
})

describe('cash flow and aging', () => {
  const now = Date.parse('2026-11-18T12:00:00.000Z')
  it('separates realized past weeks from projected open entries', () => {
    const weeks = cashFlow(
      [
        e({ kind: 'receipt', amountCents: 50_000, paymentDate: '2026-11-03T12:00:00.000Z' }),
        e({ amountCents: 10_000, status: 'scheduled', dueDate: '2026-11-25T12:00:00.000Z', paymentDate: null }),
        e({ amountCents: 7_000, status: 'pending', dueDate: '2026-11-01T12:00:00.000Z', paymentDate: null }),
      ],
      now,
    )
    expect(weeks).toHaveLength(12)
    expect(weeks.filter((w) => !w.projected).reduce((a, w) => a + w.inflow, 0)).toBe(50_000)
    expect(weeks.filter((w) => w.projected).reduce((a, w) => a + w.outflow, 0)).toBe(10_000)
    expect(weeks.at(-1)!.balance).toBe(40_000)
  })

  it('groups open bills by due date, forecasts excluded', () => {
    const { buckets, total, count } = aging(
      [
        e({ status: 'pending', dueDate: '2026-10-01T12:00:00.000Z', paymentDate: null }),
        e({ status: 'pending', dueDate: '2026-11-15T12:00:00.000Z', paymentDate: null }),
        e({ status: 'scheduled', dueDate: '2026-11-20T12:00:00.000Z', paymentDate: null }),
        e({ status: 'scheduled', dueDate: '2027-02-01T12:00:00.000Z', paymentDate: null }),
        e({ status: 'forecast', dueDate: '2026-11-20T12:00:00.000Z', paymentDate: null }),
        e({ kind: 'receipt', status: 'pending', dueDate: '2026-11-20T12:00:00.000Z', paymentDate: null }),
      ],
      now,
      'payable',
    )
    expect(count).toBe(4)
    expect(total).toBe(4000)
    expect(buckets.map((b) => b.entries.length)).toEqual([1, 1, 1, 0, 1])
  })
})
