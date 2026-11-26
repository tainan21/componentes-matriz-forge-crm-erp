import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Composer, type ComposerProps, ConversationList, type ConversationListItem, MessageBubble, virtualWindow } from './conversation'

const item = (i: number, extra: Partial<ConversationListItem> = {}): ConversationListItem => ({ id: `c${i}`, href: `/inbox/c${i}`, name: `Cliente ${i}`, preview: 'Oi', time: '10:00', timeISO: '2026-01-01T10:00:00Z', unread: 0, ...extra })

const composer = (p: Partial<ComposerProps> = {}) =>
  renderToStaticMarkup(createElement(Composer, { value: '', onChange: () => {}, onSend: () => {}, mode: 'reply', onModeChange: () => {}, windowOpen: true, templates: [], onPickTemplate: () => {}, ...p }))

describe('virtualWindow', () => {
  it('renders only the visible rows plus overscan, padding the rest', () => {
    const w = virtualWindow({ scrollTop: 760, viewportHeight: 380, rowHeight: 76, count: 500, overscan: 2 })
    expect(w).toEqual({ start: 8, end: 17, padTop: 8 * 76, padBottom: (500 - 17) * 76 })
  })

  it('clamps at both ends and handles empty lists', () => {
    expect(virtualWindow({ scrollTop: -50, viewportHeight: 300, rowHeight: 76, count: 3 }).start).toBe(0)
    expect(virtualWindow({ scrollTop: 99_999, viewportHeight: 300, rowHeight: 76, count: 10 }).end).toBe(10)
    expect(virtualWindow({ scrollTop: 0, viewportHeight: 300, rowHeight: 76, count: 0 })).toEqual({ start: 0, end: 0, padTop: 0, padBottom: 0 })
  })
})

describe('ConversationList', () => {
  it('marks the open conversation and announces unread counts in words', () => {
    const html = renderToStaticMarkup(createElement(ConversationList, { items: [item(1, { unread: 2 }), item(2)], selectedId: 'c2' }))
    expect(html).toContain('href="/inbox/c2"')
    expect((html.match(/aria-current="page"/g) ?? []).length).toBe(1)
    expect(html).toContain('2 mensagens não lidas')
  })

  it('virtualizes long lists (500 rows never render 500 links)', () => {
    const items = Array.from({ length: 500 }, (_, i) => item(i))
    const html = renderToStaticMarkup(createElement(ConversationList, { items }))
    const rendered = (html.match(/data-conv-item/g) ?? []).length
    expect(rendered).toBeGreaterThan(0)
    expect(rendered).toBeLessThan(60)
    expect(html).toContain('aria-setsize="500"')
  })

  it('exposes filters as pressed toggles with counts', () => {
    const html = renderToStaticMarkup(createElement(ConversationList, { items: [], filters: [{ id: 'open', label: 'Abertas', count: 3 }, { id: 'mine', label: 'Minhas' }], activeFilter: 'open' }))
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('Nenhuma conversa aqui')
  })
})

describe('Composer (24 h guard)', () => {
  it('window closed: free text is disabled and the template button is the way out', () => {
    const html = composer({ windowOpen: false, value: 'oi' })
    expect(html).toContain('A janela de 24 horas fechou')
    expect(html).toMatch(/<textarea[^>]*disabled=""/)
    expect(html).toMatch(/aria-label="Enviar"[^>]*disabled=""|disabled=""[^>]*aria-label="Enviar"/)
  })

  it('window closed but internal note: writing is allowed', () => {
    const html = composer({ windowOpen: false, mode: 'note', value: 'lembrar de ligar' })
    expect(html).not.toMatch(/<textarea[^>]*disabled=""/)
    expect(html).toContain('Nota interna: só a equipe vê')
  })

  it('window open: sending is enabled once there is text', () => {
    expect(composer({ value: 'oi' })).not.toMatch(/aria-label="Enviar"[^>]*disabled=""/)
    expect(composer({ value: '   ' })).toMatch(/disabled=""[^>]*aria-label="Enviar"|aria-label="Enviar"[^>]*disabled=""/)
  })
})

describe('MessageBubble', () => {
  it('failed outbound messages say why and offer "Tentar de novo"', () => {
    const html = renderToStaticMarkup(createElement(MessageBubble, { direction: 'out', text: 'Oi', time: '10:00', timeISO: 'x', status: 'failed', failureReason: 'WhatsApp fora do ar.', onRetry: () => {} }))
    expect(html).toContain('aria-label="Não enviada"')
    expect(html).toContain('WhatsApp fora do ar.')
    expect(html).toContain('Tentar de novo')
  })

  it('templates and notes are labelled', () => {
    expect(renderToStaticMarkup(createElement(MessageBubble, { direction: 'out', text: 'Oi', time: '1', timeISO: 'x', templateName: 'Retomar conversa' }))).toContain('Modelo · Retomar conversa')
    expect(renderToStaticMarkup(createElement(MessageBubble, { direction: 'note', text: 'Oi', time: '1', timeISO: 'x', authorName: 'Ana' }))).toContain('Nota interna · Ana')
  })
})
