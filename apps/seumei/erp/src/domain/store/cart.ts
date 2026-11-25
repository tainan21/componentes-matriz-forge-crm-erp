import type { StoreProduct } from './catalog'

/**
 * Local, demonstrative cart math. Prices are always recomputed from the catalog (never trusted
 * from the UI) and quantities are capped. This is NOT a commercial engine: the real checkout,
 * coupons and campaigns will be validated server-side when the backend exists.
 */

export const MAX_LINE_QTY = 99
export const MAX_CART_ITEMS = 300

export interface CartSelection {
  variantId?: string
  /** groupId → chosen option ids. */
  options: Record<string, string[]>
  /** slotId → chosen option id. */
  combo: Record<string, string>
  personalization?: string
  notes?: string
}

export interface CartLineDetail {
  label: string
  value: string
  priceCents: number
}

export interface CartLine {
  key: string
  productId: string
  name: string
  kind: StoreProduct['kind']
  categoryId: string
  variantId?: string
  variantLabel?: string
  details: CartLineDetail[]
  notes?: string
  quantity: number
  unitPriceCents: number
  erpProductId?: string
}

export const emptySelection = (): CartSelection => ({ options: {}, combo: {} })

export function defaultSelection(p: StoreProduct): CartSelection {
  const sel = emptySelection()
  const firstAvailable = p.variants.find((v) => v.available)
  if (p.variants.length === 1 || (firstAvailable && p.variantLabel)) sel.variantId = firstAvailable?.id
  for (const slot of p.combo?.slots ?? []) if (slot.choices[0]) sel.combo[slot.id] = slot.choices[0].id
  for (const g of p.optionGroups) if (g.min === 1 && g.max === 1 && g.options[0]) sel.options[g.id] = [g.options[0].id]
  return sel
}

/** True when the product can go straight to the cart without opening the detail sheet. */
export function isQuickAdd(p: StoreProduct): boolean {
  return p.available && p.variants.length <= 1 && p.optionGroups.length === 0 && !p.combo && !p.personalization && p.priceCents > 0 && p.kind !== 'service'
}

export function validateSelection(p: StoreProduct, sel: CartSelection): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!p.available) errors.product = 'Indisponível no momento.'
  if (p.variants.length > 0) {
    const v = p.variants.find((x) => x.id === sel.variantId)
    if (!v) errors.variant = `Escolha ${(p.variantLabel ?? 'uma opção').toLowerCase()}.`
    else if (!v.available) errors.variant = `${v.label} está esgotado.`
  }
  for (const g of p.optionGroups) {
    const chosen = (sel.options[g.id] ?? []).filter((id) => g.options.some((o) => o.id === id))
    if (chosen.length < g.min) errors[`group:${g.id}`] = g.min === 1 ? `Escolha ${g.label.toLowerCase()}.` : `Escolha pelo menos ${g.min}.`
    if (chosen.length > g.max) errors[`group:${g.id}`] = `Escolha até ${g.max}.`
  }
  for (const slot of p.combo?.slots ?? []) if (!slot.choices.some((c) => c.id === sel.combo[slot.id])) errors[`slot:${slot.id}`] = `Escolha ${slot.label.toLowerCase()}.`
  const text = (sel.personalization ?? '').trim()
  if (p.personalization) {
    if (p.personalization.required && !text) errors.personalization = `Preencha “${p.personalization.label}”.`
    if (text.length > p.personalization.maxLength) errors.personalization = `Use até ${p.personalization.maxLength} caracteres.`
  }
  if ((sel.notes ?? '').length > 140) errors.notes = 'Use até 140 caracteres.'
  return errors
}

export function describeSelection(p: StoreProduct, sel: CartSelection): { unitPriceCents: number; details: CartLineDetail[]; variantLabel?: string } {
  const variant = p.variants.find((v) => v.id === sel.variantId)
  let unit = variant ? variant.priceCents : p.priceCents
  const details: CartLineDetail[] = []
  for (const slot of p.combo?.slots ?? []) {
    const c = slot.choices.find((x) => x.id === sel.combo[slot.id])
    if (c) {
      unit += c.priceCents
      details.push({ label: slot.label, value: c.label, priceCents: c.priceCents })
    }
  }
  for (const g of p.optionGroups) {
    const chosen = g.options.filter((o) => (sel.options[g.id] ?? []).includes(o.id))
    for (const c of chosen) unit += c.priceCents
    if (chosen.length) details.push({ label: g.label, value: chosen.map((c) => c.label).join(', '), priceCents: chosen.reduce((a, c) => a + c.priceCents, 0) })
  }
  const text = (sel.personalization ?? '').trim()
  if (p.personalization && text) details.push({ label: p.personalization.label, value: `“${text}”`, priceCents: 0 })
  return { unitPriceCents: Math.max(0, unit), details, variantLabel: variant && p.variants.length > 1 ? variant.label : undefined }
}

function keyFor(p: StoreProduct, sel: CartSelection): string {
  const opts = Object.keys(sel.options)
    .sort()
    .map((k) => `${k}=${[...(sel.options[k] ?? [])].sort().join('+')}`)
  const combo = Object.keys(sel.combo)
    .sort()
    .map((k) => `${k}=${sel.combo[k]}`)
  return [p.id, sel.variantId ?? '', ...opts, ...combo, (sel.personalization ?? '').trim(), (sel.notes ?? '').trim()].join('|')
}

export function buildLine(p: StoreProduct, sel: CartSelection, quantity = 1): CartLine {
  const { unitPriceCents, details, variantLabel } = describeSelection(p, sel)
  return {
    key: keyFor(p, sel),
    productId: p.id,
    name: p.name,
    kind: p.kind,
    categoryId: p.categoryId,
    variantId: sel.variantId,
    variantLabel,
    details,
    notes: sel.notes?.trim() || undefined,
    quantity: clampQty(quantity),
    unitPriceCents,
    erpProductId: p.erp?.productId,
  }
}

const clampQty = (q: number) => Math.max(1, Math.min(MAX_LINE_QTY, Math.floor(Number.isFinite(q) ? q : 1)))
export const itemCount = (lines: CartLine[]) => lines.reduce((a, l) => a + l.quantity, 0)

/** Same configuration merges into one line. Respects per-line and per-cart caps. */
export function addToCart(lines: CartLine[], line: CartLine): { lines: CartLine[]; capped: boolean } {
  const room = MAX_CART_ITEMS - itemCount(lines)
  if (room <= 0) return { lines, capped: true }
  const existing = lines.find((l) => l.key === line.key)
  if (existing) {
    const q = Math.min(MAX_LINE_QTY, existing.quantity + Math.min(line.quantity, room))
    return { lines: lines.map((l) => (l.key === line.key ? { ...l, quantity: q } : l)), capped: q < existing.quantity + line.quantity }
  }
  const q = Math.min(line.quantity, room)
  return { lines: [...lines, { ...line, quantity: q }], capped: q < line.quantity }
}

export function setQuantity(lines: CartLine[], key: string, quantity: number): CartLine[] {
  if (quantity <= 0) return lines.filter((l) => l.key !== key)
  const others = itemCount(lines.filter((l) => l.key !== key))
  const q = Math.min(clampQty(quantity), MAX_CART_ITEMS - others)
  return lines.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, q) } : l))
}

/* ---------- Coupons (demonstrative) ---------- */

export interface Coupon {
  code: string
  label: string
  kind: 'percent' | 'fixed'
  /** percent: 1–90. fixed: cents. */
  value: number
  minSubtotalCents: number
  /** Restrict to categories (ids of the catalog in use). Empty/undefined = whole cart. */
  categoryIds?: string[]
  /** Restrict to combos only. */
  combosOnly?: boolean
}

export type CouponResult = { ok: true; coupon: Coupon; discountCents: number; eligibleCents: number } | { ok: false; reason: string }

export const subtotal = (lines: CartLine[]) => lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0)

export function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export function evaluateCoupon(code: string, coupons: Coupon[], lines: CartLine[]): CouponResult {
  const c = coupons.find((x) => normalizeCode(x.code) === normalizeCode(code))
  if (!normalizeCode(code)) return { ok: false, reason: 'Digite um código.' }
  if (!c) return { ok: false, reason: 'Cupom não encontrado.' }
  const sub = subtotal(lines)
  if (sub < c.minSubtotalCents) return { ok: false, reason: `Vale a partir de ${(c.minSubtotalCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` }
  const eligible = lines.filter((l) => (!c.categoryIds?.length || c.categoryIds.includes(l.categoryId)) && (!c.combosOnly || l.kind === 'combo'))
  const eligibleCents = subtotal(eligible)
  if (eligibleCents <= 0) return { ok: false, reason: c.combosOnly ? 'Vale só para combos.' : 'Nenhum item do carrinho participa deste cupom.' }
  const raw = c.kind === 'percent' ? Math.round((eligibleCents * Math.max(1, Math.min(90, c.value))) / 100) : Math.max(0, c.value)
  return { ok: true, coupon: c, discountCents: Math.min(raw, eligibleCents), eligibleCents }
}

export interface CartTotals {
  items: number
  subtotalCents: number
  discountCents: number
  feeCents: number
  totalCents: number
}

export function cartTotals(lines: CartLine[], opts: { coupon?: CouponResult | null; feeCents?: number } = {}): CartTotals {
  const sub = subtotal(lines)
  const discount = opts.coupon?.ok ? Math.min(opts.coupon.discountCents, sub) : 0
  const fee = Math.max(0, opts.feeCents ?? 0)
  return { items: itemCount(lines), subtotalCents: sub, discountCents: discount, feeCents: fee, totalCents: Math.max(0, sub - discount + fee) }
}
