import { describe, expect, it } from 'vitest'
import { type BusinessProfile, CAPABILITY_RULES, impactOfDisablingModule, resolveExperience } from '@/domain/experience/capabilities'
import { ModuleKeySchema, type BusinessNiche, type BusinessType, type ModuleKey, type OperationMode } from '@/domain/onboarding/contracts'
import { recommendModules } from '@/domain/onboarding/domain'
import { NAV } from '@/screens/erp/shell/nav'
import { entitlementsFor } from './entitlements'
import { explainUnavailable } from './explain'
import { MODULE_REGISTRY, type ModuleId, dependentsOf, getModule, moduleForLegacyKey, ownerOfCapability, ownerOfNavEntry } from './registry'

function profile(businessType: BusinessType, niche: BusinessNiche | null, operationModes: OperationMode[], modulesOff: string[] = [], modules?: ModuleKey[]): BusinessProfile {
  return { businessType, niche, operationModes, modules: modules ?? recommendModules(businessType, operationModes, niche), modulesOff }
}

describe('registry — integridade', () => {
  it('IDs únicos e chaves de desligamento únicas', () => {
    const ids = MODULE_REGISTRY.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    const keys = MODULE_REGISTRY.flatMap((m) => (m.toggleKey ? [m.toggleKey] : []))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('cada ModuleKey do Onboarding v4 é desligado por exatamente um módulo interno (contrato intacto)', () => {
    for (const key of ModuleKeySchema.options) expect(moduleForLegacyKey(key), key).toBeDefined()
    const legacyToggles = MODULE_REGISTRY.filter((m) => m.toggleKey && (ModuleKeySchema.options as string[]).includes(m.toggleKey))
    expect(legacyToggles.length + 1).toBe(ModuleKeySchema.options.length) // catalog: base, sem interruptor
  })

  it('dependências existem e não formam ciclos', () => {
    const visit = (id: ModuleId, path: ModuleId[]): void => {
      expect(path, `ciclo: ${[...path, id].join(' → ')}`).not.toContain(id)
      for (const d of getModule(id).dependsOn) visit(d, [...path, id])
    }
    for (const m of MODULE_REGISTRY) visit(m.id, [])
  })

  it('toda capability tem exatamente um dono, e as chaves legadas do dono estão na regra', () => {
    const owned = MODULE_REGISTRY.flatMap((m) => m.capabilities)
    expect(new Set(owned).size).toBe(owned.length)
    for (const rule of CAPABILITY_RULES) {
      const owner = ownerOfCapability(rule.capability)
      expect(owner, rule.capability).toBeDefined()
      for (const key of owner?.legacyModules ?? []) expect(rule.modules, rule.capability).toContain(key)
    }
  })

  it('toda entrada do menu tem um dono, e o dono é o mesmo da capability que ela exige', () => {
    const entries = NAV.flatMap((g) => g.items)
    const declared = MODULE_REGISTRY.flatMap((m) => m.navEntryIds)
    expect(new Set(declared).size).toBe(declared.length)
    expect(new Set(declared)).toEqual(new Set(entries.map((e) => e.id)))
    for (const e of entries) {
      const owner = ownerOfNavEntry(e.id)
      if (e.requires) expect(owner?.id, e.id).toBe(ownerOfCapability(e.requires)?.id)
      // Entries without a capability belong to a base module or to a module with no capabilities (opt-in, e.g. Pessoas).
      else expect(owner?.kind === 'base' || owner?.capabilities.length === 0, e.id).toBe(true)
    }
  })
})

describe('resolver — compatibilidade', () => {
  const PROFILES: [string, BusinessProfile][] = [
    ['Restaurante', profile('FOOD', 'RESTAURANT', ['PHYSICAL', 'ON_SITE', 'ONLINE'])],
    ['Moda', profile('RETAIL', 'FASHION', ['PHYSICAL', 'ONLINE'])],
    ['Beleza', profile('SERVICES', 'BEAUTY', ['ON_SITE'])],
    ['OTHER', profile('OTHER', null, ['PHYSICAL'])],
  ]

  it.each(PROFILES)('%s: com entitlements de qualquer plano, as capabilities não mudam', (_, p) => {
    const before = [...resolveExperience(p).capabilities].sort()
    for (const plan of ['FREE', 'ESSENTIAL', 'PRO'] as const) expect([...resolveExperience({ ...p, entitlements: entitlementsFor(plan) }).capabilities].sort()).toEqual(before)
  })

  it.each(PROFILES)('%s: módulos legados desligados continuam explicados como antes', (_, p) => {
    const x = resolveExperience({ ...p, modulesOff: ['orders'] })
    if (p.modules.includes('orders')) expect(x.whyUnavailable('sales.orders')).toEqual({ kind: 'module-off', module: 'orders' })
    else expect(x.whyUnavailable('sales.orders')).toEqual({ kind: 'module-not-selected', module: 'orders' })
  })
})

describe('resolver — estado dos módulos', () => {
  it('Beleza: Agenda ativa; Moda: Agenda não se aplica', () => {
    expect(resolveExperience(profile('SERVICES', 'BEAUTY', ['ON_SITE'])).moduleStatus('scheduling').state).toBe('active')
    expect(resolveExperience(profile('RETAIL', 'FASHION', ['PHYSICAL'])).moduleStatus('scheduling').state).toBe('not-applicable')
  })

  it('Agenda pode ser desligada sozinha, sem afetar o Catálogo, e volta ao reativar', () => {
    const p = profile('SERVICES', 'BEAUTY', ['ON_SITE'], ['scheduling'])
    const x = resolveExperience(p)
    expect(x.has('services.appointments')).toBe(false)
    expect(x.whyUnavailable('services.appointments')).toEqual({ kind: 'module-disabled', moduleId: 'scheduling' })
    expect(x.has('catalog.products')).toBe(true)
    expect(resolveExperience({ ...p, modulesOff: [] }).has('services.appointments')).toBe(true)
  })

  it('módulo não escolhido no onboarding aponta a chave legada', () => {
    expect(resolveExperience(profile('RETAIL', 'FASHION', ['PHYSICAL'])).moduleStatus('production')).toEqual({ id: 'production', state: 'not-selected', legacy: 'restaurant' })
  })

  it('base sempre ativa; módulos em preparação nunca ativos', () => {
    const x = resolveExperience(profile('OTHER', null, ['PHYSICAL']))
    for (const id of ['overview', 'team', 'system'] as const) expect(x.isModuleActive(id)).toBe(true)
    // Opt-in module starts off; add-on needs its entitlement.
    expect(x.moduleStatus('people').state).toBe('off')
    expect(x.moduleStatus('ai-assistant').state).toBe('not-entitled')
  })

  it('opcional opt-in liga por modulesOn; adicional liga pelo direito, sem mudar capabilities', () => {
    const base = profile('FOOD', 'RESTAURANT', ['PHYSICAL'])
    const before = resolveExperience(base)
    const after = resolveExperience({ ...base, modulesOn: ['people'], entitlements: entitlementsFor('FREE', ['addon.ai']) })
    expect(after.isModuleActive('people')).toBe(true)
    expect(after.isModuleActive('ai-assistant')).toBe(true)
    expect([...after.capabilities].sort()).toEqual([...before.capabilities].sort())
    expect(resolveExperience({ ...base, modulesOn: ['people'], modulesOff: ['people'] }).isModuleActive('people')).toBe(false)
  })

  it('dependência inativa deixa o dependente em espera', () => {
    const p = profile('SERVICES', 'BEAUTY', ['ON_SITE'], [], ['orders'])
    const s = resolveExperience(p).moduleStatus('scheduling')
    expect(s.state).toBe('not-selected')
    expect(dependentsOf('catalog').map((m) => m.id)).toContain('scheduling')
  })

  it('prévia de impacto por módulo: Pedidos tira Cozinha (de outro módulo); nada é removido dos dados', () => {
    const p = profile('FOOD', 'RESTAURANT', ['PHYSICAL', 'ON_SITE'])
    const impact = impactOfDisablingModule(p, 'sales')
    expect(impact.capabilities).toEqual(expect.arrayContaining(['sales.orders', 'food.kitchen']))
    expect(impact.capabilities).not.toContain('food.production')
    expect(impactOfDisablingModule(p, 'catalog')).toEqual({ capabilities: [], modules: [] })
  })
})

describe('entitlements', () => {
  it('planos liberam só a base; adicionais desconhecidos são ignorados', () => {
    expect(entitlementsFor('PRO')).toEqual(['modules.base'])
    expect(entitlementsFor('FREE', ['addon.ai', 'addon.fake', 'modules.base'])).toEqual(['modules.base', 'addon.ai'])
  })

  it('explicação de "não contratado" leva ao Plano', () => {
    const copy = explainUnavailable({ kind: 'not-entitled', moduleId: 'ai-assistant' }, 'Assistente')
    expect(copy.href).toBe('/erp/settings/billing')
    expect(copy.short).toContain('Assistente SeuMei')
  })
})
