import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { unifyLegacyIntegrations } from '@/domain/apps/connectors'
import type { ErpState } from './types'

/**
 * Tolerant, idempotent upgrades applied every time a saved state is loaded (same schema version).
 * Each step checks its own marker, so a state upgraded in another tab is never upgraded twice and a
 * choice the person made afterwards (e.g. disconnecting a migrated connector) is never undone.
 */
export function upgradeErpState(state: ErpState, nowIso: string): ErpState {
  let next = state
  if (!next.integrationsUnifiedAt) {
    next = {
      ...next,
      connectedApps: unifyLegacyIntegrations(next.integrations, sanitizeConnectedApps(next.connectedApps)),
      integrationsUnifiedAt: nowIso,
    }
  }
  return next
}
