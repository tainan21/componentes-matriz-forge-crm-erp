import type { Capability, ResolvedExperience } from '@/domain/experience/capabilities'
import type { BusinessType, ModuleKey } from '@/domain/onboarding/contracts'
import type { DashboardSection, MetricId } from '@/mocks/types'

const PRIORITY: Record<BusinessType | 'DEFAULT', ModuleKey[]> = {
  FOOD: ['orders', 'stock', 'restaurant', 'finance', 'store', 'catalog', 'customers'],
  SERVICES: ['customers', 'orders', 'finance', 'catalog', 'store', 'stock', 'restaurant'],
  RETAIL: ['catalog', 'orders', 'stock', 'customers', 'finance', 'store', 'restaurant'],
  OTHER: ['catalog', 'customers', 'finance', 'orders', 'stock', 'store', 'restaurant'],
  DEFAULT: ['catalog', 'orders', 'stock', 'restaurant', 'customers', 'finance', 'store'],
}

/** Only selected modules, ordered by what matters first for this kind of business. */
export function dashboardModules(businessType: BusinessType | null, modules: ModuleKey[]): ModuleKey[] {
  return PRIORITY[businessType ?? 'DEFAULT'].filter((m) => modules.includes(m))
}

/** Capability each metric reads from. An unavailable metric never renders a fake zero. */
export const METRIC_REQUIRES: Record<MetricId, Capability> = {
  sales_confirmed: 'sales.orders',
  orders_count: 'sales.orders',
  avg_ticket: 'sales.orders',
  cancel_rate: 'sales.orders',
  margin_estimated: 'food.recipes',
  products_active: 'catalog.products',
  stock_critical: 'stock.inventory',
  purchases_pending: 'stock.purchasing',
  customers_new: 'crm.relationships',
  receipts_confirmed: 'finance.entries',
  expenses_confirmed: 'finance.entries',
  in_kitchen: 'food.kitchen',
}

export const SECTION_REQUIRES: Partial<Record<DashboardSection, Capability>> = {
  queue: 'sales.orders',
  stock: 'stock.inventory',
  top_products: 'sales.orders',
  channels: 'sales.orders',
  finance: 'finance.entries',
}

export const metricAvailable = (id: MetricId, x: ResolvedExperience) => x.has(METRIC_REQUIRES[id])
export const sectionAvailable = (s: DashboardSection, x: ResolvedExperience) => {
  const req = SECTION_REQUIRES[s]
  return !req || x.has(req)
}

/**
 * Suggested KPI preset for a profile: the four first available metrics in priority order.
 * Used when the owner asks for a recommended set; saved preferences are never overwritten.
 */
export function recommendedKpis(x: ResolvedExperience): MetricId[] {
  const services = x.profile.businessType === 'SERVICES'
  const order: MetricId[] = services
    ? ['receipts_confirmed', 'orders_count', 'customers_new', 'avg_ticket', 'expenses_confirmed', 'products_active']
    : x.has('food.kitchen')
      ? ['sales_confirmed', 'orders_count', 'in_kitchen', 'stock_critical', 'margin_estimated', 'avg_ticket']
      : ['sales_confirmed', 'avg_ticket', 'stock_critical', 'products_active', 'purchases_pending', 'customers_new', 'receipts_confirmed', 'expenses_confirmed']
  const picked = order.filter((m) => metricAvailable(m, x))
  const fallback = (Object.keys(METRIC_REQUIRES) as MetricId[]).filter((m) => metricAvailable(m, x) && !picked.includes(m))
  return [...picked, ...fallback].slice(0, 4)
}
