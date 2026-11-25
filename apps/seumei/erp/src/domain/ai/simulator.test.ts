import { describe, expect, it } from 'vitest'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { AiRunSchema, sanitizeConversations } from './contracts'
import { type AiData, detectIntent, insightsFrom, simulate } from './simulator'

const NOW = Date.parse('2026-11-18T15:00:00Z')
const DAY = 86_400_000
const iso = (offsetDays: number) => new Date(NOW + offsetDays * DAY).toISOString()

const data = (over: Partial<AiData> = {}): AiData => ({
  now: NOW,
  areas: { sales: true, stock: true, crm: true, finance: true, catalog: true },
  orders: [
    { totalCents: 5000, createdAt: iso(-1), canceled: false, simulated: false, items: [{ name: 'Café', quantity: 2, cents: 1000 }] },
    { totalCents: 9000, createdAt: iso(-2), canceled: false, simulated: true, items: [{ name: 'Bolo', quantity: 1, cents: 9000 }] },
    { totalCents: 3000, createdAt: iso(-9), canceled: false, simulated: false, items: [{ name: 'Café', quantity: 1, cents: 500 }] },
  ],
  lowStock: [{ name: 'Leite', balance: 1, minimum: 5, unit: 'l', coverageDays: 0.5 }],
  customers: [
    { id: 'c1', name: 'Ana', lastOrderAt: iso(-40), orderCount: 3, totalCents: 20000 },
    { id: 'c2', name: 'Bia', lastOrderAt: iso(-2), orderCount: 5, totalCents: 30000 },
  ],
  dues: [{ description: 'Aluguel', amountCents: 150000, dueDate: iso(-1), kind: 'out' }],
  margins: [{ name: 'Café', priceCents: 500, costCents: 300 }],
  ...over,
})

describe('assistente (simulação local)', () => {
  it('detects intents in plain Portuguese, accents or not', () => {
    expect(detectIntent('Como foram as vendas?')).toBe('sales.summary')
    expect(detectIntent('o que está acabando no estoque')).toBe('stock.health')
    expect(detectIntent('Clientes sumidos para reativar')).toBe('customers.reactivation')
    expect(detectIntent('tem conta vencendo?')).toBe('finance.dues')
    expect(detectIntent('qual a margem')).toBe('catalog.margins')
    expect(detectIntent('bom dia')).toBe('help')
  })

  it('never counts simulated or canceled orders as revenue', () => {
    const r = simulate('vendas da semana', data())
    expect(r.text).toContain('1 pedidos')
    const metrics = r.run.results[0]
    expect(metrics.kind === 'metrics' && metrics.items[0].value).toMatch(/50,00/)
  })

  it('answers honestly when the area is not active', () => {
    const r = simulate('estoque baixo', data({ areas: { sales: true, stock: false, crm: true, finance: true, catalog: true } }))
    expect(r.text).toMatch(/não está ativa/)
    expect(r.run.steps[0].status).toBe('skipped')
  })

  it('only proposes side effects; approval starts pending', () => {
    const r = simulate('clientes sumidos', data())
    expect(r.run.approval?.status).toBe('pending')
    expect(Object.keys(r.run.approval?.payload ?? {})).toEqual(['c1'])
  })

  it('every reply matches the run contract', () => {
    for (const p of ['vendas', 'estoque', 'clientes sumidos', 'contas', 'margem', 'mais vendidos', 'oi']) expect(AiRunSchema.safeParse(simulate(p, data()).run).success).toBe(true)
  })

  it('insights follow the active areas', () => {
    expect(insightsFrom(data()).map((i) => i.id)).toEqual(expect.arrayContaining(['stock', 'dues', 'crm']))
    expect(insightsFrom(data({ areas: { sales: false, stock: false, crm: false, finance: false, catalog: false } }))).toEqual([])
  })

  it('drops malformed persisted conversations and apps', () => {
    expect(sanitizeConversations([{ id: 1 }, null, { id: 'a', title: 't', createdAt: 'x', updatedAt: 'x', messages: [] }])).toHaveLength(1)
    expect(sanitizeConnectedApps([{ id: 'ifood', account: 'A' }, { id: 'nope' }, { id: 'ifood' }]).map((a) => a.id)).toEqual(['ifood'])
  })
})
