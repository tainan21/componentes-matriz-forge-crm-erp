import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ExperienceRail, type ExperienceRailItem } from './experience-rail'

const item = (id: string, extra: Partial<ExperienceRailItem> = {}): ExperienceRailItem => ({ id, label: id, href: `/${id}`, icon: createElement('svg'), ...extra })

describe('ExperienceRail', () => {
  it('renders a named navigation landmark with every primary destination', () => {
    const html = renderToStaticMarkup(createElement(ExperienceRail, { label: 'Menu do CRM', items: [item('conversas'), item('clientes')] }))
    expect(html).toContain('<nav')
    expect(html).toContain('aria-label="Menu do CRM"')
    expect(html).toContain('href="/conversas"')
    expect(html).toContain('href="/clientes"')
    expect(html).not.toContain('aria-expanded')
  })

  it('marks the current page and announces badges with their meaning', () => {
    const html = renderToStaticMarkup(createElement(ExperienceRail, { label: 'Menu', items: [item('tarefas', { active: true, badge: 3, badgeLabel: 'atrasadas' })] }))
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('aria-label="tarefas, 3 atrasadas"')
  })

  it('offers the rest under a collapsed "Mais" button (keyboard reachable, closed by default)', () => {
    const html = renderToStaticMarkup(createElement(ExperienceRail, { label: 'Menu', items: [item('a')], more: [item('b')] }))
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('>Mais<')
    expect(html).not.toContain('href="/b"')
    expect((html.match(/data-rail-item/g) ?? []).length).toBe(2)
  })
})
