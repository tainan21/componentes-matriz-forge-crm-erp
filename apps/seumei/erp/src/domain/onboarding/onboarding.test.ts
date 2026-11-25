import { describe, expect, it } from 'vitest'
import { normalizeImages } from '@/domain/catalog/products'
import { ERP_FIRST_RUN } from '@/domain/tutorial/erp-manifest'
import { resolveTutorial } from '@matriz/blocks'
import type { ActionResult, ModuleKey, OnboardingSnapshot } from './contracts'
import {
  confirmPayment,
  createInitialSnapshot,
  deriveOperationType,
  fromLegacySeuMeiExtension,
  recommendModules,
  recommendPreset,
  slugify,
  upgradeSnapshot,
  visibleSteps,
} from './domain'
import { createMemoryRepository } from './repository'
import {
  type ServiceDeps,
  changeMode,
  createProduct,
  finish,
  getOrCreateSnapshot,
  publish,
  saveStep,
  updatePreferences,
} from './service'

function setup() {
  let n = 0
  const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => '2026-10-05T12:00:00.000Z', newId: () => `v${++n}` }
  const a = { tenantId: 'tnt_a', companyId: 'cmp_a' }
  const b = { tenantId: 'tnt_b', companyId: 'cmp_b' }
  return { deps, a, b }
}

function ok(res: ActionResult): OnboardingSnapshot {
  if (!res.ok) throw new Error(`expected ok, got ${res.code}: ${res.message}`)
  return res.snapshot
}

let k = 0
const key = () => `key-${String(++k).padStart(8, '0')}`

type Ctx = { tenantId: string; companyId: string }

function stepper(deps: ServiceDeps, ctx: Ctx) {
  let s = getOrCreateSnapshot(deps, ctx)
  const step = (name: string, payload: unknown) => {
    s = ok(saveStep(deps, ctx, { step: name, payload, expectedVersion: s.onboarding.version, idempotencyKey: key() }))
    return s
  }
  return { step, get: () => s, set: (next: OnboardingSnapshot) => (s = next) }
}

function runSimple(deps: ServiceDeps, ctx: Ctx, planId = 'FREE') {
  const st = stepper(deps, ctx)
  st.set(ok(changeMode(deps, ctx, 'SIMPLE', st.get().onboarding.version)))
  st.step('IDENTITY', { name: 'Zara Lynx Burgers' })
  st.step('BUSINESS', { businessType: 'FOOD', niche: 'BURGER' })
  st.step('OPERATION', { operationModes: ['PHYSICAL', 'ONLINE'] })
  st.step('LOCALIZATION', { city: 'Tatuí', country: 'BR' })
  st.step('MODULES', { modules: st.get().setup.recommendedModules })
  st.step('APPS', { apps: [] })
  st.step('PLAN', { planId })
  return st.step('REVIEW', { confirmed: true })
}

function runAdvanced(deps: ServiceDeps, ctx: Ctx, storeSlug = 'zara-burgers') {
  const st = stepper(deps, ctx)
  st.step('IDENTITY', { name: 'Zara Lynx Burgers', registrationDocument: '' })
  st.step('BUSINESS', { businessType: 'FOOD' })
  st.step('OPERATION', { operationModes: ['ONLINE', 'PHYSICAL'] })
  st.step('LOCALIZATION', { city: 'Tatuí', country: 'BR', currency: 'BRL', language: 'pt-BR' })
  st.step('MODULES', { modules: ['catalog', 'orders', 'customers', 'finance', 'store'] })
  st.step('APPS', { apps: ['crm'] })
  st.step('APPEARANCE', { themeSystem: 'seumei', theme: 'madrugada', layout: 'compact' })
  st.step('STORE', { displayName: 'Zara Burgers', storeSlug })
  st.step('STORE_LOOK', { preset: 'NOIR', headline: 'Hambúrguer feito na hora.', description: 'Hambúrguer artesanal em Tatuí.' })
  st.step('PLAN', { planId: 'FREE' })
  return st.step('REVIEW', { confirmed: true })
}

describe('domain rules', () => {
  it('normalizes slugs from names', () => {
    expect(slugify('Zara Lynx Açaí & Burgers!')).toBe('zara-lynx-acai-burgers')
  })

  it('combines operation modes and derives the legacy operationType', () => {
    expect(deriveOperationType(['PHYSICAL', 'ONLINE'])).toBe('HYBRID')
    expect(deriveOperationType(['ONLINE'])).toBe('ONLINE_STORE')
    expect(deriveOperationType(['PHYSICAL'])).toBe('PHYSICAL_STORE')
    expect(deriveOperationType(['ON_SITE'])).toBe('SERVICE')
  })

  it('recommends modules by business profile', () => {
    expect(recommendModules('FOOD', ['PHYSICAL', 'ONLINE'])).toEqual(['catalog', 'orders', 'stock', 'restaurant', 'customers', 'finance', 'store'])
    expect(recommendModules('SERVICES', ['ON_SITE'])).toEqual(['orders', 'customers', 'finance'])
    expect(recommendModules('RETAIL', ['ONLINE'])).toEqual(['catalog', 'orders', 'stock', 'customers', 'finance', 'store'])
    expect(recommendModules('FOOD', 'HYBRID')).toContain('store')
    expect(recommendPreset('RETAIL', 'CONSTRUCTION')).toBe('INDUSTRIAL')
  })

  it('Avançado is the default; Simples skips the store scenes', () => {
    expect(createInitialSnapshot({ tenantId: 't', companyId: 'c' }, 'now').onboarding.mode).toBe('ADVANCED')
    expect(visibleSteps('SIMPLE', true)).toEqual(['IDENTITY', 'BUSINESS', 'OPERATION', 'LOCALIZATION', 'MODULES', 'INTEGRATIONS', 'APPS', 'PLAN', 'REVIEW'])
    expect(visibleSteps('ADVANCED', true)).toContain('STORE_LOOK')
    expect(visibleSteps('ADVANCED', false)).not.toContain('STORE')
  })

  it('adapts the legacy shared contract and reports dropped fields', () => {
    expect(fromLegacySeuMeiExtension({ establishmentType: 'bar', operationMode: 'both', serviceRadiusKm: 5 })).toEqual({
      businessType: 'FOOD',
      operationType: 'HYBRID',
      operationModes: ['PHYSICAL', 'ONLINE'],
      dropped: ['serviceRadiusKm'],
    })
  })

  it('upgrades persisted v2 snapshots without losing answers', () => {
    const v3 = createInitialSnapshot({ tenantId: 't', companyId: 'c' }, 'now')
    const v2 = structuredClone(v3) as unknown as {
      onboarding: { contractVersion: number; completedSteps: string[] }
      setup: { operationType: string; operationModes?: unknown; recommendedModules?: unknown }
      activation?: unknown
      experience?: unknown
      company: { brand?: unknown }
    }
    v2.onboarding.contractVersion = 2
    v2.setup.operationType = 'HYBRID'
    v2.onboarding.completedSteps = ['IDENTITY', 'STORE']
    delete v2.setup.operationModes
    delete v2.setup.recommendedModules
    delete v2.activation
    delete v2.experience
    delete v2.company.brand
    const up = upgradeSnapshot(v2 as unknown as OnboardingSnapshot)
    expect(up.onboarding.contractVersion).toBe(4)
    expect(up.setup.operationModes).toEqual(['PHYSICAL', 'ONLINE'])
    expect(up.onboarding.completedSteps).toContain('STORE_LOOK')
    expect(up.activation.effectivePlanId).toBe('FREE')
    expect(up.company.brand.logo).toBeNull()
  })

  it('resolves the tutorial from the selected modules only', () => {
    const ids = resolveTutorial(ERP_FIRST_RUN, { modules: ['customers', 'finance'], businessType: 'SERVICES', homeRetired: true }).map((s) => s.id)
    expect(ids).toEqual(['welcome', 'dashboard', 'customers', 'manage', 'grow', 'search', 'notifications', 'account'])
  })

  it('adapts the tour to the hybrid assembly (apps, business type, cap)', () => {
    const base = { modules: ['customers', 'finance'] as ModuleKey[], businessType: 'SERVICES' as const, homeRetired: false }
    const plain = resolveTutorial(ERP_FIRST_RUN, base)
    const withCrm = resolveTutorial(ERP_FIRST_RUN, { ...base, apps: ['erp', 'crm'], companyName: 'Studio Aurora' })
    expect(plain.some((s) => s.id === 'apps')).toBe(false)
    expect(withCrm.some((s) => s.id === 'apps')).toBe(true)
    expect(withCrm[0].title).toContain('Studio Aurora')
    expect(withCrm[0].body).toContain('SeuMei CRM')
    expect(withCrm.find((s) => s.id === 'customers')?.body).toContain('CRM')
    expect(plain.find((s) => s.id === 'customers')?.body).not.toContain('CRM')
    const big = resolveTutorial(ERP_FIRST_RUN, { modules: ['catalog', 'orders', 'stock', 'customers', 'finance', 'store', 'kitchen'] as ModuleKey[], businessType: 'FOOD', homeRetired: false, apps: ['erp', 'crm', 'matrizlib'] })
    expect(big.length).toBeLessThanOrEqual(ERP_FIRST_RUN.maxSteps!)
    expect(big.map((s) => s.id)).toEqual(expect.arrayContaining(['welcome', 'home', 'apps']))
    expect(big.map((s) => s.id).join()).not.toEqual(withCrm.map((s) => s.id).join())
  })
})

describe('onboarding service', () => {
  it('Simples completes the company and leaves a minimal, unpublished store draft', () => {
    const { deps, a } = setup()
    const s = runSimple(deps, a)
    expect(s.setup.operationType).toBe('HYBRID')
    expect(s.store.setupLevel).toBe('MINIMAL')
    expect(s.store.storeSlug).toBe('zara-lynx-burgers')
    expect(s.store.draftPreset).toBe('COSMIC_DINER')
    const done = ok(finish(deps, a, s.onboarding.version, key()))
    expect(done.company.status).toBe('ACTIVE')
    expect(done.activation.status).toBe('ACTIVE')
    expect(done.store.isPublished).toBe(false)
    const pub = publish(deps, a, done.onboarding.version, key())
    expect(!pub.ok && pub.code).toBe('INCOMPLETE')
  })

  it('Avançado persists store separately from company and the system theme', () => {
    const { deps, a } = setup()
    const s = runAdvanced(deps, a)
    expect(s.store.displayName).toBe('Zara Burgers')
    expect(s.company.name).toBe('Zara Lynx Burgers')
    expect(s.store.draftPreset).toBe('NOIR')
    // Legacy hidden theme "madrugada" normalizes to Balcão; a new company follows the device (O6), which already covers dark.
    expect(s.setup.appearance).toEqual({ themeSystem: 'seumei', theme: 'balcao', layout: 'compact', colorMode: 'system' })
    expect(s.setup.modulesSource).toBe('EXPLICIT')
    const done = ok(finish(deps, a, s.onboarding.version, key()))
    const p = ok(publish(deps, a, done.onboarding.version, key()))
    expect(p.store.isPublished).toBe(true)
    expect(p.store.publishedVersionId).toBe('v1')
  })

  it('never activates a paid plan without a verified payment', () => {
    const { deps, a } = setup()
    const s = runSimple(deps, a, 'ESSENTIAL')
    const done = ok(finish(deps, a, s.onboarding.version, key()))
    expect(done.activation.status).toBe('PENDING_PAYMENT')
    expect(done.activation.effectivePlanId).toBe('FREE')
    expect(() => confirmPayment(done, { planId: 'ESSENTIAL', reference: 'x', verified: false }, 'now')).toThrow()
    expect(() => confirmPayment(done, { planId: 'PRO', reference: 'x', verified: true }, 'now')).toThrow()
    const paid = confirmPayment(done, { planId: 'ESSENTIAL', reference: 'cs_1', verified: true }, 'now')
    expect(paid.activation.status).toBe('ACTIVE')
    expect(paid.activation.effectivePlanId).toBe('ESSENTIAL')
  })

  it('persists preferences without touching onboarding answers', () => {
    const { deps, a } = setup()
    const st = stepper(deps, a)
    st.step('IDENTITY', { name: 'Mesma Empresa' })
    const s = ok(updatePreferences(deps, a, { theme: 'feira', layout: 'compact', language: 'es' }))
    expect(s.setup.appearance.theme).toBe('feira')
    expect(s.setup.localization.language).toBe('es')
    expect(s.onboarding.completedSteps).toEqual(['IDENTITY'])
    expect(s.onboarding.currentStep).toBe('BUSINESS')
    expect(updatePreferences(deps, a, { theme: 'inexistente' }).ok).toBe(false)
  })

  it('keeps the user module choice when the profile changes', () => {
    const { deps, a } = setup()
    const st = stepper(deps, a)
    st.step('IDENTITY', { name: 'Oficina' })
    st.step('BUSINESS', { businessType: 'SERVICES' })
    st.step('OPERATION', { operationModes: ['ON_SITE'] })
    st.step('LOCALIZATION', { city: 'Sorocaba', country: 'BR' })
    st.step('MODULES', { modules: ['customers'] })
    const s = st.step('BUSINESS', { businessType: 'RETAIL' })
    expect(s.setup.modules).toEqual(['customers'])
    expect(s.setup.recommendedModules).toContain('catalog')
  })

  it('rejects niches that do not belong to the business type', () => {
    const { deps, a } = setup()
    const st = stepper(deps, a)
    st.step('IDENTITY', { name: 'Teste' })
    const res = saveStep(deps, a, { step: 'BUSINESS', payload: { businessType: 'FOOD', niche: 'CONSTRUCTION' }, expectedVersion: st.get().onboarding.version, idempotencyKey: key() })
    expect(!res.ok && res.code).toBe('VALIDATION')
  })

  it('accepts legacy single operationType payloads', () => {
    const { deps, a } = setup()
    const st = stepper(deps, a)
    st.step('IDENTITY', { name: 'Legado' })
    st.step('BUSINESS', { businessType: 'RETAIL' })
    const s = st.step('OPERATION', { operationType: 'HYBRID' })
    expect(s.setup.operationModes).toEqual(['PHYSICAL', 'ONLINE'])
  })

  it('stores the company logo on the company brand, not the store', () => {
    const { deps, a } = setup()
    const st = stepper(deps, a)
    const s = st.step('IDENTITY', { name: 'Com Logo', logo: { url: '/store/minimal.png', alt: 'Logo' } })
    expect(s.company.brand.logo?.url).toBe('/store/minimal.png')
    expect(s.store.draftHeroImageUrl).toBeNull()
    const bad = saveStep(deps, a, { step: 'IDENTITY', payload: { name: 'X Y', logo: { url: 'javascript:alert(1)' } }, expectedVersion: s.onboarding.version, idempotencyKey: key() })
    expect(bad.ok).toBe(false)
  })

  it('rejects stale versions with a conflict', () => {
    const { deps, a } = setup()
    const s = getOrCreateSnapshot(deps, a)
    ok(saveStep(deps, a, { step: 'IDENTITY', payload: { name: 'Uma' }, expectedVersion: 0, idempotencyKey: key() }))
    const res = saveStep(deps, a, { step: 'IDENTITY', payload: { name: 'Outra' }, expectedVersion: s.onboarding.version, idempotencyKey: key() })
    expect(!res.ok && res.code).toBe('CONFLICT')
  })

  it('replays idempotent requests without double-applying', () => {
    const { deps, a } = setup()
    getOrCreateSnapshot(deps, a)
    const input = { step: 'IDENTITY', payload: { name: 'Ateliê' }, expectedVersion: 0, idempotencyKey: 'same-key-123' }
    const first = ok(saveStep(deps, a, input))
    const second = saveStep(deps, a, input)
    expect(second.ok && second.replayed).toBe(true)
    expect(ok(second).onboarding.version).toBe(first.onboarding.version)
  })

  it('scopes data per company and blocks taken store slugs', () => {
    const { deps, a, b } = setup()
    runAdvanced(deps, a, 'zara-burgers')
    const st = stepper(deps, b)
    expect(st.get().company.name).toBe('')
    st.step('IDENTITY', { name: 'Outra Loja' })
    st.step('BUSINESS', { businessType: 'RETAIL' })
    st.step('OPERATION', { operationModes: ['ONLINE'] })
    const res = saveStep(deps, b, {
      step: 'STORE',
      payload: { storeSlug: 'zara-burgers' },
      expectedVersion: st.get().onboarding.version,
      idempotencyKey: key(),
    })
    expect(!res.ok && res.code).toBe('SLUG_TAKEN')
  })

  it('refuses to finish when required scenes are missing', () => {
    const { deps, a } = setup()
    const s = getOrCreateSnapshot(deps, a)
    const res = finish(deps, a, s.onboarding.version, key())
    expect(!res.ok && res.code).toBe('INCOMPLETE')
  })

  it('creates products with ordered, multiple images scoped to the company', () => {
    const { deps, a, b } = setup()
    ok(finish(deps, a, runAdvanced(deps, a).onboarding.version, key()))
    const res = createProduct(deps, a, {
      name: 'X-Bacon',
      priceCents: 2990,
      images: [
        { url: '/store/noir.png', alt: 'Lado', position: 5 },
        { url: '/store/minimal.png', alt: 'Frente', position: 1 },
      ],
    })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.product.images.map((i) => [i.alt, i.position])).toEqual([['Frente', 0], ['Lado', 1]])
    expect(deps.repo.listProducts(b.companyId)).toEqual([])
    expect(normalizeImages([]).length).toBe(0)
    const tooMany = createProduct(deps, a, { name: 'Muitas', priceCents: 1, images: Array.from({ length: 9 }, (_, i) => ({ url: '/a.png', alt: '', position: i })) })
    expect(tooMany.ok).toBe(false)
  })
})
