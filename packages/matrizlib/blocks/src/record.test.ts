import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActivityTimeline, filterActivity, RecordDetail } from './record'

const items = [
  { id: 'a', at: '2026-01-02', time: '2 jan', source: 'pedido', title: 'Pedido #1' },
  { id: 'b', at: '2026-01-05', time: '5 jan', source: 'conversa', title: 'Mensagem' },
  { id: 'c', at: '2026-01-03', time: '3 jan', source: 'pedido', title: 'Pedido #2' },
]

describe('filterActivity', () => {
  it('sorts newest first and filters by source', () => {
    expect(filterActivity(items, null).map((i) => i.id)).toEqual(['b', 'c', 'a'])
    expect(filterActivity(items, new Set(['pedido'])).map((i) => i.id)).toEqual(['c', 'a'])
    expect(filterActivity(items, new Set()).length).toBe(3)
  })
})

describe('ActivityTimeline', () => {
  it('labels each entry with its source and pages long histories', () => {
    const html = renderToStaticMarkup(createElement(ActivityTimeline, { items, sources: [{ id: 'pedido', label: 'Pedidos (ERP)' }, { id: 'conversa', label: 'WhatsApp' }, { id: 'nota', label: 'Notas' }], pageSize: 2 }))
    expect(html).toContain('Pedidos (ERP)')
    expect(html).toContain('Mostrar mais (1)')
    expect(html).toMatch(/aria-pressed="false"[^>]*disabled=""|disabled=""[^>]*aria-pressed="false"/)
  })
})

describe('RecordDetail', () => {
  it('renders the side column as a named landmark', () => {
    const html = renderToStaticMarkup(createElement(RecordDetail, { aside: 'x', asideLabel: 'Contato', children: 'main' }))
    expect(html).toContain('<aside aria-label="Contato"')
  })
})
