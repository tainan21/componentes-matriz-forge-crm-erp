import type { ResolvedConnectors } from '@/domain/apps/connectors'
import type { AppEntry } from '@/domain/apps/registry'
import type { ModuleState, ResolvedExperience } from '@/domain/experience/capabilities'
import { MODULE_REGISTRY, type ModuleDefinition, type ModuleId } from '@/domain/modules/registry'
import type { ModuleKey } from '@/domain/onboarding/contracts'

/**
 * Composition indicators — how much of the *available* catalog the company has switched on.
 *
 * Rules (see docs/DIAGNOSTICO.md → Composição):
 *  - Activation is structure, not usage. Nothing here reads telemetry; `activity` is always
 *    `unavailable` until a real event source exists.
 *  - Modules, connectors and apps are different units and are never summed into one percent.
 *  - Denominators exclude what the company cannot have now: planned, not applicable to the
 *    profile and not entitled by the plan. A zero denominator yields `percent: null` (neutral UI).
 *  - Every input comes from the single resolvers (`resolveExperience`, `resolveConnectors`,
 *    `resolveApps`). This module only counts.
 */

export interface Ratio {
  numerator: number
  denominator: number
  /** 0–100, rounded. Null when the denominator is zero: show a neutral state, never 0% or NaN. */
  percent: number | null
}

export function ratio(numerator: number, denominator: number): Ratio {
  const n = Math.max(0, Math.min(numerator, denominator))
  return { numerator: n, denominator, percent: denominator > 0 ? Math.round((n / denominator) * 100) : null }
}

/** States that remove a module from the denominator: the company cannot switch it on today. */
export const EXCLUDED_STATES: readonly ModuleState[] = ['planned', 'not-applicable', 'not-entitled']

export function isEligible(state: ModuleState): boolean {
  return !EXCLUDED_STATES.includes(state)
}

export interface ModuleEntry {
  def: ModuleDefinition
  state: ModuleState
  recommended: boolean
}

export interface ModuleComposition {
  /** Active / eligible in the catalog of this version. */
  overall: Ratio
  /** Recommended-and-eligible active / recommended-and-eligible. */
  profile: Ratio
  entries: ModuleEntry[]
  active: ModuleEntry[]
  /** Eligible, not active, recommended by the existing profile rules. */
  recommendedToAdd: ModuleEntry[]
  /** Eligible, not active, not recommended. */
  others: ModuleEntry[]
  /** Out of the denominator, listed for transparency. */
  excluded: ModuleEntry[]
  /** Active modules paused by a dependency (subset of entries with state `dependency`). */
  blocked: ModuleEntry[]
}

/** A module is "recommended" when the existing recommender picked one of its onboarding keys. */
export function isRecommended(def: ModuleDefinition, recommended: readonly ModuleKey[]): boolean {
  if (def.kind === 'base' && def.legacyModules.length === 0) return false
  const keys = def.toggleKey ? [def.toggleKey, ...def.legacyModules] : def.legacyModules
  return keys.some((k) => (recommended as readonly string[]).includes(k))
}

export function moduleComposition(experience: Pick<ResolvedExperience, 'moduleStatus'>, recommended: readonly ModuleKey[]): ModuleComposition {
  const entries: ModuleEntry[] = MODULE_REGISTRY.map((def) => ({ def, state: experience.moduleStatus(def.id).state, recommended: isRecommended(def, recommended) }))
  const eligible = entries.filter((e) => isEligible(e.state))
  const active = eligible.filter((e) => e.state === 'active')
  const recEligible = eligible.filter((e) => e.recommended)
  return {
    overall: ratio(active.length, eligible.length),
    profile: ratio(recEligible.filter((e) => e.state === 'active').length, recEligible.length),
    entries,
    active,
    recommendedToAdd: eligible.filter((e) => e.state !== 'active' && e.recommended),
    others: eligible.filter((e) => e.state !== 'active' && !e.recommended),
    excluded: entries.filter((e) => !isEligible(e.state)),
    blocked: entries.filter((e) => e.state === 'dependency'),
  }
}

export interface ConnectorComposition {
  /** Installed (connected) / catalog offered in this version. */
  connected: Ratio
  operating: number
  paused: number
  attention: number
}

export function connectorComposition(connectors: Pick<ResolvedConnectors, 'all' | 'installed'>): ConnectorComposition {
  const installed = connectors.installed
  return {
    connected: ratio(installed.length, connectors.all.length),
    operating: installed.filter((c) => c.state === 'operating').length,
    paused: installed.filter((c) => c.state === 'paused').length,
    attention: installed.filter((c) => c.state === 'error' || c.state === 'needs-setup').length,
  }
}

export interface AppComposition {
  /** Installed and accessible / catalog apps this member is allowed to use. */
  accessible: Ratio
  blockedByPermission: number
}

/**
 * `installed` comes from `resolveApps` (only installed apps). `catalogSize` is the full app catalog;
 * apps blocked by permission leave both numerator and denominator.
 */
export function appComposition(installed: readonly Pick<AppEntry, 'status'>[], catalogSize: number): AppComposition {
  const blocked = installed.filter((a) => a.status === 'no_permission').length
  return { accessible: ratio(installed.length - blocked, catalogSize - blocked), blockedByPermission: blocked }
}

/** Real usage needs an event source. Until then the UI must say so instead of inventing numbers. */
export type ActivityMeasure = { kind: 'unavailable'; reason: string }

export const ACTIVITY: ActivityMeasure = { kind: 'unavailable', reason: 'Medição de atividade ainda não disponível nesta versão.' }

export interface CompositionSummary {
  modules: ModuleComposition
  connectors: ConnectorComposition
  apps: AppComposition
  activity: ActivityMeasure
}

/** Plain-language label for a ratio. Never pressures: optional modules are possibilities. */
export function describeOverall(r: Ratio): string {
  return r.percent === null ? 'Nenhum módulo disponível para ativar' : `${r.numerator} de ${r.denominator} módulos ativos`
}

export function describeProfile(r: Ratio): string {
  if (r.percent === null) return 'Não há recomendações adicionais para este perfil'
  if (r.numerator === r.denominator) return 'Composição recomendada coberta'
  return `${r.numerator} de ${r.denominator} recomendados ativos`
}

export type { ModuleId }
