import { describe, expect, it } from 'vitest'
import { createMemoryRepository } from '@/domain/onboarding/repository'
import { type ServiceDeps, finish, getOrCreateSnapshot, saveStep, saveSteps } from '@/domain/onboarding/service'
import { draftFromSnapshot } from '@/screens/onboarding/draft'
import { autoBuildDraft, autoBuildSteps } from '@/screens/onboarding/auto-build'
import { findTheme } from '@matriz/themes'
import { businessArchetype, capabilitiesFor, highlightedCapabilities } from './archetype'

describe('arquétipo de negócio', () => {
  it('padaria: liga cozinha, produção e loja, com o porquê', () => {
    const a = businessArchetype({ businessType: 'FOOD', niche: 'BAKERY', operationModes: [] })
    expect(a.label).toBe('Padaria ou doceria')
    expect(a.modules).toEqual(expect.arrayContaining(['catalog', 'orders', 'restaurant', 'store']))
    expect(a.capabilities[0].capability).toBe('food.production')
    expect(a.capabilities.every((c) => c.why.length > 5)).toBe(true)
    for (const id of a.theme.ids) expect(findTheme('seumei', id), id).toBeTruthy()
  })

  it('serviço com hora marcada prioriza agenda e não liga delivery', () => {
    const a = businessArchetype({ businessType: 'SERVICES', niche: 'BEAUTY', operationModes: ['ON_SITE'] })
    const agenda = a.capabilities.find((c) => c.capability === 'services.appointments')!
    expect(agenda.on).toBe(true)
    expect(a.capabilities.find((c) => c.capability === 'fulfillment.delivery')!.on).toBe(false)
    expect(highlightedCapabilities(a).top).toHaveLength(8)
  })

  it('desligar um módulo explica o que falta', () => {
    const caps = capabilitiesFor({ businessType: 'FOOD', niche: 'RESTAURANT', operationModes: ['PHYSICAL'] }, ['catalog', 'orders'])
    const kitchen = caps.find((c) => c.capability === 'food.kitchen')!
    expect(kitchen.on).toBe(false)
    expect(kitchen.why).toContain('Ligue')
  })

  it('"Monte pra mim" salva tudo de uma vez e cai na revisão, pronto para ativar', () => {
    const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => '2026-10-05T12:00:00.000Z', newId: () => 'v1' }
    const ctx = { tenantId: 't', companyId: 'c' }
    const s0 = getOrCreateSnapshot(deps, ctx)
    const base = { ...draftFromSnapshot(s0), name: 'Padaria Sol', slug: 'padaria-sol', businessType: 'FOOD' as const, niche: 'BAKERY' as const }
    const a = businessArchetype({ businessType: 'FOOD', niche: 'BAKERY', operationModes: [] })
    const built = autoBuildDraft(base, a, { city: 'Tatuí' })
    const res = saveSteps(deps, ctx, { steps: autoBuildSteps(built, s0.onboarding.mode), expectedVersion: s0.onboarding.version, idempotencyKey: 'auto-0001' })
    if (!res.ok) throw new Error(res.message)
    expect(res.snapshot.onboarding.currentStep).toBe('REVIEW')
    // Legacy themes are frozen: "Monte pra mim" lands on the original SeuMei design system.
    expect(res.snapshot.setup.appearance.theme).toBe('balcao')
    expect(res.snapshot.store.draftHeadline).toBe(a.store.headline)
    const review = saveStep(deps, ctx, { step: 'REVIEW', payload: { confirmed: true }, expectedVersion: res.snapshot.onboarding.version, idempotencyKey: 'auto-0002' })
    if (!review.ok) throw new Error(`${review.code}: ${review.message}`)
    const done = finish(deps, ctx, review.snapshot.onboarding.version, 'auto-0004')
    if (!done.ok) throw new Error(`${done.code}: ${done.message}`)
    expect(done.snapshot.onboarding.currentStep).toBe('COMPLETED')
  })

  it('sem prioridades nem rotina, a sugestão é idêntica à v4 (compatível)', () => {
    const base = { businessType: 'FOOD' as const, niche: 'BAKERY' as const, operationModes: ['PHYSICAL' as const] }
    const v4 = businessArchetype(base)
    const v5 = businessArchetype({ ...base, priorities: [], routine: null })
    expect(v5.modules).toEqual(v4.modules)
    expect(v5.capabilities.map((c) => c.capability)).toEqual(v4.capabilities.map((c) => c.capability))
    expect(v5.layout).toBe(v4.layout)
  })

  it('prioridade sobe as capacidades certas e liga o módulo que falta', () => {
    const a = businessArchetype({ businessType: 'SERVICES', niche: 'BEAUTY', operationModes: ['PHYSICAL'], priorities: ['STOCK'] })
    expect(a.modules).toContain('stock')
    expect(a.capabilities[0].capability).toBe('stock.inventory')
    expect(a.capabilities[0].why).toContain('estoque')
    expect(a.featuredModules[0]).toBe('stock')
  })

  it('a ordem das prioridades define a ordem do destaque', () => {
    const a = businessArchetype({ businessType: 'RETAIL', niche: null, operationModes: ['PHYSICAL'], priorities: ['MONEY', 'CUSTOMERS'] })
    const top = a.capabilities.slice(0, 3).map((c) => c.capability)
    expect(top).toEqual(['finance.cash-register', 'finance.entries', 'crm.relationships'])
  })

  it('"Agenda" é capacidade, não canal: liga agenda sem mudar onde atende', () => {
    const a = businessArchetype({ businessType: 'OTHER', niche: null, operationModes: ['PHYSICAL'], priorities: ['SCHEDULE'] })
    expect(a.capabilities.find((c) => c.capability === 'services.appointments')!.on).toBe(true)
    const off = businessArchetype({ businessType: 'OTHER', niche: null, operationModes: ['PHYSICAL'] })
    expect(off.capabilities.find((c) => c.capability === 'services.appointments')!.on).toBe(false)
  })

  it('rotina muda densidade e sugere o modo, sem virar resposta de negócio', () => {
    const busy = businessArchetype({ businessType: 'FOOD', niche: 'CAFE', operationModes: ['PHYSICAL'], routine: 'HIGH_VOLUME' })
    expect(busy.layout).toBe('compact')
    expect(busy.suggestedMode).toBe('ADVANCED')
    expect(busy.capabilities[0].capability).toBe('sales.pos')
    const solo = businessArchetype({ businessType: 'RETAIL', niche: 'CONSTRUCTION', operationModes: ['PHYSICAL'], routine: 'SOLO' })
    expect(solo.layout).toBe('standard')
    expect(solo.suggestedMode).toBe('SIMPLE')
    const order = businessArchetype({ businessType: 'SERVICES', niche: 'PROFESSIONAL', operationModes: ['ON_SITE'], routine: 'MADE_TO_ORDER' })
    expect(order.modules).toContain('orders')
  })

  it('a entrada salva negócio + atendimento e cai na primeira cena aberta (identidade)', () => {
    const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => 'now', newId: () => 'v1' }
    const ctx = { tenantId: 't', companyId: 'c' }
    const res = saveSteps(deps, ctx, {
      steps: [
        { step: 'BUSINESS', payload: { businessType: 'SERVICES', niche: 'BEAUTY', priorities: ['SCHEDULE', 'CUSTOMERS'], routine: 'SOLO' } },
        { step: 'OPERATION', payload: { operationModes: ['PHYSICAL'] } },
      ],
      expectedVersion: 0,
      idempotencyKey: 'intake-0001',
      land: 'NEXT',
    })
    if (!res.ok) throw new Error(res.message)
    expect(res.snapshot.onboarding.currentStep).toBe('IDENTITY')
    expect(res.snapshot.setup.priorities).toEqual(['SCHEDULE', 'CUSTOMERS'])
    expect(res.snapshot.setup.routine).toBe('SOLO')
    // Mudar a resposta depois não perde o resto: omitir prioridades mantém as salvas.
    const edit = saveStep(deps, ctx, { step: 'BUSINESS', payload: { businessType: 'SERVICES', niche: 'BEAUTY' }, expectedVersion: res.snapshot.onboarding.version, idempotencyKey: 'intake-0002' })
    if (!edit.ok) throw new Error(edit.message)
    expect(edit.snapshot.setup.priorities).toEqual(['SCHEDULE', 'CUSTOMERS'])
    // Prioridades são livres ("escolha quantas quiser"): várias de uma vez continuam válidas.
    const many = saveStep(deps, ctx, { step: 'BUSINESS', payload: { businessType: 'SERVICES', priorities: ['SALES', 'MONEY', 'STOCK'] }, expectedVersion: edit.snapshot.onboarding.version, idempotencyKey: 'intake-0003' })
    expect(many.ok).toBe(true)
  })

  it('o rascunho lê snapshots antigos sem prioridades nem rotina', () => {
    const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => 'now', newId: () => 'v1' }
    const s0 = getOrCreateSnapshot(deps, { tenantId: 't', companyId: 'old' })
    const legacy = structuredClone(s0)
    delete legacy.setup.priorities
    delete legacy.setup.routine
    const d = draftFromSnapshot(legacy)
    expect(d.priorities).toEqual([])
    expect(d.routine).toBeNull()
  })

  it('um passo inválido não salva nada (tudo ou nada)', () => {
    const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => 'now', newId: () => 'v1' }
    const ctx = { tenantId: 't', companyId: 'c' }
    const s0 = getOrCreateSnapshot(deps, ctx)
    const res = saveSteps(deps, ctx, { steps: [{ step: 'IDENTITY', payload: { name: 'Ok Nome' } }, { step: 'LOCALIZATION', payload: { city: '' } }], expectedVersion: 0, idempotencyKey: 'auto-0003' })
    expect(res.ok).toBe(false)
    expect(getOrCreateSnapshot(deps, ctx).company.name).toBe(s0.company.name)
  })
})
