'use client'

import {
  Apple,
  Cake,
  CalendarDays,
  Candy,
  Coffee,
  Croissant,
  CupSoda,
  Droplet,
  Gem,
  Gift,
  Hamburger,
  Hammer,
  Leaf,
  type LucideIcon,
  Package,
  Percent,
  Pizza,
  Scissors,
  Shirt,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, createContext, use } from 'react'
import type { CartLine, CouponResult } from '@/domain/store/cart'
import type { CategoryIcon, StoreCatalog, StoreProduct } from '@/domain/store/catalog'
import type { PageId, StoreExperienceConfig } from '@/domain/store/experience'
import { STORE_FONT_STACK, type StoreMode, type StorePreviewTokens } from '@/domain/store/presets'
import type { CtaAction } from '@/domain/store/sections'
import { STORE_TEMPLATES, type StoreTemplateDefinition } from '@/domain/store/templates'
import type { OrderHandoff } from '@/domain/store/whatsapp'
import type { StoreSettings } from '@/mocks/types'
import { cn } from '@matriz/react-utils'

/** Operational data the storefront reads (never duplicates): it comes from the ERP "Loja" settings. */
export interface StoreInfo {
  name: string
  description: string | null
  whatsapp: string
  heroImage: string
  hours: StoreSettings['hours']
  acceptingOrders: boolean
  pickupEnabled: boolean
  pickupInstructions: string
  pickupAddress: string | null
  deliveryEnabled: boolean
  prepTimeMinutes: number
  /** Demonstrative flat fee: real zones/fees belong to the logistics integration. */
  deliveryFeeCents: number
  professionals: { id: string; name: string }[]
}

export type Intent = OrderHandoff['intent']

export type StoreView =
  | { name: 'page'; page: PageId }
  | { name: 'catalog'; categoryId: string | null; query: string; filter?: 'promo' | 'available' | null; focus?: boolean }
  | { name: 'combos' }
  | { name: 'promos' }
  | { name: 'club' }
  | { name: 'checkout'; intent: Intent }
  | { name: 'confirmation'; handoff: OrderHandoff; erpOrderNumber: number | null }

export interface ErpOrderBridge {
  /** Creates a simulated ERP order (origin store_demo). Returns the order number. */
  create: (handoff: OrderHandoff) => number | null
}

export interface EditorBridge {
  selectedId: string | null
  onSelect: (sectionId: string) => void
  /** When true, clicks select sections instead of triggering store actions. */
  selecting: boolean
}

export interface StorefrontApi {
  config: StoreExperienceConfig
  template: StoreTemplateDefinition
  tokens: StorePreviewTokens
  mode: StoreMode
  setMode: (m: StoreMode) => void
  catalog: StoreCatalog
  info: StoreInfo
  device: 'mobile' | 'desktop'
  view: StoreView
  go: (v: StoreView) => void
  lines: CartLine[]
  setLines: (l: CartLine[]) => void
  /** Evaluated live against the current lines (never stored as a fixed discount). */
  coupon: CouponResult | null
  couponCode: string
  setCouponCode: (code: string) => void
  openProduct: (p: StoreProduct) => void
  quickAdd: (p: StoreProduct) => void
  cartOpen: boolean
  setCartOpen: (o: boolean) => void
  run: (a: CtaAction) => void
  notify: (text: string) => void
  erp: ErpOrderBridge | null
  editor: EditorBridge | null
  /** Shown on product cards / cart / checkout. */
  words: StoreTemplateDefinition['vocabulary']
}

const Ctx = createContext<StorefrontApi | null>(null)
export const StorefrontProvider = ({ value, children }: { value: StorefrontApi; children: ReactNode }) => <Ctx value={value}>{children}</Ctx>
export function useStorefront(): StorefrontApi {
  const v = use(Ctx)
  if (!v) throw new Error('StorefrontProvider missing')
  return v
}

export const templateOf = (c: StoreExperienceConfig) => STORE_TEMPLATES[c.templateId]

export function cssVars(t: StorePreviewTokens): CSSProperties {
  return {
    '--st-bg': t.background,
    '--st-fg': t.foreground,
    '--st-surface': t.surface,
    '--st-muted': t.muted,
    '--st-accent': t.accent,
    '--st-accent-fg': t.accentForeground,
    '--st-border': t.border,
    '--st-radius': t.radius,
    '--st-radius-card': `min(${t.radius}, 24px)`,
    '--st-accent-soft': `color-mix(in oklab, ${t.accent} 14%, ${t.surface})`,
    '--st-font': STORE_FONT_STACK[t.fontFamily],
    '--st-font-body': t.fontFamily === 'mono' ? STORE_FONT_STACK.mono : STORE_FONT_STACK.sans,
    background: t.background,
    color: t.foreground,
    fontFamily: STORE_FONT_STACK.sans,
  } as CSSProperties
}

export const ICONS: Record<CategoryIcon, LucideIcon> = {
  burger: Hamburger,
  pizza: Pizza,
  drink: CupSoda,
  coffee: Coffee,
  cake: Cake,
  candy: Candy,
  bread: Croissant,
  basket: ShoppingBasket,
  apple: Apple,
  shirt: Shirt,
  gem: Gem,
  sparkles: Sparkles,
  scissors: Scissors,
  hammer: Hammer,
  wrench: Wrench,
  package: Package,
  gift: Gift,
  leaf: Leaf,
  calendar: CalendarDays,
  utensils: UtensilsCrossed,
  droplet: Droplet,
  percent: Percent,
}

export const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function Heading({ as: As = 'h2', className, children }: { as?: 'h1' | 'h2' | 'h3'; className?: string; children: ReactNode }) {
  const { tokens } = useStorefront()
  return (
    <As className={cn('text-balance font-bold leading-tight', tokens.headingCase === 'upper' && 'uppercase tracking-wide', className)} style={{ fontFamily: 'var(--st-font)' }}>
      {children}
    </As>
  )
}

/** Product imagery: the real ERP photo when there is one, otherwise a category glyph tile (never a fake photo). */
export function ProductArt({ product, className, aspect = 'square' }: { product: StoreProduct; className?: string; aspect?: 'square' | 'portrait' | 'landscape' }) {
  const { catalog } = useStorefront()
  const icon = catalog.categories.find((c) => c.id === product.categoryId)?.icon ?? 'package'
  const Icon = ICONS[icon]
  const ratio = aspect === 'portrait' ? 'aspect-[4/5]' : aspect === 'landscape' ? 'aspect-[16/10]' : 'aspect-square'
  if (product.image) return <img src={product.image} alt="" loading="lazy" className={cn(ratio, 'w-full object-cover', className)} />
  return (
    <span aria-hidden="true" className={cn(ratio, 'flex w-full items-center justify-center bg-[var(--st-accent-soft)] text-[var(--st-accent)]', className)}>
      <Icon className="size-1/3 max-h-16 max-w-16" strokeWidth={1.5} />
    </span>
  )
}

export function priceLabel(p: StoreProduct): string {
  if (p.priceCents <= 0) return 'Sob orçamento'
  const from = p.variants.length > 1 && new Set(p.variants.map((v) => v.priceCents)).size > 1
  return `${from ? 'a partir de ' : ''}${brl(p.priceCents)}${p.unit ? ` / ${p.unit}` : ''}`
}

export const FEATURED_TAGS = ['mais pedido', 'mais pedida', 'mais vendido', 'clássica', 'quentinho', 'presente', 'só hoje', 'coleção verão', 'linha Raiz', 'casamento']

export function productsFor(catalog: StoreCatalog, source: string, categoryId: string | null): StoreProduct[] {
  const all = catalog.products
  switch (source) {
    case 'category':
      return all.filter((p) => p.categoryId === categoryId)
    case 'featured': {
      const f = all.filter((p) => p.tags.some((t) => FEATURED_TAGS.includes(t)))
      return f.length >= 2 ? f : all.filter((p) => p.available).slice(0, 6)
    }
    case 'available':
      return all.filter((p) => p.available)
    case 'promo': {
      const promo = all.filter((p) => p.compareAtCents || p.tags.includes('oferta'))
      return promo.length ? promo : all.slice(0, 4)
    }
    case 'combos':
      return all.filter((p) => p.kind === 'combo')
    default:
      return all
  }
}

const OPEN_DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export function todayHoursLabel(info: StoreInfo): { open: boolean; label: string } {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
  const h = info.hours.find((x) => x.day === now.getDay())
  if (!h || h.closed) return { open: false, label: `${OPEN_DAYS[now.getDay()]}: fechado` }
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return { open: info.acceptingOrders && hm >= h.open && hm < h.close, label: `Hoje ${h.open}–${h.close}` }
}
