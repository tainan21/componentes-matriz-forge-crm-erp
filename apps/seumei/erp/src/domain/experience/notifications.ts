import type { AppNotification } from '@/mocks/types'
import type { Capability, ResolvedExperience } from './capabilities'

/** Area of each notification kind. `null` = transversal (equipe, sistema, integrações). */
export const NOTIFICATION_AREA: Record<AppNotification['kind'], Capability | null> = {
  stock: 'stock.inventory',
  order: 'sales.orders',
  purchase: 'stock.purchasing',
  finance: 'finance.entries',
  crm: 'crm.relationships',
  production: 'food.production',
  agenda: 'services.appointments',
  delivery: 'fulfillment.delivery',
  team: null,
  system: null,
  integrations: null,
}

/** Kinds the company can receive now — used by preferences and filters. */
export function availableNotificationKinds(x: ResolvedExperience): AppNotification['kind'][] {
  return (Object.keys(NOTIFICATION_AREA) as AppNotification['kind'][]).filter((k) => {
    const c = NOTIFICATION_AREA[k]
    return c === null || x.has(c)
  })
}

export function isFromDisabledArea(n: Pick<AppNotification, 'kind'>, x: ResolvedExperience): boolean {
  const c = NOTIFICATION_AREA[n.kind]
  return c !== null && !x.has(c)
}

/** A disabled area disappears from notifications; records stay stored and return on reactivation. */
export function visibleNotifications<T extends Pick<AppNotification, 'kind'>>(list: readonly T[], x: ResolvedExperience): T[] {
  return list.filter((n) => !isFromDisabledArea(n, x))
}
