import { describe, expect, it } from 'vitest'
import { NAV_MAX, NAV_MIN, type StoreNavConfig, defaultNav, sanitizeNav, visibleNavItems } from './navigation'
import { STORE_TEMPLATES, TEMPLATE_IDS } from './templates'

describe('store navigation', () => {
  it('gives every template a usable default menu', () => {
    for (const id of TEMPLATE_IDS) {
      const nav = defaultNav(id)
      const shown = visibleNavItems(nav, STORE_TEMPLATES[id].flow)
      expect(shown.length).toBeGreaterThanOrEqual(NAV_MIN)
      expect(shown.length).toBeLessThanOrEqual(NAV_MAX)
    }
  })

  it('food templates keep the bag on top with combos and promotions', () => {
    for (const id of ['menu-express', 'cafe-padaria'] as const) {
      const nav = defaultNav(id)
      expect(nav.cart).toBe('top')
      expect(nav.items.map((i) => i.to)).toEqual(expect.arrayContaining(['catalog', 'combos', 'promos']))
    }
  })

  it('never drops the bag when it lives in a full menu', () => {
    const nav: StoreNavConfig = {
      style: 'bar',
      cart: 'bottom',
      showLabels: true,
      items: ['home', 'catalog', 'search', 'combos', 'promos', 'club'].map((to) => ({ id: to, to: to as never, label: to, enabled: true })),
    }
    const shown = visibleNavItems(nav, 'cart')
    expect(shown).toHaveLength(NAV_MAX)
    expect(shown.some((i) => i.to === 'cart')).toBe(true)
  })

  it('hides the bag item when the bag is on top', () => {
    const nav = { ...defaultNav('mercado'), cart: 'top' as const }
    expect(visibleNavItems(nav, 'cart').some((i) => i.to === 'cart')).toBe(false)
  })

  it('hides destinations the order flow cannot serve', () => {
    const nav = defaultNav('servicos-agenda')
    expect(visibleNavItems(nav, 'cart').some((i) => i.to === 'booking')).toBe(false)
  })

  it('sanitizes stored garbage back to a valid menu', () => {
    expect(sanitizeNav(null, 'mercado')).toEqual(defaultNav('mercado'))
    const nav = sanitizeNav({ style: 'weird', items: [{ to: 'http://evil' }, { to: 'catalog', label: '   ' }] }, 'mercado')
    expect(nav.style).toBe(defaultNav('mercado').style)
    expect(nav.items).toEqual(defaultNav('mercado').items)
  })
})
