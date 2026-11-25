import type { Capability, ResolvedExperience, UnavailableReason } from '@/domain/experience/capabilities'
import { INTEGRATIONS, type IntegrationCategory, integrationById } from '@/domain/onboarding/integrations'
import type { Tone } from '@matriz/tokens'
import { type ConnectedApp, SYNC_OPTIONS, syncOn } from './connected'

/**
 * Connectors: the third dimension of the composition, after modules and capabilities.
 *
 *  - The catalog (`domain/onboarding/integrations`) says what exists and when it is suggested.
 *  - The manifest (here) says what each connector NEEDS from the ERP, what it reads, what it
 *    delivers and who owns each piece of data.
 *  - The installation registry is `state.connectedApps` (the only one). The legacy
 *    `state.integrations` is folded into it once, on load (`unifyLegacyIntegrations`).
 *  - `connectorStatus` derives the lifecycle from the same resolver as menus and route guards,
 *    so a connector can never be "operating" while the area it feeds is off.
 *
 * Nothing is ever deleted when a connector pauses: it stops syncing and shows why.
 */

export type EntityRef = 'company' | 'catalog' | 'stock' | 'orders' | 'customers' | 'finance' | 'appointments' | 'messages' | 'campaigns'
export type DataOwner = 'erp' | 'provider'
/** workspace: own app in the menu · panel: shows inside the owner screen (and has a settings page) · none: background only. */
export type ConnectorSurface = 'workspace' | 'panel' | 'none'

export interface ConnectorManifest {
  id: string
  /** Every capability listed must be active, otherwise the connector is paused. */
  requires: Capability[]
  /** Used when present, never required (e.g. iFood also feeds the Kitchen). */
  enhances: Capability[]
  surface: ConnectorSurface
  /** ERP screens where the connector's data shows up. */
  appearsIn: { label: string; href: string }[]
  reads: EntityRef[]
  writes: EntityRef[]
  owner: Partial<Record<EntityRef, DataOwner>>
  /** One sentence for the person: who keeps the truth, what happens on failure or repeat. */
  contract: string
}

type ManifestBase = Omit<ConnectorManifest, 'id'>

const ORDERS = { label: 'Pedidos', href: '/erp/orders' }
const FINANCE = { label: 'Financeiro', href: '/erp/finance' }
const CUSTOMERS = { label: 'Clientes', href: '/erp/customers' }
const CATALOG = { label: 'Catálogo', href: '/erp/products' }
const AGENDA = { label: 'Agenda', href: '/erp/agenda' }

const BY_CATEGORY: Record<IntegrationCategory, ManifestBase> = {
  DELIVERY: {
    requires: ['sales.orders'],
    enhances: ['food.kitchen', 'fulfillment.delivery'],
    surface: 'workspace',
    appearsIn: [ORDERS],
    reads: ['catalog', 'stock'],
    writes: ['orders', 'customers'],
    owner: { catalog: 'erp', orders: 'erp' },
    contract: 'O pedido é do app até você aceitar; depois é do ERP. Um pedido repetido só atualiza o status.',
  },
  MARKETING: {
    requires: [],
    enhances: ['storefront.online', 'catalog.products'],
    surface: 'workspace',
    appearsIn: [],
    reads: ['company', 'catalog'],
    writes: ['campaigns'],
    owner: { company: 'erp', campaigns: 'provider' },
    contract: 'O ERP envia dados da empresa e do catálogo. As campanhas ficam na plataforma.',
  },
  MESSAGING: {
    requires: ['crm.relationships'],
    enhances: ['sales.orders', 'services.appointments'],
    surface: 'workspace',
    appearsIn: [CUSTOMERS],
    reads: ['customers', 'orders'],
    writes: ['messages'],
    owner: { customers: 'erp', messages: 'provider' },
    contract: 'Só conversa com clientes que aceitaram receber. O cadastro do cliente continua no ERP.',
  },
  MARKETPLACE: {
    requires: ['sales.orders', 'catalog.products'],
    enhances: ['stock.inventory'],
    surface: 'panel',
    appearsIn: [ORDERS, CATALOG],
    reads: ['catalog', 'stock'],
    writes: ['orders'],
    owner: { catalog: 'erp', stock: 'erp', orders: 'erp' },
    contract: 'Anúncios saem do Catálogo. Cada venda entra em Pedidos uma única vez, com a taxa do canal.',
  },
  PAYMENTS: {
    requires: ['finance.entries'],
    enhances: ['sales.pos', 'sales.orders'],
    surface: 'panel',
    appearsIn: [FINANCE],
    reads: ['orders'],
    writes: ['finance'],
    owner: { orders: 'erp', finance: 'erp' },
    contract: 'Cada recebimento vira um lançamento no Financeiro. Um aviso repetido não lança duas vezes.',
  },
  ECOMMERCE: {
    requires: ['catalog.products', 'sales.orders'],
    enhances: ['storefront.online', 'stock.inventory'],
    surface: 'panel',
    appearsIn: [ORDERS, CATALOG],
    reads: ['catalog', 'stock'],
    writes: ['orders'],
    owner: { catalog: 'erp', stock: 'erp', orders: 'erp' },
    contract: 'O catálogo do ERP manda. Pedidos da loja externa entram com a origem marcada.',
  },
  SCHEDULING: {
    requires: ['services.appointments'],
    enhances: [],
    surface: 'none',
    appearsIn: [AGENDA],
    reads: ['appointments'],
    writes: [],
    owner: { appointments: 'erp' },
    contract: 'A agenda do ERP manda. A agenda externa só recebe os horários e bloqueia os ocupados.',
  },
  FINANCE: {
    requires: ['finance.entries'],
    enhances: ['sales.orders'],
    surface: 'panel',
    appearsIn: [FINANCE],
    reads: ['orders', 'finance'],
    writes: ['finance'],
    owner: { finance: 'erp' },
    contract: 'O Financeiro do ERP é a fonte. Documentos já emitidos nunca são reenviados.',
  },
}

const OVERRIDES: Partial<Record<string, Partial<ManifestBase>>> = {
  ifood: { appearsIn: [ORDERS, { label: 'Cozinha', href: '/erp/kitchen' }] },
  'google-business': { reads: ['company'], enhances: [] },
  gtag: { surface: 'none', reads: ['company'], writes: [], enhances: ['storefront.online'], contract: 'Só carrega nas páginas públicas (loja e agendamento), nunca dentro do sistema.' },
  'meta-ads': { enhances: ['storefront.online', 'catalog.products'] },
  pix: { requires: [], enhances: ['sales.pos', 'finance.entries'], appearsIn: [ORDERS, FINANCE] },
  stripe: { requires: ['sales.orders'] },
  email: { surface: 'none', writes: ['campaigns'] },
  nfe: { requires: ['sales.orders'], enhances: ['finance.entries'], appearsIn: [ORDERS] },
  accounting: { surface: 'none', writes: [], contract: 'Exporta os lançamentos do dia para o escritório. Um dia já exportado não sai de novo.' },
}

export function manifestFor(id: string): ConnectorManifest | null {
  const item = integrationById(id)
  if (!item) return null
  return { id, ...BY_CATEGORY[item.category], ...OVERRIDES[id] }
}

/* ---------- Lifecycle ---------- */

/**
 * available    · not chosen, not installed
 * selected     · chosen in the onboarding, not connected yet
 * needs-setup  · connected, but every sync switch is off
 * operating    · connected, requirements met, last sync ok
 * paused       · connected, but a required capability is off (data kept, shows why)
 * error        · connected, last sync failed (retry available)
 */
export type ConnectorState = 'available' | 'selected' | 'needs-setup' | 'operating' | 'paused' | 'error'

export const CONNECTOR_STATE_META: Record<ConnectorState, { label: string; tone: Tone }> = {
  available: { label: 'Não conectada', tone: 'neutral' },
  selected: { label: 'Você escolheu', tone: 'info' },
  'needs-setup': { label: 'Configurar', tone: 'warning' },
  operating: { label: 'Operando', tone: 'success' },
  paused: { label: 'Pausada', tone: 'warning' },
  error: { label: 'Com erro', tone: 'danger' },
}

export interface ConnectorStatus {
  id: string
  state: ConnectorState
  installed: boolean
  /** First required capability that is not active (paused). */
  missing: Capability | null
  /** Why `missing` is off, from the same resolver as the route guards. */
  reason: UnavailableReason | null
  activeSync: number
  totalSync: number
}

export interface ConnectorContext {
  experience: Pick<ResolvedExperience, 'has' | 'whyUnavailable'>
  /** The installation registry (already sanitized). */
  installations: readonly ConnectedApp[]
  /** Ids chosen in the onboarding (`setup.integrations`). */
  selected: readonly string[]
}

export function connectorStatus(id: string, ctx: ConnectorContext): ConnectorStatus {
  const item = integrationById(id)
  const manifest = manifestFor(id)
  const app = ctx.installations.find((a) => a.id === id)
  const options = item ? SYNC_OPTIONS[item.category] : []
  const base = { id, installed: Boolean(app), missing: null, reason: null, totalSync: options.length, activeSync: app ? options.filter((o) => syncOn(app, o.id)).length : 0 }
  if (!app || !manifest) return { ...base, state: ctx.selected.includes(id) ? 'selected' : 'available' }
  const missing = manifest.requires.find((c) => !ctx.experience.has(c)) ?? null
  if (missing) return { ...base, state: 'paused', missing, reason: ctx.experience.whyUnavailable(missing) }
  if (app.lastError) return { ...base, state: 'error' }
  if (options.length > 0 && base.activeSync === 0) return { ...base, state: 'needs-setup' }
  return { ...base, state: 'operating' }
}

export interface ResolvedConnectors {
  all: ConnectorStatus[]
  installed: ConnectorStatus[]
  of: (id: string) => ConnectorStatus
}

export function resolveConnectors(ctx: ConnectorContext): ResolvedConnectors {
  const all = INTEGRATIONS.map((i) => connectorStatus(i.id, ctx))
  const byId = new Map(all.map((s) => [s.id, s]))
  return {
    all,
    installed: all.filter((s) => s.installed),
    of: (id) => byId.get(id) ?? connectorStatus(id, ctx),
  }
}

/** Connectors that operate now and would pause after a composition change (impact preview). */
export function connectorsPausedBy(before: ConnectorContext['experience'], after: ConnectorContext['experience'], installations: readonly ConnectedApp[]): string[] {
  return installations
    .filter((a) => {
      const req = manifestFor(a.id)?.requires ?? []
      return req.every((c) => before.has(c)) && req.some((c) => !after.has(c))
    })
    .map((a) => a.id)
}

/* ---------- Legacy registry (pre-unification) ---------- */

export type LegacyIntegrationId = 'whatsapp' | 'payments' | 'fiscal' | 'marketplace' | 'accounting' | 'crm_app'

export interface LegacyIntegration {
  id: LegacyIntegrationId
  status: 'not_connected' | 'demo' | 'coming_soon'
  connectedAt: string | null
  logs: { at: string; text: string; tone: 'success' | 'warning' | 'danger' | 'info' }[]
}

/** Where each legacy record lives in the catalog. `crm_app` is an installed app now, not a connector. */
export const LEGACY_INTEGRATION_TARGET: Record<Exclude<LegacyIntegrationId, 'crm_app'>, string> = {
  whatsapp: 'whatsapp',
  payments: 'pix',
  fiscal: 'nfe',
  marketplace: 'ifood',
  accounting: 'accounting',
}

/**
 * Folds the legacy demo connections into the installation registry, once. Idempotent by catalog id:
 * an installation that already exists wins (it is newer), so running it twice changes nothing.
 */
export function unifyLegacyIntegrations(legacy: readonly LegacyIntegration[] | undefined, installations: readonly ConnectedApp[]): ConnectedApp[] {
  const out = [...installations]
  for (const l of legacy ?? []) {
    if (l.id === 'crm_app' || l.status !== 'demo') continue
    const target = LEGACY_INTEGRATION_TARGET[l.id]
    if (!integrationById(target) || out.some((a) => a.id === target)) continue
    out.push({
      id: target,
      account: 'Conta demonstrativa',
      connectedAt: l.connectedAt ?? new Date(0).toISOString(),
      sync: {},
      lastError: null,
      logs: l.logs.slice(0, 30).map((x) => ({ at: x.at, text: x.text, tone: x.tone === 'danger' ? 'warning' : x.tone })),
    })
  }
  return out
}
