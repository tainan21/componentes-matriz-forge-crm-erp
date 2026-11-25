import type { StorePreset } from '@/domain/onboarding/contracts'
import type { Coupon } from './cart'
import { type StoreMode, type StoreThemeId, isStoreThemeId } from './presets'
import { CATALOG_KINDS, SECTION_DEFS, SECTION_KINDS, type SectionKind, type StoreSection } from './sections'
import { type OrderFlow, STORE_TEMPLATES, TEMPLATE_IDS, type TemplateId, type TemplateLayout, fitFor } from './templates'
import { type StoreNavConfig, defaultNav, sanitizeNav } from './navigation'
import type { FulfillmentKind, PaymentChoice } from './whatsapp'

/**
 * Versioned Store Studio configuration. Lives in the mock repository (localStorage, per company)
 * until the Caju backend exists. Everything read from storage goes through `sanitizeExperience`,
 * so a corrupt or older draft degrades to safe defaults instead of breaking the storefront.
 */

export const EXPERIENCE_VERSION = 1

export type PageId = 'home' | 'campaign' | 'about'

export interface StorePage {
  id: PageId
  title: string
  enabled: boolean
  sections: StoreSection[]
}

export interface SavedComponent {
  id: string
  name: string
  section: StoreSection
}

export interface StoreExperienceConfig {
  version: typeof EXPERIENCE_VERSION
  templateId: TemplateId
  templateVersion: number
  themeId: StoreThemeId
  /** Brand color applied over the store style (same brand as the ERP). `null` keeps the style's own accent. */
  brandAccent: string | null
  colorMode: { default: StoreMode; visitorToggle: boolean }
  layout: TemplateLayout
  /** Mobile bottom menu (every template has one); destinations differ per segment. */
  nav: StoreNavConfig
  pages: StorePage[]
  commerce: {
    flow: OrderFlow
    fulfillment: FulfillmentKind[]
    payments: PaymentChoice[]
    coupons: Coupon[]
    askCustomerPhone: boolean
    orderNotes: boolean
  }
  favorites: SavedComponent[]
  updatedAt: string | null
}

export const PAGE_TITLES: Record<PageId, string> = { home: 'Início', campaign: 'Campanha', about: 'Sobre' }

export function experienceFromTemplate(templateId: TemplateId, opts: { themeId?: StoreThemeId; favorites?: SavedComponent[]; brandAccent?: string | null } = {}): StoreExperienceConfig {
  const t = STORE_TEMPLATES[templateId]
  const themeId = opts.themeId ?? t.preset
  return {
    version: EXPERIENCE_VERSION,
    templateId,
    templateVersion: t.version,
    themeId,
    brandAccent: opts.brandAccent ?? null,
    colorMode: { default: 'light', visitorToggle: true },
    layout: { ...t.layout },
    nav: defaultNav(templateId),
    pages: [
      { id: 'home', title: PAGE_TITLES.home, enabled: true, sections: t.home() },
      { id: 'campaign', title: PAGE_TITLES.campaign, enabled: false, sections: t.campaign() },
      { id: 'about', title: PAGE_TITLES.about, enabled: false, sections: t.about() },
    ],
    commerce: { flow: t.flow, fulfillment: [...t.fulfillment], payments: [...t.payments], coupons: t.coupons.map((c) => ({ ...c })), askCustomerPhone: true, orderNotes: true },
    favorites: opts.favorites ?? [],
    updatedAt: null,
  }
}

/** Switching template replaces structure but keeps the user's theme choice and saved components. */
export function switchTemplate(current: StoreExperienceConfig, templateId: TemplateId, keepTheme: boolean): StoreExperienceConfig {
  return { ...experienceFromTemplate(templateId, { themeId: keepTheme ? current.themeId : undefined, favorites: current.favorites, brandAccent: current.brandAccent }), colorMode: current.colorMode }
}

/** Legacy onboarding preset → best structural template, so existing stores open with a sensible layout. */
export const TEMPLATE_FOR_LEGACY_PRESET: Record<StorePreset, TemplateId> = {
  COSMIC_DINER: 'menu-express',
  BRAZILIAN_WARMTH: 'menu-editorial',
  MARKET_FRESH: 'mercado',
  MINIMAL: 'essencial',
  NOIR: 'cafe-padaria',
  BOUTIQUE: 'boutique',
  BOLD_COMMERCE: 'mercado',
  SOFT_STUDIO: 'doceria-pronta',
  INDUSTRIAL: 'construcao',
  LITORAL: 'essencial',
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback)

function sanitizeSection(raw: unknown): StoreSection | null {
  if (!isObj(raw) || typeof raw.kind !== 'string' || !(SECTION_KINDS as string[]).includes(raw.kind)) return null
  const kind = raw.kind as SectionKind
  const defaults = SECTION_DEFS[kind].defaults() as unknown as Record<string, unknown>
  const props: Record<string, unknown> = { ...defaults }
  if (isObj(raw.props)) {
    for (const key of Object.keys(defaults)) {
      const v = raw.props[key]
      const d = defaults[key]
      // Keep only values with the same runtime shape as the default (null-able fields accept null).
      if (v === undefined) continue
      if (d === null || typeof v === typeof d || (Array.isArray(d) && Array.isArray(v))) props[key] = v
    }
  }
  const group = isObj(raw.group) && typeof raw.group.id === 'string' && typeof raw.group.label === 'string' ? { id: raw.group.id, label: raw.group.label.slice(0, 40) } : undefined
  return { id: typeof raw.id === 'string' ? raw.id : `${kind}-${Math.random().toString(36).slice(2, 8)}`, kind, enabled: raw.enabled !== false, group, props } as unknown as StoreSection
}

/** Defensive load: unknown template/theme/section kinds fall back; wrong-typed props take defaults. */
export function sanitizeExperience(raw: unknown, fallbackTemplate: TemplateId): StoreExperienceConfig {
  if (!isObj(raw) || raw.version !== EXPERIENCE_VERSION) return experienceFromTemplate(fallbackTemplate)
  const templateId = oneOf(raw.templateId, TEMPLATE_IDS, fallbackTemplate)
  const base = experienceFromTemplate(templateId)
  const themeId = typeof raw.themeId === 'string' && isStoreThemeId(raw.themeId) ? raw.themeId : base.themeId
  const pages = (['home', 'campaign', 'about'] as PageId[]).map((id) => {
    const stored = Array.isArray(raw.pages) ? raw.pages.find((p) => isObj(p) && p.id === id) : undefined
    const fallback = base.pages.find((p) => p.id === id) as StorePage
    if (!isObj(stored)) return fallback
    const sections = Array.isArray(stored.sections) ? stored.sections.map(sanitizeSection).filter((s): s is StoreSection => s !== null) : fallback.sections
    return { id, title: PAGE_TITLES[id], enabled: id === 'home' ? true : stored.enabled === true, sections: enforceRules(sections, id) }
  })
  const layout = isObj(raw.layout)
    ? {
        header: oneOf(raw.layout.header, ['compact', 'editorial', 'centered'] as const, base.layout.header),
        mobileNav: oneOf(raw.layout.mobileNav, ['bottom', 'drawer', 'sticky-categories'] as const, base.layout.mobileNav),
        cart: oneOf(raw.layout.cart, ['bar', 'drawer', 'floating'] as const, base.layout.cart),
        density: oneOf(raw.layout.density, ['airy', 'regular', 'tight'] as const, base.layout.density),
      }
    : base.layout
  const c = isObj(raw.commerce) ? raw.commerce : {}
  const listOf = <T extends string>(v: unknown, all: readonly T[], fb: T[]) => {
    const out = Array.isArray(v) ? v.filter((x): x is T => typeof x === 'string' && (all as readonly string[]).includes(x)) : []
    return out.length ? out : fb
  }
  const coupons = Array.isArray(c.coupons)
    ? c.coupons.filter((x): x is Coupon => isObj(x) && typeof x.code === 'string' && (x.kind === 'percent' || x.kind === 'fixed') && typeof x.value === 'number' && typeof x.minSubtotalCents === 'number' && typeof x.label === 'string')
    : base.commerce.coupons
  const favorites = Array.isArray(raw.favorites)
    ? raw.favorites.flatMap((f) => {
        if (!isObj(f) || typeof f.id !== 'string' || typeof f.name !== 'string') return []
        const section = sanitizeSection(f.section)
        return section ? [{ id: f.id, name: f.name.slice(0, 40), section }] : []
      })
    : []
  const cm = isObj(raw.colorMode) ? raw.colorMode : {}
  return {
    ...base,
    themeId,
    brandAccent: typeof raw.brandAccent === 'string' && /^#[0-9a-f]{6}$/i.test(raw.brandAccent) ? raw.brandAccent.toLowerCase() : null,
    colorMode: { default: oneOf(cm.default, ['light', 'dark'] as const, 'light'), visitorToggle: cm.visitorToggle !== false },
    layout,
    nav: sanitizeNav(raw.nav, templateId),
    pages,
    commerce: {
      flow: oneOf(c.flow, ['cart', 'order-request', 'quote', 'booking'] as const, base.commerce.flow),
      fulfillment: listOf(c.fulfillment, ['pickup', 'delivery', 'order', 'booking'] as const, base.commerce.fulfillment),
      payments: listOf(c.payments, ['pix', 'cash', 'card_on_delivery', 'online_demo'] as const, base.commerce.payments),
      coupons,
      askCustomerPhone: c.askCustomerPhone !== false,
      orderNotes: c.orderNotes !== false,
    },
    favorites,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  }
}

/* ---------- Composition rules ---------- */

export const SINGLE_FIRST: SectionKind[] = ['announcement']

/** Announcement first, singletons de-duplicated. Runs on every load and every edit. */
export function enforceRules(sections: StoreSection[], _page: PageId): StoreSection[] {
  const seen = new Set<SectionKind>()
  const out = sections.filter((s) => {
    if (!SECTION_DEFS[s.kind].single) return true
    if (seen.has(s.kind)) return false
    seen.add(s.kind)
    return true
  })
  const first = out.filter((s) => SINGLE_FIRST.includes(s.kind))
  return [...first, ...out.filter((s) => !SINGLE_FIRST.includes(s.kind))]
}

export type RuleCheck = { ok: true } | { ok: false; reason: string }

/** The home page must always keep something that sells. */
export function canDisableOrRemove(page: StorePage, sectionId: string): RuleCheck {
  if (page.id !== 'home') return { ok: true }
  const target = page.sections.find((s) => s.id === sectionId)
  if (!target || !CATALOG_KINDS.includes(target.kind)) return { ok: true }
  const others = page.sections.filter((s) => s.id !== sectionId && s.enabled && CATALOG_KINDS.includes(s.kind))
  return others.length ? { ok: true } : { ok: false, reason: 'A página inicial precisa de pelo menos uma lista de produtos, carrossel, combos ou agenda ativos.' }
}

export function canAdd(config: StoreExperienceConfig, page: StorePage, kind: SectionKind): RuleCheck {
  if (fitFor(config.templateId, kind) === 'unavailable') return { ok: false, reason: `Não faz parte do modelo ${STORE_TEMPLATES[config.templateId].label}.` }
  if (SECTION_DEFS[kind].single && page.sections.some((s) => s.kind === kind)) return { ok: false, reason: 'Já existe nesta página.' }
  return { ok: true }
}

/** Contiguous move; groups move as a block when `groupId` is passed. */
export function moveSections(sections: StoreSection[], ids: string[], direction: -1 | 1): StoreSection[] {
  const idx = sections.map((s, i) => (ids.includes(s.id) ? i : -1)).filter((i) => i >= 0)
  if (!idx.length) return sections
  const first = idx[0] as number
  const last = idx[idx.length - 1] as number
  const block = sections.slice(first, last + 1)
  const rest = [...sections.slice(0, first), ...sections.slice(last + 1)]
  const insertAt = Math.max(0, Math.min(rest.length, first + direction))
  return [...rest.slice(0, insertAt), ...block, ...rest.slice(insertAt)]
}
