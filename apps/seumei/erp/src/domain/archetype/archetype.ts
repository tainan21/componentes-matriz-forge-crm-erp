import { type Capability, CAPABILITY_RULES, type BusinessProfile } from '@/domain/experience/capabilities'
import type { BusinessNiche, BusinessType, ModuleKey, OnboardingMode, OperationMode, Priority, Routine, StorePreset } from '@/domain/onboarding/contracts'
import { MODULE_ORDER, PRIORITY_MODULES, recommendModules, recommendPreset } from '@/domain/onboarding/domain'
import { MODULES, NICHES, PRIORITIES } from '@/domain/onboarding/copy'
import { type TemplateRecommendation, recommendTemplates } from '@/domain/store/templates'

/**
 * Business archetype: ONE deterministic profile that feeds every recommendation
 * (modules, capabilities, theme, store, copy, calendar). Each suggestion carries a plain "why".
 * No network, no AI: a rule table that is easy to read and to test.
 */

export interface ArchetypeInput {
  businessType: BusinessType | null
  niche: BusinessNiche | null
  operationModes: OperationMode[]
  /** V2 intake. Optional: omitted means exactly the v4 recommendation. */
  priorities?: Priority[]
  routine?: Routine | null
}

export type CapabilityGroupId = 'vender' | 'cozinha' | 'estoque' | 'atender' | 'dinheiro'

export interface ArchetypeCapability {
  capability: Capability
  label: string
  group: CapabilityGroupId
  on: boolean
  /** Ranked by relevance to the niche (lower = more relevant). */
  rank: number
  why: string
}

export interface Archetype {
  label: string
  /** Operation modes suggested when the user has not chosen any yet. */
  suggestedModes: OperationMode[]
  modules: ModuleKey[]
  moduleWhy: Partial<Record<ModuleKey, string>>
  capabilities: ArchetypeCapability[]
  theme: { ids: string[]; seeds: string[]; why: string }
  store: { preset: StorePreset; templates: TemplateRecommendation[]; headline: string; description: string }
  calendar: { peaks: string[]; seasonal: string[] }
  layout: 'standard' | 'compact'
  /** V2: priorities a business like this usually has (shown as "Sugerido", never auto-picked). */
  suggestedPriorities: Priority[]
  /** V2: modules tied to the chosen priorities, in priority order (highlighted first in the UI). */
  featuredModules: ModuleKey[]
  /** V2: depth suggested by the routine. The person can always switch it in the header. */
  suggestedMode: OnboardingMode
}

export const CAPABILITY_GROUPS: Record<CapabilityGroupId, string> = {
  vender: 'Vender',
  cozinha: 'Cozinha e salão',
  estoque: 'Estoque e compras',
  atender: 'Clientes e agenda',
  dinheiro: 'Dinheiro',
}

const GROUP_OF: Record<Capability, CapabilityGroupId> = {
  'catalog.products': 'vender',
  'sales.orders': 'vender',
  'sales.pos': 'vender',
  'sales.returns': 'vender',
  'fulfillment.pickup': 'vender',
  'fulfillment.delivery': 'vender',
  'storefront.online': 'vender',
  'food.recipes': 'cozinha',
  'food.kitchen': 'cozinha',
  'food.production': 'cozinha',
  'dining.tables': 'cozinha',
  'dining.reservations': 'cozinha',
  'stock.inventory': 'estoque',
  'stock.ingredients': 'estoque',
  'stock.purchasing': 'estoque',
  'stock.locations': 'estoque',
  'services.appointments': 'atender',
  'crm.relationships': 'atender',
  'finance.cash-register': 'dinheiro',
  'finance.entries': 'dinheiro',
}

interface NicheProfile {
  modes: OperationMode[]
  /** Capabilities that matter most for this niche, in order. */
  focus: Capability[]
  themes: string[]
  seeds: string[]
  headline: string
  description: string
  peaks: string[]
  seasonal: string[]
  layout?: 'standard' | 'compact'
}

const FOOD_FOCUS: Capability[] = ['sales.pos', 'food.kitchen', 'fulfillment.delivery', 'catalog.products', 'food.recipes', 'stock.ingredients', 'finance.cash-register', 'dining.tables']

const NICHE_PROFILES: Record<BusinessNiche, NicheProfile> = {
  RESTAURANT: { modes: ['PHYSICAL', 'ONLINE'], focus: ['dining.tables', 'food.kitchen', 'sales.pos', 'fulfillment.delivery', 'food.recipes', 'dining.reservations', 'stock.ingredients', 'finance.cash-register'], themes: ['forno', 'mercearia', 'horta'], seeds: ['#c2410c', '#b91c1c', '#3f8f3a'], headline: 'Comida de verdade, do nosso fogão', description: 'Peça pelo cardápio, retire no balcão ou receba em casa. Preparamos tudo na hora.', peaks: ['almoço', 'sexta e sábado à noite'], seasonal: ['Dia das Mães', 'Festa Junina', 'fim de ano'] },
  BURGER: { modes: ['PHYSICAL', 'ONLINE'], focus: ['fulfillment.delivery', 'food.kitchen', 'sales.pos', 'catalog.products', 'food.recipes', 'stock.ingredients', 'finance.cash-register', 'fulfillment.pickup'], themes: ['mercearia', 'forno', 'oficina'], seeds: ['#dc2626', '#f59e0b', '#1f2937'], headline: 'Burger artesanal, chapa quente', description: 'Monte seu pedido, escolha os adicionais e receba quentinho onde estiver.', peaks: ['noite', 'fim de semana'], seasonal: ['Dia do Hambúrguer (28/5)', 'jogos de futebol'] },
  CAFE: { modes: ['PHYSICAL', 'ONLINE'], focus: ['sales.pos', 'catalog.products', 'fulfillment.pickup', 'food.recipes', 'stock.ingredients', 'finance.cash-register', 'crm.relationships', 'fulfillment.delivery'], themes: ['torra', 'horta', 'studio'], seeds: ['#7c4a21', '#a16207', '#3f6212'], headline: 'Café passado e lanche feito agora', description: 'Faça seu pedido e retire sem fila, ou peça para entregar no seu trabalho.', peaks: ['manhã', 'fim da tarde'], seasonal: ['inverno', 'Dia do Café (14/4)'] },
  BAKERY: { modes: ['PHYSICAL', 'ONLINE'], focus: ['food.production', 'sales.pos', 'catalog.products', 'food.recipes', 'stock.ingredients', 'fulfillment.pickup', 'finance.cash-register', 'fulfillment.delivery'], themes: ['forno', 'torra', 'studio'], seeds: ['#b45309', '#9d174d', '#7c4a21'], headline: 'Fornada fresquinha todo dia', description: 'Encomende bolos, salgados e pães para retirar no horário que preferir.', peaks: ['manhã', 'sábado'], seasonal: ['Páscoa', 'Dia das Mães', 'Natal'] },
  GENERAL_STORE: { modes: ['PHYSICAL', 'ONLINE'], focus: ['sales.pos', 'stock.inventory', 'catalog.products', 'stock.purchasing', 'finance.cash-register', 'storefront.online', 'crm.relationships', 'sales.returns'], themes: ['mercearia', 'atacado', 'horta'], seeds: ['#dc2626', '#1e40af', '#15803d'], headline: 'Tudo o que você precisa, perto de você', description: 'Veja os produtos, confira o preço e peça para retirar ou receber em casa.', peaks: ['início do mês', 'sábado'], seasonal: ['Black Friday', 'Natal', 'volta às aulas'], layout: 'compact' },
  CONSTRUCTION: { modes: ['PHYSICAL', 'ONLINE'], focus: ['stock.inventory', 'sales.pos', 'stock.purchasing', 'catalog.products', 'stock.locations', 'fulfillment.delivery', 'finance.entries', 'crm.relationships'], themes: ['deposito', 'atacado', 'oficina'], seeds: ['#eab308', '#1e40af', '#ea580c'], headline: 'Material certo para a sua obra', description: 'Monte seu orçamento por quantidade e combine a entrega no seu endereço.', peaks: ['manhã cedo', 'sábado'], seasonal: ['estiagem (obras)', 'fim de ano'], layout: 'compact' },
  FASHION: { modes: ['PHYSICAL', 'ONLINE'], focus: ['catalog.products', 'storefront.online', 'stock.inventory', 'sales.pos', 'crm.relationships', 'sales.returns', 'fulfillment.delivery', 'finance.cash-register'], themes: ['atelie', 'vitrine', 'studio'], seeds: ['#8a2846', '#26262b', '#c94f86'], headline: 'Nova coleção já disponível', description: 'Escolha tamanho e cor, peça pelo site e receba em casa ou retire na loja.', peaks: ['fim de semana', 'pagamento do mês'], seasonal: ['Dia das Mães', 'Dia dos Namorados', 'Black Friday'] },
  PROFESSIONAL: { modes: ['ON_SITE', 'ONLINE'], focus: ['services.appointments', 'crm.relationships', 'finance.entries', 'sales.orders', 'catalog.products', 'storefront.online', 'finance.cash-register', 'stock.inventory'], themes: ['clinica', 'agenda', 'vitrine'], seeds: ['#0f766e', '#2563eb', '#334155'], headline: 'Atendimento com hora marcada', description: 'Escolha o serviço, veja o valor e solicite o melhor horário para você.', peaks: ['início da semana'], seasonal: ['janeiro (planejamento)', 'declaração do IR'] },
  MAINTENANCE: { modes: ['ON_SITE'], focus: ['services.appointments', 'sales.orders', 'crm.relationships', 'stock.inventory', 'finance.entries', 'catalog.products', 'stock.purchasing', 'finance.cash-register'], themes: ['oficina', 'agenda', 'deposito'], seeds: ['#d97706', '#2563eb', '#475569'], headline: 'Conserto rápido e garantido', description: 'Descreva o problema, receba o orçamento e agende a visita técnica.', peaks: ['segunda-feira'], seasonal: ['verão (ar-condicionado)', 'chuvas'] },
  BEAUTY: { modes: ['ON_SITE', 'ONLINE'], focus: ['services.appointments', 'crm.relationships', 'catalog.products', 'finance.cash-register', 'storefront.online', 'stock.inventory', 'sales.pos', 'finance.entries'], themes: ['studio', 'atelie', 'clinica'], seeds: ['#c94f86', '#8a2846', '#0f766e'], headline: 'Seu momento de cuidado', description: 'Escolha o procedimento, a profissional e o horário. A gente confirma pelo WhatsApp.', peaks: ['sexta', 'sábado'], seasonal: ['Dia das Mães', 'formaturas', 'fim de ano'] },
}

const TYPE_FALLBACK: Record<BusinessType, BusinessNiche> = { FOOD: 'RESTAURANT', RETAIL: 'GENERAL_STORE', SERVICES: 'PROFESSIONAL', OTHER: 'GENERAL_STORE' }

const MODULE_WHY: Record<ModuleKey, (a: { label: string; modes: OperationMode[] }) => string> = {
  catalog: ({ label }) => `${label} vende itens com preço: o catálogo organiza tudo num lugar.`,
  orders: () => 'Cada venda vira um pedido com status, do balcão à entrega.',
  stock: ({ label }) => `${label} precisa saber o que tem e o que está acabando.`,
  restaurant: () => 'Cozinha, fichas técnicas e salão para quem prepara comida.',
  customers: () => 'Saber quem compra ajuda a vender de novo.',
  finance: () => 'Entradas e saídas claras desde o primeiro dia.',
  store: ({ modes }) => (modes.includes('ONLINE') ? 'Você vende online: a loja recebe os pedidos sozinha.' : 'Uma vitrine online para clientes acharem você.'),
}

const serves = (modes: OperationMode[], ...any: OperationMode[]) => any.some((m) => modes.includes(m))

/** Capabilities each priority pulls to the top, in order. */
const PRIORITY_FOCUS: Record<Priority, Capability[]> = {
  SALES: ['sales.pos', 'sales.orders', 'storefront.online', 'catalog.products'],
  MONEY: ['finance.cash-register', 'finance.entries'],
  STOCK: ['stock.inventory', 'stock.ingredients', 'stock.purchasing'],
  CUSTOMERS: ['crm.relationships'],
  SCHEDULE: ['services.appointments', 'dining.reservations'],
}

/** Capabilities the routine makes more relevant (after the priorities). */
const ROUTINE_FOCUS: Record<Routine, Capability[]> = {
  SOLO: [],
  TEAM: ['finance.cash-register', 'food.kitchen'],
  HIGH_VOLUME: ['sales.pos', 'food.kitchen', 'fulfillment.pickup'],
  MADE_TO_ORDER: ['sales.orders', 'food.production', 'fulfillment.pickup'],
}

const TYPE_PRIORITIES: Record<BusinessType, Priority[]> = {
  FOOD: ['SALES', 'STOCK'],
  RETAIL: ['SALES', 'STOCK'],
  SERVICES: ['SCHEDULE', 'CUSTOMERS'],
  OTHER: ['SALES', 'MONEY'],
}

function capabilityWhy(c: Capability, on: boolean, label: string, modes: OperationMode[]): string {
  if (!on) return 'Ligue o módulo correspondente se precisar.'
  switch (c) {
    case 'dining.tables':
      return 'Você atende no local: comandas por mesa.'
    case 'fulfillment.delivery':
      return 'Você vende online: pedidos para entregar.'
    case 'fulfillment.pickup':
      return serves(modes, 'ONLINE') ? 'O cliente pede online e retira no balcão.' : 'Pedidos para retirar no horário marcado.'
    case 'services.appointments':
      return `${label} atende com hora marcada.`
    case 'food.kitchen':
      return 'Os pedidos aparecem na tela da cozinha na ordem certa.'
    case 'food.production':
      return 'Planeje fornadas e produção do dia.'
    case 'stock.ingredients':
      return 'Baixa automática de insumos a cada venda.'
    case 'sales.pos':
      return 'Venda rápida no balcão, com troco e Pix.'
    case 'storefront.online':
      return 'Sua loja online, já ligada ao estoque e aos pedidos.'
    default:
      return 'Incluído no seu plano de módulos.'
  }
}

/**
 * Final focus order: chosen priorities first, then the routine, then the niche's own order.
 * Duplicates keep their earliest (most relevant) position.
 */
function focusOrder(nicheFocus: Capability[], priorities: Priority[], routine: Routine | null): Capability[] {
  const ordered = [...priorities.flatMap((p) => PRIORITY_FOCUS[p]), ...(routine ? ROUTINE_FOCUS[routine] : []), ...nicheFocus]
  return [...new Set(ordered)]
}

function priorityOf(c: Capability, priorities: Priority[]): Priority | null {
  return priorities.find((p) => PRIORITY_FOCUS[p].includes(c)) ?? null
}

export function businessArchetype(input: ArchetypeInput): Archetype {
  const niche = input.niche ?? (input.businessType ? TYPE_FALLBACK[input.businessType] : null)
  const profile = niche ? NICHE_PROFILES[niche] : null
  const label = input.niche ? NICHES[input.niche] : 'Seu negócio'
  const modes = input.operationModes.length ? input.operationModes : (profile?.modes ?? ['PHYSICAL'])
  const priorities = input.priorities ?? []
  const routine = input.routine ?? null
  const modules = recommendModules(input.businessType, modes, input.niche, { priorities, routine })

  const bp: BusinessProfile = { businessType: input.businessType, niche: input.niche, operationModes: modes, modules, modulesOff: [], priorities }
  const focus = focusOrder(profile?.focus ?? FOOD_FOCUS, priorities, routine)
  const capabilities: ArchetypeCapability[] = CAPABILITY_RULES.map((rule) => {
    const on = rule.modules.every((m) => modules.includes(m)) && (rule.when?.(bp) ?? true)
    const idx = focus.indexOf(rule.capability)
    const pr = priorityOf(rule.capability, priorities)
    const why = on && pr ? `Você quer organizar ${PRIORITIES[pr].label.toLowerCase()}.` : capabilityWhy(rule.capability, on, label, modes)
    return { capability: rule.capability, label: rule.label, group: GROUP_OF[rule.capability], on, rank: idx === -1 ? 100 : idx, why }
  }).sort((a, b) => a.rank - b.rank || Number(b.on) - Number(a.on))

  // One headline module per priority (the first one it needs), so "Foco" stays meaningful.
  const featuredModules = [...new Set(priorities.map((p) => PRIORITY_MODULES[p][0]))].filter((m) => modules.includes(m))
  const moduleWhy = Object.fromEntries(
    modules.map((m) => {
      const pr = priorities.find((p) => PRIORITY_MODULES[p][0] === m)
      return [m, pr ? `Seu foco: ${PRIORITIES[pr].label.toLowerCase()}.` : MODULE_WHY[m]({ label, modes })]
    }),
  ) as Partial<Record<ModuleKey, string>>
  const layout: Archetype['layout'] = routine === 'HIGH_VOLUME' ? 'compact' : routine === 'SOLO' ? 'standard' : (profile?.layout ?? 'standard')

  return {
    label,
    suggestedModes: profile?.modes ?? ['PHYSICAL'],
    modules: MODULE_ORDER.filter((m) => modules.includes(m)),
    moduleWhy,
    capabilities,
    theme: {
      ids: profile?.themes ?? ['mercearia', 'clinica', 'horta'],
      seeds: profile?.seeds ?? ['#0e7a4f', '#2563eb', '#c2410c'],
      why: input.niche ? `Temas pensados para ${label.toLowerCase()}.` : 'Temas versáteis para começar.',
    },
    store: {
      preset: recommendPreset(input.businessType, input.niche),
      templates: recommendTemplates({ niche: input.niche, businessType: input.businessType, operationModes: modes }),
      headline: profile?.headline ?? 'Bem-vindo à nossa loja',
      description: profile?.description ?? 'Conheça nossos produtos e faça seu pedido de um jeito simples e rápido.',
    },
    calendar: { peaks: profile?.peaks ?? [], seasonal: profile?.seasonal ?? [] },
    layout,
    suggestedPriorities: input.businessType ? TYPE_PRIORITIES[input.businessType] : [],
    featuredModules,
    suggestedMode: routine === 'TEAM' || routine === 'HIGH_VOLUME' ? 'ADVANCED' : 'SIMPLE',
  }
}

/** The ~8 capabilities shown first (decision: relevant first, the rest under "ver mais"). */
export function highlightedCapabilities(a: Archetype, limit = 8): { top: ArchetypeCapability[]; rest: ArchetypeCapability[] } {
  return { top: a.capabilities.slice(0, limit), rest: a.capabilities.slice(limit) }
}

/** Capabilities that would turn on with a given set of modules (for the live onboarding map). */
export function capabilitiesFor(input: ArchetypeInput, modules: ModuleKey[]): ArchetypeCapability[] {
  const base = businessArchetype(input)
  const bp: BusinessProfile = { businessType: input.businessType, niche: input.niche, operationModes: input.operationModes, modules, modulesOff: [], priorities: input.priorities ?? [] }
  return base.capabilities.map((c) => {
    const rule = CAPABILITY_RULES.find((r) => r.capability === c.capability)!
    const on = rule.modules.every((m) => modules.includes(m)) && (rule.when?.(bp) ?? true)
    const missing = rule.modules.filter((m) => !modules.includes(m))
    const why = on
      ? capabilityWhy(c.capability, true, base.label, input.operationModes)
      : missing.length
        ? `Ligue ${missing.map((m) => MODULES[m].label).join(' + ')} para usar.`
        : (rule.profileHint ?? 'Não se aplica ao seu jeito de atender.')
    return { ...c, on, why }
  })
}
