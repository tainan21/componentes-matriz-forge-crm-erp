import type { Category, ComboDefinition, Product, ServiceOffering } from '@/mocks/types'

/**
 * Storefront view model. NOT a second product database: the company catalog is always the ERP
 * mock (adapter below). Segment samples (samples.ts) exist only to explore templates visually and
 * are labeled as such; they never become ERP orders.
 */

export type CategoryIcon =
  | 'burger'
  | 'pizza'
  | 'drink'
  | 'coffee'
  | 'cake'
  | 'candy'
  | 'bread'
  | 'basket'
  | 'apple'
  | 'shirt'
  | 'gem'
  | 'sparkles'
  | 'scissors'
  | 'hammer'
  | 'wrench'
  | 'package'
  | 'gift'
  | 'leaf'
  | 'calendar'
  | 'utensils'
  | 'droplet'
  | 'percent'

export interface StoreOption {
  id: string
  label: string
  priceCents: number
}

export interface OptionGroup {
  id: string
  label: string
  /** min 1 = required. max 1 = single choice. */
  min: number
  max: number
  options: StoreOption[]
}

export interface ComboSlot {
  id: string
  label: string
  choices: StoreOption[]
}

export interface StoreVariant {
  id: string
  label: string
  priceCents: number
  available: boolean
}

export interface StoreProduct {
  id: string
  kind: 'product' | 'combo' | 'service'
  name: string
  description: string
  categoryId: string
  /** Lowest price (variants included). */
  priceCents: number
  /** Demo promotional reference ("de"). */
  compareAtCents?: number
  image: string | null
  available: boolean
  /** Demonstrative availability note. Never presented as real stock. */
  stockNote?: string
  variantLabel?: string
  variants: StoreVariant[]
  optionGroups: OptionGroup[]
  personalization?: { label: string; placeholder: string; maxLength: number; required: boolean }
  combo?: { slots: ComboSlot[] }
  tags: string[]
  attributes?: { label: string; value: string }[]
  unit?: string
  durationMin?: number
  leadTimeDays?: number
  /** Present only for ERP-backed products: lets the demo order reuse the ERP mock order model. */
  erp?: { productId: string }
}

export interface StoreCategory {
  id: string
  name: string
  icon: CategoryIcon
}

export interface StoreCatalog {
  id: string
  label: string
  source: 'erp' | 'sample'
  categories: StoreCategory[]
  products: StoreProduct[]
}

const ICON_BY_WORD: [RegExp, CategoryIcon][] = [
  [/burg|lanche|sandu/i, 'burger'],
  [/pizza/i, 'pizza'],
  [/caf[eé]/i, 'coffee'],
  [/bebida|suco|gelad|drink/i, 'drink'],
  [/p[ãa]o|padar|salgad/i, 'bread'],
  [/bolo|doce|sobremesa|confeit/i, 'cake'],
  [/combo|kit|pacote/i, 'gift'],
  [/camis|cal[çc]a|vestido|casaco|roupa|regata/i, 'shirt'],
  [/acess[oó]r|joia|bolsa/i, 'gem'],
  [/cabelo|corte|unha|beleza|est[ée]tica|maqui/i, 'scissors'],
  [/pe[çc]a|ferrament|servi[çc]o|manuten/i, 'wrench'],
  [/rotiss|prato|refei|almo[çc]o|jantar/i, 'utensils'],
  [/hortifruti|fruta|verdura/i, 'apple'],
  [/mercearia|merc|limpeza/i, 'basket'],
]

export function iconForCategory(name: string): CategoryIcon {
  return ICON_BY_WORD.find(([re]) => re.test(name))?.[1] ?? 'package'
}

const SIZE_NAMES = /^(PP|P|M|G|GG|XG|\d{2}|pequeno|m[ée]dio|grande|300 ?ml|500 ?ml|1 ?l)$/i

/** ERP mock → storefront. Only active products published to the online channel. */
export function catalogFromErp(input: { categories: Category[]; products: Product[]; services?: ServiceOffering[]; includeServices?: boolean; combos?: ComboDefinition[] }): StoreCatalog {
  const onlineCombos = (input.combos ?? []).filter((c) => c.status === 'active' && c.channels.includes('online'))
  // A legacy combo product backed by a combo entity is shown once, as the entity.
  const replaced = new Set(onlineCombos.map((c) => c.legacyProductId).filter(Boolean))
  const products: StoreProduct[] = input.products
    .filter((p) => p.status === 'active' && p.channels.includes('online') && !replaced.has(p.id))
    .map((p) => {
      const variants = p.variants.map((v) => ({ id: v.id, label: v.name, priceCents: v.priceCents, available: v.available && (v.stock === null || v.stock > 0) }))
      const lowStock = p.variants.filter((v) => v.stock !== null).reduce((a, v) => a + (v.stock ?? 0), 0)
      const tracked = p.variants.some((v) => v.stock !== null)
      return {
        id: p.id,
        kind: p.type === 'combo' ? 'combo' : 'product',
        name: p.name,
        description: p.description,
        categoryId: p.categoryId,
        priceCents: Math.min(...p.variants.map((v) => v.priceCents)),
        image: p.image,
        available: variants.some((v) => v.available),
        stockNote: tracked && lowStock > 0 && lowStock <= 3 ? `Últimas ${lowStock} unidades (estoque do ERP de exemplo)` : undefined,
        variantLabel: variants.length > 1 ? (variants.every((v) => SIZE_NAMES.test(v.label)) ? 'Tamanho' : 'Opção') : undefined,
        variants,
        optionGroups: (p.optionGroups ?? []).map((g) => ({ ...g, options: g.options.map((o) => ({ ...o })) })),
        tags: p.tags,
        erp: { productId: p.id },
      } satisfies StoreProduct
    })
  const services: StoreProduct[] = input.includeServices
    ? (input.services ?? [])
        .filter((s) => s.active)
        .map((s) => ({ id: s.id, kind: 'service', name: s.name, description: s.description, categoryId: 'svc', priceCents: s.priceCents, image: null, available: true, variants: [], optionGroups: [], tags: [], durationMin: s.durationMin }))
    : []
  const combos = combosForStore(onlineCombos, input.products)
  const used = new Set(products.map((p) => p.categoryId))
  const categories: StoreCategory[] = input.categories.filter((c) => used.has(c.id)).map((c) => ({ id: c.id, name: c.name, icon: iconForCategory(c.name) }))
  if (combos.length) categories.push({ id: COMBO_CATEGORY, name: 'Combos', icon: 'gift' })
  if (services.length) categories.unshift({ id: 'svc', name: 'Serviços', icon: 'calendar' })
  return { id: 'erp', label: 'Seus produtos (ERP)', source: 'erp', categories, products: [...services, ...products, ...combos] }
}

export const COMBO_CATEGORY = 'combos'

/** Combo entities → storefront items with their own selector (slots), never as plain products. */
export function combosForStore(combos: ComboDefinition[], products: Product[]): StoreProduct[] {
  const byVariant = new Map<string, { product: Product; variant: Product['variants'][number] }>()
  for (const p of products) for (const v of p.variants) byVariant.set(v.id, { product: p, variant: v })
  const label = (variantId: string) => {
    const hit = byVariant.get(variantId)
    if (!hit) return 'Item'
    return hit.product.variants.length > 1 ? `${hit.product.name} ${hit.variant.name}` : hit.product.name
  }
  const sellable = (variantId: string) => {
    const hit = byVariant.get(variantId)
    return Boolean(hit && hit.product.status === 'active' && hit.variant.available && (hit.variant.stock === null || hit.variant.stock > 0))
  }
  return combos.map((c) => {
    const fixed = c.components.map((it) => `${it.quantity > 1 ? `${it.quantity}× ` : ''}${label(it.variantId)}`)
    const slots: ComboSlot[] = c.slots
      .map((s) => ({ id: s.id, label: s.label, choices: s.choices.filter((ch) => sellable(ch.variantId)).map((ch) => ({ id: ch.variantId, label: label(ch.variantId), priceCents: ch.extraCents })) }))
      .filter((s) => s.choices.length > 0)
    const available = c.components.every((it) => sellable(it.variantId)) && slots.length === c.slots.length
    return {
      id: `combo:${c.id}`,
      kind: 'combo',
      name: c.name,
      description: c.description || (fixed.length ? `Inclui ${fixed.join(', ')}.` : ''),
      categoryId: COMBO_CATEGORY,
      priceCents: c.priceCents,
      image: c.image ?? (c.legacyProductId ? (products.find((p) => p.id === c.legacyProductId)?.image ?? null) : null),
      available,
      variants: [],
      optionGroups: [],
      combo: { slots },
      tags: ['combo'],
      attributes: fixed.length ? [{ label: 'Inclui', value: fixed.join(' · ') }] : undefined,
      erp: c.legacyProductId ? { productId: c.legacyProductId } : undefined,
    } satisfies StoreProduct
  })
}
