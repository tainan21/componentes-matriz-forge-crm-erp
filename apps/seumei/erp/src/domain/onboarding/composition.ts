import { APP_CATALOG, installedApps } from '@/domain/apps/installed'
import type { CompanySetup, CompositionRevision, CompositionState, OnboardingSnapshot } from './contracts'
import { MODULES } from './copy'
import { integrationById } from './integrations'

/**
 * Versioned composition: every change made after the onboarding (install/remove an app, add a
 * module, change integrations) is recorded with what it was before and after. Undo is a new
 * revision that restores `before`, so the log only grows and is never rewritten.
 *
 * Pure: shared by the server (records/undoes) and the client (previews before saving).
 */

export const COMPOSITION_LOG_LIMIT = 10

export interface CompositionDiff {
  modulesAdded: CompositionState['modules']
  modulesRemoved: CompositionState['modules']
  appsAdded: CompositionState['apps']
  appsRemoved: CompositionState['apps']
  integrationsAdded: string[]
  integrationsRemoved: string[]
}

export function compositionOf(setup: Pick<CompanySetup, 'modules' | 'apps' | 'integrations'>): CompositionState {
  return { modules: [...setup.modules], apps: installedApps(setup), integrations: [...new Set(setup.integrations ?? [])] }
}

const minus = <T,>(a: readonly T[], b: readonly T[]) => a.filter((x) => !b.includes(x))

export function diffComposition(before: CompositionState, after: CompositionState): CompositionDiff {
  return {
    modulesAdded: minus(after.modules, before.modules),
    modulesRemoved: minus(before.modules, after.modules),
    appsAdded: minus(after.apps, before.apps),
    appsRemoved: minus(before.apps, after.apps),
    integrationsAdded: minus(after.integrations, before.integrations),
    integrationsRemoved: minus(before.integrations, after.integrations),
  }
}

export function isEmptyDiff(d: CompositionDiff): boolean {
  return Object.values(d).every((list) => list.length === 0)
}

const sameComposition = (a: CompositionState, b: CompositionState) => isEmptyDiff(diffComposition(a, b))

/** Plain-Portuguese lines for previews and the history ("Instala SeuMei CRM", "Adiciona o módulo Clientes"). */
export function describeDiff(d: CompositionDiff): string[] {
  const names = (ids: readonly string[], label: (id: string) => string) => ids.map(label).join(', ')
  const app = (id: string) => APP_CATALOG[id as keyof typeof APP_CATALOG]?.name ?? id
  const mod = (id: string) => MODULES[id as keyof typeof MODULES]?.label ?? id
  const int = (id: string) => integrationById(id)?.name ?? id
  const out: string[] = []
  if (d.appsAdded.length) out.push(`Instala ${names(d.appsAdded, app)}`)
  if (d.appsRemoved.length) out.push(`Tira do menu ${names(d.appsRemoved, app)} (os dados ficam guardados)`)
  if (d.modulesAdded.length) out.push(`Adiciona ${d.modulesAdded.length > 1 ? 'os módulos' : 'o módulo'} ${names(d.modulesAdded, mod)}`)
  if (d.modulesRemoved.length) out.push(`Retira ${d.modulesRemoved.length > 1 ? 'os módulos' : 'o módulo'} ${names(d.modulesRemoved, mod)} (os registros ficam guardados)`)
  if (d.integrationsAdded.length) out.push(`Marca para conectar ${names(d.integrationsAdded, int)}`)
  if (d.integrationsRemoved.length) out.push(`Desmarca ${names(d.integrationsRemoved, int)}`)
  return out
}

/** Newest first, capped. */
export function appendRevision(log: readonly CompositionRevision[] | undefined, rev: CompositionRevision): CompositionRevision[] {
  return [rev, ...(log ?? [])].slice(0, COMPOSITION_LOG_LIMIT)
}

/**
 * The revision "Desfazer" would revert: the newest change not undone yet, and only while the
 * current composition is still exactly what it produced (no drift). Multi-level: after undoing
 * the newest, the previous one becomes undoable.
 */
export function undoableRevision(snapshot: Pick<OnboardingSnapshot, 'setup' | 'compositionLog'>): CompositionRevision | null {
  const current = compositionOf(snapshot.setup)
  const next = (snapshot.compositionLog ?? []).find((r) => r.kind === 'change' && r.undoneAt === null)
  return next && sameComposition(next.after, current) ? next : null
}
