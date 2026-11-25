import { DEFAULT_ENTITLEMENTS, type EntitlementId } from '@/domain/modules/entitlements'
import { MODULE_REGISTRY, type ModuleId, getModule, ownerOfCapability } from '@/domain/modules/registry'
import type { BusinessNiche, BusinessType, ModuleKey, OnboardingSnapshot, OperationMode, Priority } from '@/domain/onboarding/contracts'

/**
 * Business Experience Layer.
 *
 * One pure resolver turns the onboarding profile (type, niche, operation modes, chosen modules)
 * plus company toggles (`modulesOff`) into the effective experience. Menu, route guards,
 * dashboard, tour, Início, command palette and quick actions all read from here, so a
 * screen can never be visible in one surface and hidden in another.
 *
 * Concepts kept apart:
 *  - Module (ModuleKey): a broad area the company chose. Unchanged v4 contract.
 *  - Internal module (ModuleId): declared in domain/modules/registry, mapped to ModuleKey;
 *    adds ownership, dependencies and entitlements. State is resolved here too.
 *  - Capability: a specific function derived from modules + profile. Not persisted.
 *  - Permission: what a member may do (see domain/erp/permissions). Not resolved here.
 *  - Application: other products (CRM independente). Not resolved here.
 */

export type Capability =
  | 'catalog.products'
  | 'sales.orders'
  | 'sales.pos'
  | 'sales.returns'
  | 'finance.cash-register'
  | 'fulfillment.pickup'
  | 'food.recipes'
  | 'food.kitchen'
  | 'food.production'
  | 'stock.inventory'
  | 'stock.ingredients'
  | 'stock.purchasing'
  | 'crm.relationships'
  | 'finance.entries'
  | 'storefront.online'
  | 'services.appointments'
  | 'fulfillment.delivery'
  | 'dining.tables'
  | 'dining.reservations'
  | 'stock.locations'

export interface BusinessProfile {
  businessType: BusinessType | null
  niche: BusinessNiche | null
  operationModes: OperationMode[]
  /** Modules chosen in onboarding (contract). */
  modules: ModuleKey[]
  /** Modules switched off later in Configurações. Data is preserved. */
  modulesOff: string[]
  /** Opt-in modules switched on in Configurações (registry `optIn`). */
  modulesOn?: string[]
  /** V2 intake (optional). "Agenda" turns appointments on for any business type. */
  priorities?: Priority[]
  /** Plan + add-ons in effect. Omitted = what every plan includes (no add-ons). */
  entitlements?: readonly EntitlementId[]
}

export type UnavailableReason =
  | { kind: 'module-off'; module: ModuleKey }
  | { kind: 'module-not-selected'; module: ModuleKey }
  | { kind: 'profile'; capability: Capability }
  /** Internal module (no legacy key of its own) switched off in Configurações. */
  | { kind: 'module-disabled'; moduleId: ModuleId }
  | { kind: 'not-entitled'; moduleId: ModuleId }
  | { kind: 'dependency'; moduleId: ModuleId; dependsOn: ModuleId }

export type ModuleState = 'active' | 'off' | 'not-selected' | 'not-applicable' | 'dependency' | 'not-entitled' | 'planned'

export interface ModuleStatus {
  id: ModuleId
  state: ModuleState
  /** Legacy key behind `off` / `not-selected`, when there is one. */
  legacy?: ModuleKey
  /** Dependency that is not active, for `dependency`. */
  blockedBy?: ModuleId
}

export interface CapabilityRule {
  capability: Capability
  label: string
  /** Every module listed must be enabled. */
  modules: ModuleKey[]
  /** Extra profile condition (operation modes, segment). Defaults to always true. */
  when?: (p: BusinessProfile) => boolean
  /** Why the profile condition can fail, in plain Portuguese. */
  profileHint?: string
}

const serves = (p: BusinessProfile, ...modes: OperationMode[]) => modes.some((m) => p.operationModes.includes(m))

export const CAPABILITY_RULES: CapabilityRule[] = [
  { capability: 'catalog.products', label: 'Catálogo de produtos', modules: ['catalog'] },
  { capability: 'sales.orders', label: 'Pedidos', modules: ['orders'] },
  { capability: 'sales.pos', label: 'Balcão (PDV)', modules: ['orders', 'catalog'] },
  {
    capability: 'sales.returns',
    label: 'Trocas e devoluções',
    modules: ['orders'],
    when: (p) => p.businessType !== 'SERVICES',
    profileHint: 'Serviços não têm devolução de mercadoria.',
  },
  { capability: 'finance.cash-register', label: 'Turno de caixa', modules: ['orders'] },
  {
    capability: 'fulfillment.pickup',
    label: 'Retirada',
    modules: ['orders'],
    when: (p) => p.businessType !== 'SERVICES' && serves(p, 'PHYSICAL', 'ONLINE'),
    profileHint: 'Retirada vale para quem vende no balcão ou online.',
  },
  { capability: 'food.recipes', label: 'Fichas técnicas', modules: ['restaurant', 'catalog'] },
  { capability: 'food.kitchen', label: 'Cozinha (KDS)', modules: ['restaurant', 'orders'] },
  { capability: 'food.production', label: 'Produção', modules: ['restaurant'] },
  { capability: 'stock.inventory', label: 'Estoque', modules: ['stock'] },
  { capability: 'stock.ingredients', label: 'Ingredientes e insumos', modules: ['stock', 'restaurant'] },
  { capability: 'stock.purchasing', label: 'Compras e fornecedores', modules: ['stock'] },
  { capability: 'crm.relationships', label: 'Relacionamento', modules: ['customers'] },
  { capability: 'finance.entries', label: 'Lançamentos financeiros', modules: ['finance'] },
  { capability: 'storefront.online', label: 'Loja online', modules: ['store'] },
  {
    capability: 'services.appointments',
    label: 'Agenda e serviços',
    modules: ['catalog'],
    when: (p) => p.businessType === 'SERVICES' || (p.priorities?.includes('SCHEDULE') ?? false),
    profileHint: 'A agenda vale para serviços ou para quem pede "Agenda" no início.',
  },
  {
    capability: 'fulfillment.delivery',
    label: 'Delivery',
    modules: ['orders'],
    when: (p) => p.businessType !== 'SERVICES' && serves(p, 'ONLINE'),
    profileHint: 'Delivery vale para quem recebe pedidos à distância (canal online).',
  },
  {
    capability: 'dining.tables',
    label: 'Salão e mesas',
    modules: ['restaurant', 'orders'],
    when: (p) => serves(p, 'PHYSICAL'),
    profileHint: 'Mesas só fazem sentido com atendimento presencial.',
  },
  {
    capability: 'dining.reservations',
    label: 'Reservas e fila de espera',
    modules: ['restaurant'],
    when: (p) => serves(p, 'PHYSICAL'),
    profileHint: 'Reservas só fazem sentido com atendimento presencial.',
  },
  { capability: 'stock.locations', label: 'Locais e transferências', modules: ['stock'] },
]

const RULE_BY_CAPABILITY = new Map(CAPABILITY_RULES.map((r) => [r.capability, r]))

export interface ResolvedExperience {
  profile: BusinessProfile
  /** Chosen in onboarding and not switched off. */
  modules: ReadonlySet<ModuleKey>
  capabilities: ReadonlySet<Capability>
  hasModule: (m: ModuleKey) => boolean
  has: (c: Capability) => boolean
  /** Null when available; otherwise the first blocking reason, for honest "indisponível" screens. */
  whyUnavailable: (c: Capability) => UnavailableReason | null
  /** State of an internal module (registry), with the reason when it is not active. */
  moduleStatus: (id: ModuleId) => ModuleStatus
  isModuleActive: (id: ModuleId) => boolean
  /** Vocabulary that changes with the business. */
  vocabulary: { catalog: string; item: string; sale: string }
}

export function resolveExperience(profile: BusinessProfile): ResolvedExperience {
  const off = new Set(profile.modulesOff)
  const on = new Set(profile.modulesOn ?? [])
  const modules = new Set(profile.modules.filter((m) => !off.has(m)))
  const entitled = new Set(profile.entitlements ?? DEFAULT_ENTITLEMENTS)

  /** v4 behaviour, unchanged: legacy modules chosen + not switched off + profile condition. */
  const legacyReason = (c: Capability): UnavailableReason | null => {
    const rule = RULE_BY_CAPABILITY.get(c)
    if (!rule) return { kind: 'profile', capability: c }
    for (const m of rule.modules) {
      if (!profile.modules.includes(m)) return { kind: 'module-not-selected', module: m }
      if (off.has(m)) return { kind: 'module-off', module: m }
    }
    if (rule.when && !rule.when(profile)) return { kind: 'profile', capability: c }
    return null
  }

  const statusCache = new Map<ModuleId, ModuleStatus>()
  const moduleStatus = (id: ModuleId): ModuleStatus => {
    const cached = statusCache.get(id)
    if (cached) return cached
    const def = getModule(id)
    let status: ModuleStatus
    const missing = def.legacyModules.find((m) => !profile.modules.includes(m))
    const offLegacy = def.legacyModules.find((m) => off.has(m))
    if (def.status === 'planned') status = { id, state: 'planned' }
    else if (def.entitlement && !entitled.has(def.entitlement)) status = { id, state: 'not-entitled' }
    else if (missing) status = { id, state: 'not-selected', legacy: missing }
    else if (offLegacy || (def.toggleKey && off.has(def.toggleKey)) || (def.optIn && def.toggleKey && !on.has(def.toggleKey))) status = { id, state: 'off', legacy: offLegacy }
    else {
      const blockedBy = def.dependsOn.find((d) => moduleStatus(d).state !== 'active')
      if (blockedBy) status = { id, state: 'dependency', blockedBy }
      else if (def.capabilities.length > 0 && def.capabilities.every((c) => legacyReason(c)?.kind === 'profile')) status = { id, state: 'not-applicable' }
      else status = { id, state: 'active' }
    }
    statusCache.set(id, status)
    return status
  }

  const whyUnavailable = (c: Capability): UnavailableReason | null => {
    const legacy = legacyReason(c)
    if (legacy) return legacy
    const owner = ownerOfCapability(c)
    if (!owner) return null
    const status = moduleStatus(owner.id)
    if (status.state === 'off') return { kind: 'module-disabled', moduleId: owner.id }
    if (status.state === 'not-entitled' || status.state === 'planned') return { kind: 'not-entitled', moduleId: owner.id }
    if (status.state === 'dependency' && status.blockedBy) return { kind: 'dependency', moduleId: owner.id, dependsOn: status.blockedBy }
    return null
  }

  const capabilities = new Set(CAPABILITY_RULES.filter((r) => whyUnavailable(r.capability) === null).map((r) => r.capability))
  const food = profile.businessType === 'FOOD' || modules.has('restaurant')
  const services = profile.businessType === 'SERVICES'

  return {
    profile,
    modules,
    capabilities,
    hasModule: (m) => modules.has(m),
    has: (c) => capabilities.has(c),
    whyUnavailable,
    moduleStatus,
    isModuleActive: (id) => moduleStatus(id).state === 'active',
    vocabulary: {
      catalog: food ? 'Cardápio' : services ? 'Serviços' : 'Catálogo',
      item: services ? 'serviço' : 'produto',
      sale: services ? 'atendimento' : 'venda',
    },
  }
}

export function profileFromSnapshot(snapshot: Pick<OnboardingSnapshot, 'setup'>, modulesOff: string[] = [], entitlements?: readonly EntitlementId[], modulesOn: string[] = []): BusinessProfile {
  return {
    modulesOn,
    businessType: snapshot.setup.businessType,
    niche: snapshot.setup.businessNiche ?? null,
    operationModes: snapshot.setup.operationModes ?? [],
    modules: snapshot.setup.modules,
    modulesOff,
    priorities: snapshot.setup.priorities ?? [],
    entitlements,
  }
}

export function capabilityLabel(c: Capability): string {
  return RULE_BY_CAPABILITY.get(c)?.label ?? c
}

export function capabilityProfileHint(c: Capability): string | undefined {
  return RULE_BY_CAPABILITY.get(c)?.profileHint
}

/**
 * Impact preview before switching a module off: which capabilities go away.
 * Used by Configurações so the owner confirms knowing what changes. Data is never deleted.
 */
export function impactOfDisabling(profile: BusinessProfile, module: ModuleKey): Capability[] {
  const before = resolveExperience(profile)
  const after = resolveExperience({ ...profile, modulesOff: [...profile.modulesOff, module] })
  return [...before.capabilities].filter((c) => !after.has(c))
}

/**
 * Impact preview by internal module: capabilities that go away (including ones owned by other
 * modules that also need this one) and modules that stop working because they depend on it.
 */
export function impactOfDisablingModule(profile: BusinessProfile, id: ModuleId): { capabilities: Capability[]; modules: ModuleId[] } {
  const key = getModule(id).toggleKey
  if (!key) return { capabilities: [], modules: [] }
  const before = resolveExperience(profile)
  const after = resolveExperience({ ...profile, modulesOff: [...profile.modulesOff, key] })
  return {
    capabilities: [...before.capabilities].filter((c) => !after.has(c)),
    modules: MODULE_REGISTRY.filter((m) => m.id !== id && before.isModuleActive(m.id) && !after.isModuleActive(m.id)).map((m) => m.id),
  }
}

/** Unavailable reason for a capability-less module (e.g. opt-in Pessoas, add-on Assistente). Null = active. */
export function whyModuleUnavailable(x: ResolvedExperience, id: ModuleId): UnavailableReason | null {
  const st = x.moduleStatus(id)
  switch (st.state) {
    case 'active':
      return null
    case 'not-entitled':
    case 'planned':
      return { kind: 'not-entitled', moduleId: id }
    case 'dependency':
      return st.blockedBy ? { kind: 'dependency', moduleId: id, dependsOn: st.blockedBy } : { kind: 'module-disabled', moduleId: id }
    case 'not-selected':
      return st.legacy ? { kind: 'module-not-selected', module: st.legacy } : { kind: 'module-disabled', moduleId: id }
    default:
      return { kind: 'module-disabled', moduleId: id }
  }
}
