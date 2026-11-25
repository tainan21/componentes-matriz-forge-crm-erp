import { describe, expect, it } from 'vitest'
import { SEED_VERSION, type SeedProfile, seedProfileFor } from '@/domain/experience/seed-profile'
import { createSeed, resolveSeedProfile } from './seed'
import { isSeedOutdated, refreshSeedKeepingUserData } from './seed-refresh'

const NOW = Date.UTC(2026, 10, 6, 15, 0)
const PROFILES: SeedProfile[] = ['cafe', 'restaurant', 'fashion', 'beauty', 'workshop', 'other']
const FOOD_WORDS = /leite|café em grãos|polvilho|farinha|frango|queijo/i

describe('seed profile resolver', () => {
  it('maps niches to packs and falls back by business type', () => {
    expect(seedProfileFor({ businessType: 'RETAIL', niche: 'FASHION' })).toBe('fashion')
    expect(seedProfileFor({ businessType: 'SERVICES', niche: 'BEAUTY' })).toBe('beauty')
    expect(seedProfileFor({ businessType: 'SERVICES', niche: 'MAINTENANCE' })).toBe('workshop')
    expect(seedProfileFor({ businessType: 'FOOD', niche: 'RESTAURANT' })).toBe('restaurant')
    expect(seedProfileFor({ businessType: 'FOOD', niche: null })).toBe('cafe')
    expect(seedProfileFor({ businessType: 'OTHER', niche: null })).toBe('other')
    expect(resolveSeedProfile()).toBe('cafe')
  })
})

describe.each(PROFILES)('pack %s', (profile) => {
  const s = createSeed(NOW, { profile })

  it('is internally consistent', () => {
    const ing = new Set(s.ingredients.map((i) => i.id))
    const prd = new Set(s.products.map((p) => p.id))
    const sup = new Set(s.suppliers.map((x) => x.id))
    for (const r of s.recipes) {
      expect(prd.has(r.productId)).toBe(true)
      for (const it of r.items) expect(ing.has(it.ingredientId)).toBe(true)
    }
    for (const p of s.purchases) {
      expect(sup.has(p.supplierId)).toBe(true)
      for (const it of p.items) expect(ing.has(it.ingredientId)).toBe(true)
    }
    for (const m of s.movements) expect(ing.has(m.ingredientId)).toBe(true)
    for (const o of s.orders) for (const it of o.items) expect(prd.has(it.productId)).toBe(true)
    for (const b of s.production) expect(prd.has(b.productId)).toBe(true)
    for (const r of s.stockRules) if (r.ingredientId) expect(ing.has(r.ingredientId)).toBe(true)
    expect(s.seed).toEqual({ version: SEED_VERSION, profile })
    expect(s.orders.length).toBeGreaterThan(50)
  })
})

describe('profile-specific data', () => {
  it('fashion, beauty and workshop have no food supplies', () => {
    for (const profile of ['fashion', 'beauty', 'workshop'] as const) {
      const names = createSeed(NOW, { profile }).ingredients.map((i) => i.name).join(' | ')
      expect(names).not.toMatch(FOOD_WORDS)
    }
  })
  it('beauty sells salon services and workshop stocks parts', () => {
    expect(createSeed(NOW, { profile: 'beauty' }).products.map((p) => p.name)).toContain('Coloração')
    expect(createSeed(NOW, { profile: 'workshop' }).ingredients.map((i) => i.name)).toContain('Filtro de óleo')
  })
})

describe('seed refresh', () => {
  it('flags legacy and cross-profile data, respecting a dismissal', () => {
    const legacy = { ...createSeed(NOW), seed: undefined }
    expect(isSeedOutdated(legacy, 'cafe')).toBe(true)
    expect(isSeedOutdated(createSeed(NOW, { profile: 'cafe' }), 'fashion')).toBe(true)
    expect(isSeedOutdated(createSeed(NOW, { profile: 'fashion' }), 'fashion')).toBe(false)
    expect(isSeedOutdated({ ...legacy, seedNoticeDismissed: `${SEED_VERSION}:cafe` }, 'cafe')).toBe(false)
  })

  it('keeps what the person created and replaces example data', () => {
    const old = createSeed(NOW, { profile: 'cafe' })
    const later = new Date(NOW + 3600_000).toISOString()
    old.customers.unshift({ ...old.customers[0], id: 'cus_mine', name: 'Cliente meu', createdAt: later })
    old.categories.push({ id: 'cat_mine', name: 'Minha categoria', color: 1 })
    old.audit.unshift({ id: 'aud_mine', at: later, actorId: 'mbr_marina', action: 'Criou categoria', entity: { type: 'Categoria', id: 'cat_mine', label: 'Minha categoria' }, detail: null })
    old.settings.modulesOff = ['crm']

    const { state, kept } = refreshSeedKeepingUserData(old, createSeed(NOW + 7200_000, { profile: 'fashion' }), createSeed(NOW, { profile: 'cafe' }))
    expect(kept).toBe(2)
    expect(state.customers.some((c) => c.id === 'cus_mine')).toBe(true)
    expect(state.categories.some((c) => c.id === 'cat_mine')).toBe(true)
    expect(state.ingredients.map((i) => i.name).join(' ')).not.toMatch(FOOD_WORDS)
    expect(state.settings.modulesOff).toEqual(['crm'])
    expect(state.seed?.profile).toBe('fashion')

    // A second refresh still keeps them even though they now predate `seededAt`.
    const again = refreshSeedKeepingUserData(state, createSeed(NOW + 9000_000, { profile: 'fashion' }), createSeed(Date.parse(state.seededAt), { profile: 'fashion' }))
    expect(again.state.customers.some((c) => c.id === 'cus_mine')).toBe(true)
    expect(again.state.categories.some((c) => c.id === 'cat_mine')).toBe(true)
  })
})
