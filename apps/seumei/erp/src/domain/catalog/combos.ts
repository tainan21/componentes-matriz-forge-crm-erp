/**
 * Combos as their own entity (feature `combos` of the storefront/catalog). Pure helpers:
 * input sanitizing, cost and saving, legacy link and the storefront view.
 *
 * Products of type 'combo' that already exist keep selling as before (contract preserved). A
 * ComboDefinition can point to one of them (`legacyProductId`) to add its composition.
 */

import type { ComboDefinition, Product, Variant } from '@/mocks/types'
import { type ComboComponent, comboCost, comboListPrice } from './pricing'

export type ComboInput = Pick<ComboDefinition, 'name' | 'description' | 'priceCents' | 'components' | 'slots' | 'channels' | 'status' | 'legacyProductId' | 'image'>

export const MAX_COMBO_ITEMS = 12
const clampQty = (q: number) => Math.min(20, Math.max(1, Math.round(Number.isFinite(q) ? q : 1)))

export function sanitizeCombo(input: ComboInput): ComboInput {
  const seen = new Set<string>()
  const components = input.components
    .filter((c) => c.variantId && !seen.has(c.variantId) && seen.add(c.variantId))
    .slice(0, MAX_COMBO_ITEMS)
    .map((c) => ({ variantId: c.variantId, quantity: clampQty(c.quantity) }))
  const slots = input.slots
    .map((s) => ({ id: s.id, label: s.label.trim().slice(0, 40) || 'Escolha', choices: s.choices.filter((c) => c.variantId).map((c) => ({ variantId: c.variantId, extraCents: Math.max(0, Math.round(c.extraCents)) })) }))
    .filter((s) => s.choices.length > 0)
    .slice(0, 6)
  return {
    name: input.name.trim().slice(0, 80),
    description: input.description.trim().slice(0, 240),
    priceCents: Math.max(0, Math.round(input.priceCents)),
    components,
    slots,
    channels: input.channels.filter((c) => c === 'counter' || c === 'online'),
    status: input.status,
    legacyProductId: input.legacyProductId,
    image: input.image,
  }
}

export type ComboErrors = Partial<Record<'name' | 'price' | 'items' | 'channels', string>>

export function validateCombo(input: ComboInput): ComboErrors {
  const e: ComboErrors = {}
  if (input.name.trim().length < 2) e.name = 'Dê um nome com pelo menos 2 letras.'
  if (!(input.priceCents > 0)) e.price = 'Preço maior que zero.'
  if (input.components.length + input.slots.length === 0) e.items = 'Inclua pelo menos um item ou uma escolha.'
  if (input.channels.length === 0) e.channels = 'Escolha pelo menos um canal.'
  return e
}

type VariantLookup = (variantId: string) => { product: Product; variant: Variant } | undefined

/**
 * Cost of the combo: fixed components plus the most expensive choice of each slot (worst case,
 * so the margin shown is never optimistic). Unknown when any piece has no cost.
 */
export function comboCostOf(c: Pick<ComboDefinition, 'components' | 'slots'>, costOf: (variantId: string) => number | null | undefined): { cents: number | null; missing: string[] } {
  const fixed = comboCost(c.components, costOf)
  const missing = [...fixed.missing]
  let total = fixed.cents ?? 0
  if (c.components.length === 0 && c.slots.length === 0) return { cents: null, missing }
  for (const s of c.slots) {
    let worst: number | null = null
    for (const ch of s.choices) {
      const unit = costOf(ch.variantId)
      if (typeof unit !== 'number') {
        missing.push(ch.variantId)
        continue
      }
      worst = Math.max(worst ?? 0, unit)
    }
    total += worst ?? 0
  }
  return { cents: missing.length ? null : Math.round(total), missing }
}

/** Price of the same items bought one by one (cheapest choice per slot). */
export function comboSeparatePrice(c: Pick<ComboDefinition, 'components' | 'slots'>, lookup: VariantLookup): number | null {
  const fixed = c.components.length ? comboListPrice(c.components, (id) => lookup(id)?.variant.priceCents) : 0
  if (fixed === null) return null
  let total = fixed
  for (const s of c.slots) {
    const prices = s.choices.map((ch) => lookup(ch.variantId)?.variant.priceCents).filter((p): p is number => typeof p === 'number')
    if (prices.length === 0) return null
    total += Math.min(...prices)
  }
  return total
}

export function variantLabel(lookup: VariantLookup, variantId: string): string {
  const hit = lookup(variantId)
  if (!hit) return 'Item removido'
  return hit.product.variants.length > 1 ? `${hit.product.name} · ${hit.variant.name}` : hit.product.name
}

/** Legacy combo products without an entity describing them yet. */
export function legacyCombosWithoutDefinition(products: Product[], combos: ComboDefinition[]): Product[] {
  const linked = new Set(combos.map((c) => c.legacyProductId).filter(Boolean))
  return products.filter((p) => p.type === 'combo' && p.status !== 'archived' && !linked.has(p.id))
}

/** Known compositions of the demo packs' legacy combos (used by the seed and by "Sugerir"). */
export const KNOWN_LEGACY_COMBOS: Record<string, ComboComponent[]> = {
  prd_combo_manha: [
    { variantId: 'var_coado_p', quantity: 1 },
    { variantId: 'var_chapa', quantity: 1 },
  ],
  prd_combo_domingo: [
    { variantId: 'var_frango_int', quantity: 1 },
    { variantId: 'var_batata', quantity: 1 },
    { variantId: 'var_farofa', quantity: 1 },
  ],
}

/** Demo seed: one entity per legacy combo whose composition is known and whose items exist. */
export function seedCombos(products: Product[]): ComboDefinition[] {
  const variantIds = new Set(products.flatMap((p) => p.variants.map((v) => v.id)))
  return products
    .filter((p) => p.type === 'combo' && KNOWN_LEGACY_COMBOS[p.id]?.every((c) => variantIds.has(c.variantId)))
    .map((p) => ({
      id: `cmb_${p.id.replace(/^prd_/, '')}`,
      name: p.name,
      description: p.description,
      priceCents: Math.min(...p.variants.map((v) => v.priceCents)),
      components: KNOWN_LEGACY_COMBOS[p.id],
      slots: [],
      channels: [...p.channels],
      status: p.status === 'archived' ? 'archived' : 'active',
      legacyProductId: p.id,
      image: p.image,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }))
}
