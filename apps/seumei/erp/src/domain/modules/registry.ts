import type { Capability } from '@/domain/experience/capabilities'
import type { ModuleKey } from '@/domain/onboarding/contracts'
import type { EntitlementId } from './entitlements'

/**
 * Module registry — what the product contains.
 *
 * Declarative only: availability is still decided by `resolveExperience()` (single resolver),
 * which reads this registry for ownership, toggles, dependencies and entitlements.
 *
 *  - Core (CoreId): groups responsibilities. Not sold, not toggled, not a menu group.
 *  - Module (ModuleId): internal stable ID. Legacy Onboarding v4 keys (ModuleKey) map through
 *    `legacyModules`; the protected contract is never changed.
 *  - Feature: behaviour inside a module (DRE, markup, previsão…). Never a module of its own.
 */

export type CoreId = 'overview' | 'commercial' | 'catalog' | 'operations' | 'supply' | 'relationship' | 'finance' | 'people' | 'digital' | 'system'

export type ModuleId =
  | 'overview'
  | 'catalog'
  | 'sales'
  | 'scheduling'
  | 'production'
  | 'inventory'
  | 'relationship'
  | 'finance'
  | 'storefront'
  | 'team'
  | 'people'
  | 'system'
  | 'ai-assistant'

/** base: foundation, cannot be switched off. optional: the company turns it on/off. addon: also needs an entitlement. */
export type ModuleKind = 'base' | 'optional' | 'addon'

/** available: usable now. demo: usable with demonstration data only. planned: declared, not built yet. */
export type DeliveryStatus = 'available' | 'demo' | 'planned'

export interface ModuleFeature {
  id: string
  label: string
  status: DeliveryStatus
}

export interface ModuleDefinition {
  id: ModuleId
  name: string
  description: string
  core: CoreId
  kind: ModuleKind
  status: DeliveryStatus
  /** Onboarding v4 keys that must be chosen for this module to exist in the company. */
  legacyModules: ModuleKey[]
  /** Value stored in `settings.modulesOff` when the company switches it off. `null` = cannot be switched off. */
  toggleKey: string | null
  /**
   * Opt-in: starts off for every company and is turned on in Configurações → Módulos
   * (`settings.modulesOn`). Used by modules that are not part of the onboarding contract.
   */
  optIn?: boolean
  /** Hard dependencies: if one is not active, this module is unavailable (data kept). */
  dependsOn: ModuleId[]
  /** Capabilities this module owns. Each capability has exactly one owner. */
  capabilities: Capability[]
  /** Menu entries (NAV ids) this module owns. Each entry has exactly one owner. */
  navEntryIds: string[]
  settingsHref: string | null
  entitlement: EntitlementId | null
  features: ModuleFeature[]
}

export const CORES: Record<CoreId, { label: string; description: string }> = {
  overview: { label: 'Visão e gestão', description: 'Início, indicadores, metas e relatórios.' },
  commercial: { label: 'Comercial', description: 'Vender, atender e receber.' },
  catalog: { label: 'Catálogo e precificação', description: 'O que você vende e por quanto.' },
  operations: { label: 'Operações e produção', description: 'Cozinha, salão e produção.' },
  supply: { label: 'Suprimentos e estoque', description: 'Saldo, compras e fornecedores.' },
  relationship: { label: 'Relacionamento e marketing', description: 'Clientes, funil e campanhas.' },
  finance: { label: 'Financeiro', description: 'Entradas, saídas e resultado.' },
  people: { label: 'Pessoas', description: 'Equipe, papéis e remuneração.' },
  digital: { label: 'Comércio digital', description: 'Loja online e canais.' },
  system: { label: 'Sistema e inteligência', description: 'Configurações, integrações e assistente.' },
}

export const CORE_ORDER: CoreId[] = ['overview', 'commercial', 'catalog', 'operations', 'supply', 'relationship', 'finance', 'people', 'digital', 'system']

const f = (id: string, label: string, status: DeliveryStatus = 'demo'): ModuleFeature => ({ id, label, status })

export const MODULE_REGISTRY: readonly ModuleDefinition[] = [
  {
    id: 'overview',
    name: 'Visão geral',
    description: 'Início, dashboard, operações do dia, metas e relatórios.',
    core: 'overview',
    kind: 'base',
    status: 'demo',
    legacyModules: [],
    toggleKey: null,
    dependsOn: [],
    capabilities: [],
    navEntryIds: ['start', 'dashboard', 'operations', 'goals', 'reports', 'dre', 'service-orders'],
    settingsHref: null,
    entitlement: null,
    features: [f('dashboard', 'Dashboard'), f('goals', 'Metas'), f('reports', 'Relatórios'), f('daily-checklist', 'Checklist do dia')],
  },
  {
    id: 'sales',
    name: 'Vendas',
    description: 'Balcão, pedidos, caixa, retirada, delivery e devoluções.',
    core: 'commercial',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['orders'],
    toggleKey: 'orders',
    dependsOn: [],
    capabilities: ['sales.orders', 'sales.pos', 'sales.returns', 'finance.cash-register', 'fulfillment.pickup', 'fulfillment.delivery'],
    navEntryIds: ['pos', 'orders', 'pickup', 'delivery', 'cash', 'returns'],
    settingsHref: '/erp/settings/operations',
    entitlement: null,
    features: [f('pos', 'Balcão (PDV)'), f('cash', 'Turno de caixa'), f('delivery', 'Delivery'), f('returns', 'Trocas e devoluções')],
  },
  {
    id: 'scheduling',
    name: 'Agenda',
    description: 'Horários, atendimentos, serviços e profissionais. Inclui link público de agendamento.',
    core: 'commercial',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['catalog'],
    toggleKey: 'scheduling',
    dependsOn: ['catalog'],
    capabilities: ['services.appointments'],
    navEntryIds: ['agenda', 'appointments', 'services', 'professionals'],
    settingsHref: null,
    entitlement: null,
    features: [f('calendar', 'Agenda'), f('booking-link', 'Link público de agendamento'), f('professionals', 'Profissionais e expediente')],
  },
  {
    id: 'catalog',
    name: 'Catálogo',
    description: 'Produtos, variações, preços e fotos. Base das vendas e da loja.',
    core: 'catalog',
    kind: 'base',
    status: 'demo',
    legacyModules: ['catalog'],
    toggleKey: null,
    dependsOn: [],
    capabilities: ['catalog.products'],
    navEntryIds: ['products', 'combos', 'pricing', 'variants', 'markup'],
    settingsHref: null,
    entitlement: null,
    features: [f('variants', 'Variações'), f('pricing-studio', 'Estúdio de preços'), f('markup', 'Markup e margem de contribuição'), f('combos', 'Combos com composição e custo')],
  },
  {
    id: 'production',
    name: 'Cozinha e produção',
    description: 'Fichas técnicas, cozinha (KDS), produção, salão e reservas.',
    core: 'operations',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['restaurant'],
    toggleKey: 'restaurant',
    dependsOn: [],
    capabilities: ['food.recipes', 'food.kitchen', 'food.production', 'dining.tables', 'dining.reservations'],
    navEntryIds: ['kitchen', 'tables', 'reservations', 'production', 'production-planning'],
    settingsHref: null,
    entitlement: null,
    features: [f('recipes', 'Fichas técnicas'), f('kds', 'Cozinha (KDS)'), f('planning', 'Planejamento de produção')],
  },
  {
    id: 'inventory',
    name: 'Estoque',
    description: 'Saldo, insumos, compras, fornecedores, contagens e locais.',
    core: 'supply',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['stock'],
    toggleKey: 'stock',
    dependsOn: [],
    capabilities: ['stock.inventory', 'stock.ingredients', 'stock.purchasing', 'stock.locations'],
    navEntryIds: ['stock', 'ingredients', 'purchases', 'suppliers', 'counts', 'stock-intelligence', 'locations', 'transfers', 'stock-history'],
    settingsHref: null,
    entitlement: null,
    features: [f('coverage', 'Cobertura e alertas'), f('forecast', 'Giro, parados e sugestão de compra por consumo', 'demo')],
  },
  {
    id: 'relationship',
    name: 'Clientes',
    description: 'Cadastro, funil, aniversários, campanhas e automações.',
    core: 'relationship',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['customers'],
    toggleKey: 'customers',
    dependsOn: [],
    capabilities: ['crm.relationships'],
    navEntryIds: ['customers', 'reactivation', 'loyalty', 'crm', 'growth', 'campaigns', 'automations'],
    settingsHref: null,
    entitlement: null,
    features: [f('pipeline', 'Funil e tarefas'), f('campaigns', 'Campanhas'), f('loyalty', 'Fidelidade e segmentação')],
  },
  {
    id: 'finance',
    name: 'Financeiro',
    description: 'Lançamentos, vencimentos, categorias e saldo projetado.',
    core: 'finance',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['finance'],
    toggleKey: 'finance',
    dependsOn: [],
    capabilities: ['finance.entries'],
    navEntryIds: ['finance'],
    settingsHref: null,
    entitlement: null,
    features: [f('entries', 'Lançamentos'), f('projection', 'Saldo projetado'), f('dre', 'DRE gerencial simplificada', 'demo'), f('cash-flow', 'Fluxo de caixa semanal', 'demo'), f('aging', 'Contas a pagar e receber por vencimento'), f('cost-centers', 'Centros de custo')],
  },
  {
    id: 'storefront',
    name: 'Loja online',
    description: 'Vitrine pública, Store Studio, pedidos pelo WhatsApp e cupons da loja.',
    core: 'digital',
    kind: 'optional',
    status: 'demo',
    legacyModules: ['store'],
    toggleKey: 'store',
    dependsOn: [],
    capabilities: ['storefront.online'],
    navEntryIds: ['store'],
    settingsHref: '/erp/store',
    entitlement: null,
    features: [f('studio', 'Store Studio'), f('store-coupons', 'Cupons da loja'), f('combos', 'Combos na loja')],
  },
  {
    id: 'team',
    name: 'Equipe',
    description: 'Membros, papéis e permissões.',
    core: 'people',
    kind: 'base',
    status: 'demo',
    legacyModules: [],
    toggleKey: null,
    dependsOn: [],
    capabilities: [],
    navEntryIds: [],
    settingsHref: '/erp/settings/team',
    entitlement: null,
    features: [f('roles', 'Papéis e permissões'), f('history', 'Histórico de acesso')],
  },
  {
    id: 'people',
    name: 'Gestão de pessoas',
    description: 'Folha, comissões, benefícios e adiantamentos. Demonstrativo, não substitui o contador.',
    core: 'people',
    kind: 'optional',
    status: 'demo',
    legacyModules: [],
    toggleKey: 'people',
    optIn: true,
    dependsOn: ['team'],
    capabilities: [],
    navEntryIds: ['people'],
    settingsHref: '/erp/people',
    entitlement: null,
    features: [f('payroll', 'Folha (prévia gerencial)'), f('commissions', 'Comissões por vendas'), f('benefits', 'Benefícios e adiantamentos')],
  },
  {
    id: 'system',
    name: 'Sistema',
    description: 'Configurações, notificações, importações, integrações e demonstração.',
    core: 'system',
    kind: 'base',
    status: 'demo',
    legacyModules: [],
    toggleKey: null,
    dependsOn: [],
    capabilities: [],
    navEntryIds: ['notifications', 'imports', 'settings', 'demo', 'integrations', 'apps', 'links', 'telemetry'],
    settingsHref: '/erp/settings',
    entitlement: null,
    features: [f('integrations', 'Integrações'), f('imports', 'Importações'), f('audit', 'Auditoria')],
  },
  {
    id: 'ai-assistant',
    name: 'Assistente SeuMei',
    description: 'Assistente com IA para perguntas e tarefas do dia a dia. Adicional contratável.',
    core: 'system',
    kind: 'addon',
    status: 'demo',
    legacyModules: [],
    toggleKey: 'ai-assistant',
    dependsOn: [],
    capabilities: [],
    navEntryIds: [],
    settingsHref: null,
    entitlement: 'addon.ai',
    features: [f('chat', 'Conversas com histórico'), f('steps', 'Etapas e contexto visíveis'), f('approvals', 'Confirmação antes de agir')],
  },
]

export const MODULE_BY_ID: ReadonlyMap<ModuleId, ModuleDefinition> = new Map(MODULE_REGISTRY.map((m) => [m.id, m]))

const OWNER_BY_CAPABILITY: ReadonlyMap<Capability, ModuleDefinition> = new Map(MODULE_REGISTRY.flatMap((m) => m.capabilities.map((c) => [c, m] as const)))
const OWNER_BY_NAV_ENTRY: ReadonlyMap<string, ModuleDefinition> = new Map(MODULE_REGISTRY.flatMap((m) => m.navEntryIds.map((id) => [id, m] as const)))

export function getModule(id: ModuleId): ModuleDefinition {
  const def = MODULE_BY_ID.get(id)
  if (!def) throw new Error(`Módulo desconhecido: ${id}`)
  return def
}

export function ownerOfCapability(c: Capability): ModuleDefinition | undefined {
  return OWNER_BY_CAPABILITY.get(c)
}

export function ownerOfNavEntry(entryId: string): ModuleDefinition | undefined {
  return OWNER_BY_NAV_ENTRY.get(entryId)
}

/** Internal module that a legacy Onboarding v4 key is switched by (the one using it as `toggleKey`, else the base owner). */
export function moduleForLegacyKey(key: ModuleKey): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.toggleKey === key) ?? MODULE_REGISTRY.find((m) => m.legacyModules.length === 1 && m.legacyModules[0] === key && m.kind === 'base')
}

/** Modules that list `id` as a hard dependency. */
export function dependentsOf(id: ModuleId): ModuleDefinition[] {
  return MODULE_REGISTRY.filter((m) => m.dependsOn.includes(id))
}

export function modulesByCore(): { core: CoreId; label: string; description: string; modules: ModuleDefinition[] }[] {
  return CORE_ORDER.map((core) => ({ core, ...CORES[core], modules: MODULE_REGISTRY.filter((m) => m.core === core) })).filter((g) => g.modules.length > 0)
}
