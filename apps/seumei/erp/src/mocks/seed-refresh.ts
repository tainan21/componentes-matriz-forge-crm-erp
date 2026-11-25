import { SEED_VERSION, type SeedProfile } from '@/domain/experience/seed-profile'
import type { ErpState } from './types'

/** Preferences the person configured; never replaced by a newer demo pack. */
const KEEP_OBJECTS = ['settings', 'dashboard', 'notificationPrefs', 'ui', 'store', 'operations', 'currentMemberId'] as const

type Rec = { id?: unknown }

export function isSeedOutdated(state: ErpState, expected: SeedProfile): boolean {
  if (!state.seed || state.seed.version < SEED_VERSION || state.seed.profile !== expected) {
    return state.seedNoticeDismissed !== `${SEED_VERSION}:${expected}`
  }
  return false
}

const idsByKey = (s: ErpState) => {
  const out = new Map<string, Set<unknown>>()
  for (const [k, v] of Object.entries(s)) if (Array.isArray(v)) out.set(k, new Set((v as Rec[]).map((r) => r?.id)))
  return out
}

/**
 * Swaps the demo data for a fresh pack while keeping what the person created.
 * The seed is deterministic, so `original` (the same seed regenerated from the stored
 * `seededAt` + profile) tells exactly which records were examples. Anything else is theirs.
 * Edits made to example records are replaced; preferences are always kept.
 */
export function refreshSeedKeepingUserData(old: ErpState, fresh: ErpState, original: ErpState): { state: ErpState; kept: number } {
  const freshIds = idsByKey(fresh)
  const originalIds = idsByKey(original)
  const next = structuredClone(fresh) as unknown as Record<string, unknown>
  const src = old as unknown as Record<string, unknown>
  let kept = 0

  for (const [key, ids] of freshIds) {
    const oldValue = src[key]
    if (!Array.isArray(oldValue)) continue
    const example = originalIds.get(key) ?? new Set()
    const mine = (oldValue as Rec[]).filter((r) => r && typeof r.id === 'string' && !ids.has(r.id) && !example.has(r.id))
    if (mine.length === 0) continue
    if (key !== 'audit') kept += mine.length
    next[key] = [...structuredClone(mine), ...(next[key] as Rec[])]
  }

  for (const k of KEEP_OBJECTS) if (src[k] !== undefined) next[k] = structuredClone(src[k])

  const state = next as unknown as ErpState
  state.seed = { version: SEED_VERSION, profile: fresh.seed?.profile ?? 'cafe' }
  state.seedNoticeDismissed = undefined
  return { state, kept }
}
