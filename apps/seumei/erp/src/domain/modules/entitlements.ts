import type { PlanId } from '@/domain/billing/plans'

/**
 * Entitlements — what the company has the right to use (plan + contracted add-ons).
 * Separate from module state (company choice) and from permissions (member).
 * Plan limits (products, users, domain) stay in `billing/plans.ts`.
 */

export type EntitlementId = 'modules.base' | 'addon.ai'

export const ENTITLEMENT_LABELS: Record<EntitlementId, string> = {
  'modules.base': 'Módulos escolhidos no onboarding',
  'addon.ai': 'Assistente SeuMei (adicional)',
}

/** Every plan includes the modules chosen in onboarding (current commercial promise). Add-ons are never part of a plan. */
const PLAN_ENTITLEMENTS: Record<PlanId, EntitlementId[]> = {
  FREE: ['modules.base'],
  ESSENTIAL: ['modules.base'],
  PRO: ['modules.base'],
}

const ADDON_ENTITLEMENTS = new Set<EntitlementId>(['addon.ai'])

export function isEntitlementId(value: string): value is EntitlementId {
  return value === 'modules.base' || ADDON_ENTITLEMENTS.has(value as EntitlementId)
}

/** Effective entitlements: plan in effect + contracted add-ons. Unknown add-on IDs are ignored, never granted. */
export function entitlementsFor(planId: PlanId, addons: readonly string[] = []): EntitlementId[] {
  const out = new Set<EntitlementId>(PLAN_ENTITLEMENTS[planId] ?? PLAN_ENTITLEMENTS.FREE)
  for (const a of addons) if (isEntitlementId(a) && ADDON_ENTITLEMENTS.has(a)) out.add(a)
  return [...out]
}

export const DEFAULT_ENTITLEMENTS: readonly EntitlementId[] = PLAN_ENTITLEMENTS.FREE
