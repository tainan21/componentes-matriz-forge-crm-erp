/**
 * Personal menu organization (per member). Pure and client-safe.
 *
 * Preferences only reorganize what the Business Experience Layer already decided is available:
 * the menu is filtered first, then pins and custom groups are applied by item ID. IDs that are
 * unavailable right now (module off, not entitled) stay stored and simply do not render, so they
 * come back when the module is reactivated. The original groups are never edited.
 */

export interface CustomNavGroup {
  id: string
  label: string
  /** Nav entry IDs, in display order. An ID belongs to at most one custom group. */
  items: string[]
}

export interface NavPrefs {
  pinned: string[]
  collapsedGroups: string[]
  groups: CustomNavGroup[]
}

export const EMPTY_NAV_PREFS: NavPrefs = { pinned: [], collapsedGroups: [], groups: [] }
export const MAX_CUSTOM_GROUPS = 8
export const MAX_GROUP_LABEL = 32
export const CUSTOM_GROUP_PREFIX = 'custom:'

const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [])

export function sanitizeNavPrefs(raw: Partial<NavPrefs> | null | undefined): NavPrefs {
  const r = raw ?? {}
  const seenGroups = new Set<string>()
  const claimed = new Set<string>()
  const groups: CustomNavGroup[] = []
  for (const g of Array.isArray(r.groups) ? r.groups : []) {
    if (!g || typeof g.id !== 'string' || !g.id || seenGroups.has(g.id)) continue
    if (groups.length >= MAX_CUSTOM_GROUPS) break
    seenGroups.add(g.id)
    const label = (typeof g.label === 'string' ? g.label : '').trim().slice(0, MAX_GROUP_LABEL) || 'Meu grupo'
    const items = strings(g.items).filter((id) => !claimed.has(id))
    for (const id of items) claimed.add(id)
    groups.push({ id: g.id, label, items })
  }
  return { pinned: strings(r.pinned), collapsedGroups: strings(r.collapsedGroups), groups }
}

/**
 * Preferences of one member. Members who never customized fall back to the legacy
 * company-wide pins/collapsed groups (read-only), so nothing saved before is lost.
 */
export function navPrefsFor(ui: { pinned: string[]; collapsedGroups: string[]; nav?: Record<string, NavPrefs> }, memberId: string): NavPrefs {
  const own = ui.nav?.[memberId]
  if (own) return sanitizeNavPrefs(own)
  return sanitizeNavPrefs({ pinned: ui.pinned, collapsedGroups: ui.collapsedGroups, groups: [] })
}

export const togglePinned = (p: NavPrefs, id: string): NavPrefs => ({ ...p, pinned: p.pinned.includes(id) ? p.pinned.filter((x) => x !== id) : [...p.pinned, id] })
export const toggleCollapsed = (p: NavPrefs, id: string): NavPrefs => ({ ...p, collapsedGroups: p.collapsedGroups.includes(id) ? p.collapsedGroups.filter((x) => x !== id) : [...p.collapsedGroups, id] })

interface GroupLike<I extends { id: string }> {
  id: string
  label: string
  items: I[]
}

/**
 * Applies custom groups to an already-filtered menu. Custom groups come first (in their order),
 * take their items out of the original groups and disappear when none of their items is
 * available. Empty original groups are dropped. Input order is otherwise preserved.
 */
export function organizeNav<I extends { id: string }, G extends GroupLike<I>>(groups: G[], custom: CustomNavGroup[]): (G | GroupLike<I>)[] {
  const byId = new Map(groups.flatMap((g) => g.items.map((it) => [it.id, it] as const)))
  const claimed = new Set<string>()
  const mine: GroupLike<I>[] = []
  for (const c of custom) {
    const items = c.items.map((id) => byId.get(id)).filter((it): it is I => Boolean(it) && !claimed.has((it as I).id))
    for (const it of items) claimed.add(it.id)
    if (items.length > 0) mine.push({ id: `${CUSTOM_GROUP_PREFIX}${c.id}`, label: c.label, items })
  }
  const rest = groups.map((g) => ({ ...g, items: g.items.filter((it) => !claimed.has(it.id)) })).filter((g) => g.items.length > 0)
  return [...mine, ...rest]
}

/** IDs kept in a custom group that are not available right now (shown as a count, never as links). */
export function hiddenItemsOf(group: CustomNavGroup, availableIds: ReadonlySet<string>): string[] {
  return group.items.filter((id) => !availableIds.has(id))
}

export function moveGroup(groups: CustomNavGroup[], id: string, delta: -1 | 1): CustomNavGroup[] {
  const i = groups.findIndex((g) => g.id === id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= groups.length) return groups
  const next = [...groups]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/** Adds an item to a group, removing it from any other custom group first (one owner per item). */
export function assignItem(groups: CustomNavGroup[], groupId: string, itemId: string): CustomNavGroup[] {
  return groups.map((g) => (g.id === groupId ? { ...g, items: g.items.includes(itemId) ? g.items : [...g.items, itemId] } : { ...g, items: g.items.filter((x) => x !== itemId) }))
}
