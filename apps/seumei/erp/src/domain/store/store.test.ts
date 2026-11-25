import { describe, expect, it } from 'vitest'
import { MAX_LINE_QTY, addToCart, buildLine, cartTotals, defaultSelection, evaluateCoupon, setQuantity, validateSelection } from './cart'
import { canDisableOrRemove, experienceFromTemplate, moveSections, sanitizeExperience } from './experience'
import { STORE_THEME_LIBRARY, STORE_THEME_ORDER } from './presets'
import { SAMPLE_CATALOGS } from './samples'
import { STORE_TEMPLATES, TEMPLATE_IDS, recommendTemplates } from './templates'
import { buildWhatsAppMessage, isSafeExternalUrl, normalizeWhatsApp, whatsappLink } from './whatsapp'

const burger = SAMPLE_CATALOGS.burger
const combo = burger.products.find((p) => p.id === 'b-combo-classico')!
const smash = burger.products.find((p) => p.id === 'b-smash')!

describe('cart', () => {
  it('requires required groups and validates combo slots', () => {
    const sel = defaultSelection(smash)
    expect(validateSelection(smash, sel)).toEqual({})
    const missing = { ...sel, options: {} }
    expect(Object.keys(validateSelection(smash, missing))).toContain('group:ponto')
    const badCombo = { ...defaultSelection(combo), combo: {} }
    expect(Object.keys(validateSelection(combo, badCombo)).some((k) => k.startsWith('slot:'))).toBe(true)
  })

  it('recomputes price from catalog: combo deltas + extras', () => {
    const sel = defaultSelection(combo)
    sel.combo.burger = 'cheddar' // +4
    sel.options.extras = ['bacon'] // +5
    expect(buildLine(combo, sel).unitPriceCents).toBe(4290 + 400 + 500)
  })

  it('merges identical configurations and caps quantity', () => {
    const line = buildLine(smash, defaultSelection(smash), 60)
    let { lines } = addToCart([], line)
    ;({ lines } = addToCart(lines, line))
    expect(lines).toHaveLength(1)
    expect(lines[0]!.quantity).toBe(MAX_LINE_QTY)
    expect(setQuantity(lines, line.key, 0)).toHaveLength(0)
  })

  it('applies coupons only to eligible lines and never goes negative', () => {
    const coupons = STORE_TEMPLATES['menu-express'].coupons
    const smashLine = buildLine(smash, defaultSelection(smash), 2)
    expect(evaluateCoupon('combo5', coupons, [smashLine]).ok).toBe(false)
    const comboLine = buildLine(combo, defaultSelection(combo), 1)
    const r = evaluateCoupon(' combo5 ', coupons, [smashLine, comboLine])
    expect(r.ok && r.discountCents).toBe(500)
    const totals = cartTotals([comboLine], { coupon: { ok: true, coupon: coupons[0]!, discountCents: 999999, eligibleCents: 1 } })
    expect(totals.totalCents).toBe(0)
    expect(evaluateCoupon('NADA', coupons, [comboLine])).toEqual({ ok: false, reason: 'Cupom não encontrado.' })
  })
})

describe('whatsapp', () => {
  it('normalizes Brazilian numbers', () => {
    expect(normalizeWhatsApp('(11) 98888-7777')).toBe('5511988887777')
    expect(normalizeWhatsApp('+55 11 98888-7777')).toBe('5511988887777')
    expect(normalizeWhatsApp('123')).toBeNull()
    expect(whatsappLink('', 'x')).toBeNull()
  })

  it('builds a structured, encoded message', () => {
    const line = buildLine(combo, defaultSelection(combo))
    const text = buildWhatsAppMessage({
      reference: 'DEMO-1',
      storeName: 'Loja',
      customer: { name: 'Ana' },
      lines: [line],
      totals: cartTotals([line]),
      fulfillment: { kind: 'pickup' },
      payment: 'pix',
      intent: 'order',
    })
    expect(text).toContain('1× Combo Clássico')
    expect(text).toContain('Burger: Smash duplo')
    expect(whatsappLink('11988887777', text)).toMatch(/^https:\/\/wa\.me\/5511988887777\?text=/)
  })

  it('accepts only safe https external links', () => {
    expect(isSafeExternalUrl('https://instagram.com/loja')).toBe(true)
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('http://x.com')).toBe(false)
    expect(isSafeExternalUrl('https://user:pw@x.com')).toBe(false)
  })
})

describe('templates & experience', () => {
  it('every template has a selling home page and a valid preset', () => {
    for (const id of TEMPLATE_IDS) {
      const cfg = experienceFromTemplate(id)
      const home = cfg.pages.find((p) => p.id === 'home')!
      expect(home.sections.some((s) => ['product-grid', 'carousel', 'combos', 'booking'].includes(s.kind))).toBe(true)
      expect(STORE_THEME_LIBRARY[cfg.themeId]).toBeDefined()
      expect(SAMPLE_CATALOGS[STORE_TEMPLATES[id].sample].products.length).toBeGreaterThan(3)
    }
  })

  it('templates are structurally distinct', () => {
    const signatures = TEMPLATE_IDS.map((id) => {
      const t = STORE_TEMPLATES[id]
      return [t.layout.header, t.layout.mobileNav, t.layout.cart, t.flow, ...t.home().map((s) => s.kind)].join('/')
    })
    expect(new Set(signatures).size).toBe(TEMPLATE_IDS.length)
  })

  it('sanitizes corrupt storage to safe defaults', () => {
    expect(sanitizeExperience(null, 'essencial').templateId).toBe('essencial')
    const cfg = sanitizeExperience(
      { version: 1, templateId: 'mercado', themeId: 'NOPE', pages: [{ id: 'home', sections: [{ kind: 'evil', props: {} }, { id: 'g', kind: 'product-grid', props: { title: 42, columnsMobile: 1 } }] }] },
      'essencial',
    )
    expect(cfg.themeId).toBe(STORE_TEMPLATES.mercado.preset)
    const home = cfg.pages[0]!
    expect(home.sections).toHaveLength(1)
    expect(home.sections[0]!.kind).toBe('product-grid')
    const props = home.sections[0]!.props as { title: string; columnsMobile: number }
    expect(props.title).toBe('Cardápio')
    expect(props.columnsMobile).toBe(1)
  })

  it('protects the last selling section and moves blocks', () => {
    const cfg = experienceFromTemplate('essencial')
    const home = cfg.pages[0]!
    const grid = home.sections.find((s) => s.kind === 'product-grid')!
    expect(canDisableOrRemove(home, grid.id).ok).toBe(false)
    const ids = home.sections.map((s) => s.id)
    const moved = moveSections(home.sections, [ids[0]!], 1).map((s) => s.id)
    expect(moved[1]).toBe(ids[0])
  })

  it('recommends by niche with a reason', () => {
    const r = recommendTemplates({ niche: 'BAKERY', businessType: 'FOOD' })
    expect(r[0]!.templateId).toBe('confeitaria-atelier')
    expect(r[0]!.reason.length).toBeGreaterThan(10)
    expect(recommendTemplates({ niche: null, businessType: 'SERVICES' })[0]!.templateId).toBe('servicos-agenda')
  })

  it('theme library keeps the 10 legacy ids and ships light + dark', () => {
    expect(STORE_THEME_ORDER.length).toBeGreaterThanOrEqual(18)
    for (const id of STORE_THEME_ORDER) {
      expect(STORE_THEME_LIBRARY[id].variants.light.background).toMatch(/^#/)
      expect(STORE_THEME_LIBRARY[id].variants.dark.background).toMatch(/^#/)
    }
  })
})
