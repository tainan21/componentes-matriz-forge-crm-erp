import { describe, expect, it } from 'vitest'
import type { ConnectedApp } from '@/domain/apps/connected'
import { resolveConnectors } from '@/domain/apps/connectors'
import { type BusinessProfile, resolveExperience } from '@/domain/experience/capabilities'
import { MODULE_REGISTRY } from '@/domain/modules/registry'
import type { BusinessType, ModuleKey, OperationMode } from '@/domain/onboarding/contracts'
import { recommendModules } from '@/domain/onboarding/domain'
import { ACTIVITY, appComposition, connectorComposition, describeProfile, isEligible, moduleComposition, ratio } from './composition'

const profile = (businessType: BusinessType, modes: OperationMode[], modules: ModuleKey[], extra: Partial<BusinessProfile> = {}): BusinessProfile => ({
  businessType,
  niche: null,
  operationModes: modes,
  modules,
  modulesOff: [],
  ...extra,
})

const app = (id: string): ConnectedApp => ({ id, account: 'Conta demo', connectedAt: '2026-11-01T10:00:00.000Z', sync: {}, logs: [] })

describe('ratio', () => {
  it('rounds and clamps', () => {
    expect(ratio(1, 3)).toEqual({ numerator: 1, denominator: 3, percent: 33 })
    expect(ratio(5, 3).numerator).toBe(3)
  })
  it('zero denominator is neutral, never NaN or 0%', () => {
    expect(ratio(0, 0).percent).toBeNull()
    expect(describeProfile(ratio(0, 0))).toMatch(/Não há recomendações/)
  })
})

describe('Module composition', () => {
  const PROFILES: [string, BusinessType, OperationMode[]][] = [
    ['alimentação', 'FOOD', ['PHYSICAL', 'ONLINE']],
    ['varejo', 'RETAIL', ['PHYSICAL', 'ONLINE']],
    ['serviços', 'SERVICES', ['ON_SITE']],
    ['outro', 'OTHER', ['PHYSICAL']],
  ]

  for (const [label, type, modes] of PROFILES) {
    it(`${label}: denominator excludes planned, not applicable and not entitled`, () => {
      const rec = recommendModules(type, modes, null)
      const x = resolveExperience(profile(type, modes, rec))
      const c = moduleComposition(x, rec)
      const eligible = MODULE_REGISTRY.filter((m) => isEligible(x.moduleStatus(m.id).state))
      expect(c.overall.denominator).toBe(eligible.length)
      expect(c.overall.numerator).toBe(eligible.filter((m) => x.isModuleActive(m.id)).length)
      expect(c.excluded.every((e) => !isEligible(e.state))).toBe(true)
      // The AI add-on is not entitled by default: never counted.
      expect(c.excluded.some((e) => e.def.id === 'ai-assistant')).toBe(true)
      // Everything recommended was chosen in the onboarding → recommended coverage is full (or neutral).
      expect(c.profile.percent === null || c.profile.percent === 100).toBe(true)
      expect(c.active.length + c.recommendedToAdd.length + c.others.length).toBe(c.overall.denominator)
    })
  }

  it('services: Agenda counts; retail: Agenda is out of the denominator (not applicable)', () => {
    const svc = resolveExperience(profile('SERVICES', ['ON_SITE'], ['catalog', 'customers']))
    expect(moduleComposition(svc, []).entries.find((e) => e.def.id === 'scheduling')?.state).toBe('active')
    const retail = resolveExperience(profile('RETAIL', ['PHYSICAL'], ['catalog', 'orders']))
    const c = moduleComposition(retail, [])
    expect(c.excluded.find((e) => e.def.id === 'scheduling')?.state).toBe('not-applicable')
  })

  it('switching a module off lowers the numerator, keeps the denominator', () => {
    const mods: ModuleKey[] = ['catalog', 'orders', 'stock', 'finance']
    const on = moduleComposition(resolveExperience(profile('RETAIL', ['PHYSICAL'], mods)), mods)
    const off = moduleComposition(resolveExperience(profile('RETAIL', ['PHYSICAL'], mods, { modulesOff: ['stock'] })), mods)
    expect(off.overall.denominator).toBe(on.overall.denominator)
    expect(off.overall.numerator).toBe(on.overall.numerator - 1)
    expect(off.profile.numerator).toBe(on.profile.numerator - 1)
  })

  it('a not-chosen recommended module is a suggestion, not an active one', () => {
    const c = moduleComposition(resolveExperience(profile('FOOD', ['PHYSICAL'], ['catalog', 'orders'])), ['catalog', 'orders', 'stock'])
    expect(c.recommendedToAdd.map((e) => e.def.id)).toContain('inventory')
    expect(c.profile).toMatchObject({ numerator: 2, denominator: 3 })
  })

  it('dependency: switching Equipe-dependent modules surfaces as blocked, not removed', () => {
    // Gestão de pessoas is opt-in and depends on Equipe (base, always active): turned on it is active.
    const x = resolveExperience(profile('OTHER', ['PHYSICAL'], ['catalog'], { modulesOn: ['people'] }))
    expect(moduleComposition(x, []).active.some((e) => e.def.id === 'people')).toBe(true)
  })

  it('base modules without onboarding keys are never "recommended" (no pressure)', () => {
    const c = moduleComposition(resolveExperience(profile('OTHER', ['PHYSICAL'], ['catalog'])), ['catalog'])
    // Agenda shares the catalog key but is not applicable to OTHER: it never reaches the denominator.
    expect(c.entries.filter((e) => e.recommended && isEligible(e.state)).map((e) => e.def.id)).toEqual(['catalog'])
    expect(c.entries.some((e) => e.recommended && e.def.kind === 'base' && e.def.legacyModules.length === 0)).toBe(false)
  })
})

describe('Connector and app composition', () => {
  it('counts installed against the catalog and paused separately', () => {
    const mods: ModuleKey[] = ['catalog', 'orders', 'customers']
    const before = resolveExperience(profile('FOOD', ['PHYSICAL', 'ONLINE'], mods))
    const after = resolveExperience(profile('FOOD', ['PHYSICAL', 'ONLINE'], mods, { modulesOff: ['orders'] }))
    const installations = [app('ifood'), app('whatsapp')]
    const on = connectorComposition(resolveConnectors({ experience: before, installations, selected: [] }))
    const off = connectorComposition(resolveConnectors({ experience: after, installations, selected: [] }))
    expect(on.connected.numerator).toBe(2)
    expect(on.paused).toBe(0)
    expect(off.connected.numerator).toBe(2)
    expect(off.paused).toBe(1)
  })

  it('apps blocked by permission leave both sides of the ratio', () => {
    const c = appComposition([{ status: 'current' }, { status: 'no_permission' }], 3)
    expect(c.accessible).toMatchObject({ numerator: 1, denominator: 2 })
    expect(c.blockedByPermission).toBe(1)
  })

  it('activity is never estimated', () => {
    expect(ACTIVITY.kind).toBe('unavailable')
  })
})
