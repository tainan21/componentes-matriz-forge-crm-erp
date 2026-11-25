import { dayKey } from '@/formatters'
import type { Customer, DashboardPeriod, ErpState, Ingredient, MetricId, Order, Product, Purchase, Recipe, Variant } from './types'

/**
 * Derived read models. Computed once per state object (WeakMap), so every screen that
 * asks for balances, totals or KPIs sees the same numbers.
 */

export interface IngredientView extends Ingredient {
  balance: number
  status: 'ok' | 'low' | 'out'
  /** Average daily consumption over the last 14 days (estimate). */
  dailyUse: number
  /** Days of coverage at current pace (estimate). `null` when there is no consumption. */
  coverageDays: number | null
  lastMovementAt: string | null
  incoming: number
}

export interface CustomerView extends Customer {
  orderCount: number
  totalCents: number
  lastOrderAt: string | null
  avgTicketCents: number
}

export interface Derived {
  orderTotal: Map<string, number>
  ingredients: IngredientView[]
  ingredientById: Map<string, IngredientView>
  productById: Map<string, Product>
  variantById: Map<string, { product: Product; variant: Variant }>
  recipeByVariant: Map<string, Recipe>
  recipeCost: Map<string, number | null>
  customers: CustomerView[]
  customerById: Map<string, CustomerView>
  memberName: Map<string, string>
  supplierName: Map<string, string>
  purchaseTotal: Map<string, number>
}

const cache = new WeakMap<ErpState, Derived>()

export function orderTotalOf(o: Pick<Order, 'items' | 'discountCents'>) {
  return o.items.reduce((a, it) => a + it.unitPriceCents * it.quantity, 0) - o.discountCents
}

export function purchaseTotalOf(p: Purchase) {
  return p.items.reduce((a, it) => a + it.unitCostCents * it.quantity, 0)
}

export function derive(state: ErpState): Derived {
  const hit = cache.get(state)
  if (hit) return hit

  const now = Date.parse(state.seededAt) > Date.now() ? Date.parse(state.seededAt) : Date.now()
  const balances = new Map<string, number>()
  const lastAt = new Map<string, string>()
  const use14 = new Map<string, number>()
  const since = now - 14 * 86400_000
  for (const m of state.movements) {
    balances.set(m.ingredientId, (balances.get(m.ingredientId) ?? 0) + m.quantity)
    if (!lastAt.has(m.ingredientId) || m.at > lastAt.get(m.ingredientId)!) lastAt.set(m.ingredientId, m.at)
    if ((m.type === 'consumption' || m.type === 'exit') && Date.parse(m.at) >= since) use14.set(m.ingredientId, (use14.get(m.ingredientId) ?? 0) - m.quantity)
  }
  const incoming = new Map<string, number>()
  for (const p of state.purchases)
    if (p.status === 'ordered' || p.status === 'partial' || p.status === 'planned')
      for (const it of p.items) incoming.set(it.ingredientId, (incoming.get(it.ingredientId) ?? 0) + (it.quantity - it.received))

  const ingredients: IngredientView[] = state.ingredients.map((i) => {
    const balance = Math.round((balances.get(i.id) ?? 0) * 1000) / 1000
    const dailyUse = (use14.get(i.id) ?? 0) / 14
    return {
      ...i,
      balance,
      status: balance <= 0 ? 'out' : balance < i.minimum ? 'low' : 'ok',
      dailyUse,
      coverageDays: dailyUse > 0 ? balance / dailyUse : null,
      lastMovementAt: lastAt.get(i.id) ?? null,
      incoming: incoming.get(i.id) ?? 0,
    }
  })
  const ingredientById = new Map(ingredients.map((i) => [i.id, i]))
  const productById = new Map(state.products.map((p) => [p.id, p]))
  const variantById = new Map<string, { product: Product; variant: Variant }>()
  for (const p of state.products) for (const v of p.variants) variantById.set(v.id, { product: p, variant: v })
  const recipeByVariant = new Map(state.recipes.map((r) => [r.variantId, r]))
  const recipeCost = new Map<string, number | null>()
  for (const [variantId, r] of recipeByVariant) {
    let total = 0
    let ok = true
    for (const it of r.items) {
      const ing = ingredientById.get(it.ingredientId)
      if (!ing) ok = false
      else total += ing.costCents * it.quantity
    }
    recipeCost.set(variantId, ok ? Math.round(total / Math.max(1, r.yield)) : null)
  }

  const orderTotal = new Map(state.orders.map((o) => [o.id, orderTotalOf(o)]))
  const stats = new Map<string, { count: number; total: number; last: string | null }>()
  for (const o of state.orders) {
    if (!o.customerId || o.status === 'canceled') continue
    const s = stats.get(o.customerId) ?? { count: 0, total: 0, last: null }
    s.count++
    if (!o.simulated) s.total += orderTotal.get(o.id) ?? 0
    if (!s.last || o.createdAt > s.last) s.last = o.createdAt
    stats.set(o.customerId, s)
  }
  const customers: CustomerView[] = state.customers
    .filter((c) => !c.mergedInto)
    .map((c) => {
      const s = stats.get(c.id) ?? { count: 0, total: 0, last: null }
      return { ...c, orderCount: s.count, totalCents: s.total, lastOrderAt: s.last, avgTicketCents: s.count ? Math.round(s.total / s.count) : 0 }
    })

  const derived: Derived = {
    orderTotal,
    ingredients,
    ingredientById,
    productById,
    variantById,
    recipeByVariant,
    recipeCost,
    customers,
    customerById: new Map(customers.map((c) => [c.id, c])),
    memberName: new Map(state.members.map((m) => [m.id, m.name])),
    supplierName: new Map(state.suppliers.map((s) => [s.id, s.name])),
    purchaseTotal: new Map(state.purchases.map((p) => [p.id, purchaseTotalOf(p)])),
  }
  cache.set(state, derived)
  return derived
}

/* ---------- Period analytics ---------- */

export function periodRange(period: DashboardPeriod, nowMs = Date.now()) {
  const days = period === 'today' ? 1 : period === '7d' ? 7 : 30
  const todayKey = dayKey(nowMs)
  const keys: string[] = []
  for (let i = days - 1; i >= 0; i--) keys.push(dayKey(nowMs - i * 86400_000))
  const prevKeys: string[] = []
  for (let i = 2 * days - 1; i >= days; i--) prevKeys.push(dayKey(nowMs - i * 86400_000))
  return { days, keys, prevKeys, todayKey }
}

export interface PeriodStats {
  salesCents: number
  orders: number
  canceled: number
  avgTicketCents: number
  marginCents: number | null
  marginRatio: number | null
  receiptsCents: number
  expensesCents: number
  newCustomers: number
  simulatedOrders: number
  simulatedCents: number
  byDay: { key: string; sales: number; orders: number }[]
  byChannel: Record<string, number>
  topProducts: { productId: string; quantity: number; revenue: number }[]
}

export function periodStats(state: ErpState, keys: string[], includeSimulations = false): PeriodStats {
  const d = derive(state)
  const set = new Set(keys)
  const byDay = new Map(keys.map((k) => [k, { key: k, sales: 0, orders: 0 }]))
  const byChannel: Record<string, number> = {}
  const top = new Map<string, { productId: string; quantity: number; revenue: number }>()
  let sales = 0
  let orders = 0
  let canceled = 0
  let cost = 0
  let costKnown = true
  let simulatedOrders = 0
  let simulatedCents = 0
  for (const o of state.orders) {
    const k = dayKey(o.createdAt)
    if (!set.has(k)) continue
    if (o.status === 'canceled') {
      canceled++
      continue
    }
    const total = d.orderTotal.get(o.id) ?? 0
    if (o.simulated) {
      simulatedOrders++
      simulatedCents += total
      if (!includeSimulations) continue
    }
    if (o.payment.status === 'refunded') continue
    orders++
    sales += total
    byChannel[o.channel] = (byChannel[o.channel] ?? 0) + total
    const day = byDay.get(k)!
    day.sales += total
    day.orders += 1
    for (const it of o.items) {
      const t = top.get(it.productId) ?? { productId: it.productId, quantity: 0, revenue: 0 }
      t.quantity += it.quantity
      t.revenue += it.quantity * it.unitPriceCents
      top.set(it.productId, t)
      const c = d.recipeCost.get(it.variantId)
      const product = d.productById.get(it.productId)
      if (c === undefined || c === null) {
        if (product?.type !== 'resale') costKnown = false
      } else cost += c * it.quantity
    }
  }
  let receipts = 0
  let expenses = 0
  for (const f of state.finance) {
    if (f.status !== 'confirmed' || !f.paymentDate || !set.has(dayKey(f.paymentDate))) continue
    if (f.kind === 'receipt' || f.kind === 'other_income') receipts += f.amountCents
    else expenses += f.amountCents
  }
  const newCustomers = state.customers.filter((c) => !c.mergedInto && set.has(dayKey(c.createdAt))).length
  return {
    salesCents: sales,
    orders,
    canceled,
    avgTicketCents: orders ? Math.round(sales / orders) : 0,
    marginCents: costKnown && sales ? sales - cost : sales ? sales - cost : null,
    marginRatio: sales ? (sales - cost) / sales : null,
    receiptsCents: receipts,
    expensesCents: expenses,
    newCustomers,
    simulatedOrders,
    simulatedCents,
    byDay: [...byDay.values()],
    byChannel,
    topProducts: [...top.values()].sort((a, b) => b.revenue - a.revenue),
  }
}

export const deltaPct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null)

export function operationalQueue(state: ErpState) {
  const open = state.orders.filter((o) => ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status))
  return {
    pending: open.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
    preparing: open.filter((o) => o.status === 'preparing'),
    ready: open.filter((o) => o.status === 'ready'),
  }
}

export function metricValue(id: MetricId, state: ErpState, cur: PeriodStats) {
  const d = derive(state)
  const q = operationalQueue(state)
  switch (id) {
    case 'sales_confirmed':
      return cur.salesCents
    case 'orders_count':
      return cur.orders
    case 'avg_ticket':
      return cur.avgTicketCents
    case 'margin_estimated':
      return cur.marginCents
    case 'products_active':
      return state.products.filter((p) => p.status === 'active').length
    case 'stock_critical':
      return d.ingredients.filter((i) => i.status !== 'ok').length
    case 'purchases_pending':
      return state.purchases.filter((p) => ['planned', 'ordered', 'partial', 'draft'].includes(p.status)).length
    case 'customers_new':
      return cur.newCustomers
    case 'receipts_confirmed':
      return cur.receiptsCents
    case 'expenses_confirmed':
      return cur.expensesCents
    case 'cancel_rate':
      return cur.orders + cur.canceled ? cur.canceled / (cur.orders + cur.canceled) : null
    case 'in_kitchen':
      return q.preparing.length + q.pending.length
  }
}

export function customerLabel(o: Order, d: Derived) {
  return o.customerId ? (d.customerById.get(o.customerId)?.name ?? o.customerName ?? 'Cliente') : (o.customerName ?? 'Balcão · sem identificação')
}

export function itemLabel(it: { productId: string; variantId: string }, d: Derived) {
  const pv = d.variantById.get(it.variantId)
  if (!pv) return 'Item removido'
  return pv.product.variants.length > 1 ? `${pv.product.name} · ${pv.variant.name}` : pv.product.name
}
