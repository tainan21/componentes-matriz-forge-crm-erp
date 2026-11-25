/**
 * Pricing math (features `markup` of the catalog module). Pure, in cents.
 *
 *  · margin (on price)       = (price − cost) / price
 *  · markup (multiplier)     = price / cost
 *  · contribution margin     = price − cost − variable selling costs (card/app fees % of price)
 */

export interface PriceBreakdown {
  price: number
  cost: number
  /** Variable selling costs in cents (fees as % of price). */
  fees: number
  /** price − cost − fees */
  contribution: number
  /** contribution / price (0..1), null when price is 0. */
  contributionRatio: number | null
  /** (price − cost) / price, null when price is 0. */
  grossMargin: number | null
  /** price / cost, null when cost is 0 (unknown or free). */
  markup: number | null
}

export function breakdown(price: number, cost: number, feeRate = 0): PriceBreakdown {
  const fees = Math.round(price * Math.max(0, feeRate))
  const contribution = price - cost - fees
  return {
    price,
    cost,
    fees,
    contribution,
    contributionRatio: price > 0 ? contribution / price : null,
    grossMargin: price > 0 ? (price - cost) / price : null,
    markup: cost > 0 ? price / cost : null,
  }
}

/** Price that reaches a target contribution ratio after fees. Null when unreachable (target + fees ≥ 100%). */
export function priceForContribution(cost: number, target: number, feeRate = 0): number | null {
  const denom = 1 - target - Math.max(0, feeRate)
  if (denom <= 0) return null
  return ceilCents(cost / denom)
}

/** Ceil to the cent, ignoring float noise (0.2 + 0.05 style errors must not add a cent). */
const ceilCents = (v: number) => Math.ceil(Math.round(v * 1e6) / 1e6)

export const priceForMarkup = (cost: number, markup: number) => ceilCents(cost * Math.max(0, markup))

/* ---------- Combos ---------- */

export interface ComboComponent {
  variantId: string
  quantity: number
}

/**
 * Cost of a combo from its components. A combo without components, or with any component whose
 * cost is unknown, has an unknown cost (null) — never a fake near-zero cost that shows a 99% margin.
 */
export function comboCost(components: ComboComponent[], costOf: (variantId: string) => number | null | undefined): { cents: number | null; missing: string[] } {
  if (components.length === 0) return { cents: null, missing: [] }
  let total = 0
  const missing: string[] = []
  for (const c of components) {
    const unit = costOf(c.variantId)
    if (typeof unit !== 'number') missing.push(c.variantId)
    else total += unit * Math.max(0, c.quantity)
  }
  return { cents: missing.length ? null : Math.round(total), missing }
}

/** What the components would cost bought separately (to show the customer's saving). */
export function comboListPrice(components: ComboComponent[], priceOf: (variantId: string) => number | null | undefined): number | null {
  if (components.length === 0) return null
  let total = 0
  for (const c of components) {
    const p = priceOf(c.variantId)
    if (typeof p !== 'number') return null
    total += p * Math.max(0, c.quantity)
  }
  return total
}
