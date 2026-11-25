import { type BusinessProfile, CAPABILITY_RULES, resolveExperience } from '@/domain/experience/capabilities'
import type { ModuleKey } from './contracts'
import { MODULE_ORDER } from './domain'

/**
 * Onboarding module picker, grouped (UI only — the v4 payload stays `modules: ModuleKey[]`).
 *
 *  recommended → what the profile recommends (pre-checked)
 *  maybe       → not recommended, but would unlock something that applies to this profile
 *  later       → nothing applies to the profile today (collapsed, still selectable)
 */
export interface ModuleGroups {
  recommended: ModuleKey[]
  maybe: ModuleKey[]
  later: ModuleKey[]
}

export interface ModuleEffect {
  /** Capability labels this module turns on, given the current selection plus itself. */
  unlocks: string[]
  /** Capability labels that would also turn on if the listed modules were added. */
  withMore: { label: string; needs: ModuleKey[] }[]
}

type ProfileSeed = Pick<BusinessProfile, 'businessType' | 'niche' | 'operationModes' | 'priorities'>

function profileWith(seed: ProfileSeed, modules: ModuleKey[]): BusinessProfile {
  return { ...seed, modules, modulesOff: [] }
}

export function moduleEffect(seed: ProfileSeed, selected: readonly ModuleKey[], key: ModuleKey): ModuleEffect {
  const withKey = MODULE_ORDER.filter((m) => m === key || selected.includes(m))
  const x = resolveExperience(profileWith(seed, withKey))
  const rules = CAPABILITY_RULES.filter((r) => r.modules.includes(key))
  const unlocks = rules.filter((r) => x.has(r.capability)).map((r) => r.label)
  const withMore = rules
    .filter((r) => !x.has(r.capability))
    .map((r) => ({ label: r.label, needs: r.modules.filter((m) => !withKey.includes(m)), applies: !r.when || r.when(profileWith(seed, withKey)) }))
    .filter((r) => r.applies && r.needs.length > 0)
    .map(({ label, needs }) => ({ label, needs }))
  return { unlocks, withMore }
}

export function groupModules(seed: ProfileSeed, recommended: readonly ModuleKey[]): ModuleGroups {
  const all = MODULE_ORDER.map((m) => m)
  const rec = all.filter((m) => recommended.includes(m))
  const rest = all.filter((m) => !recommended.includes(m))
  const applies = (m: ModuleKey) => {
    const everything = resolveExperience(profileWith(seed, all))
    return CAPABILITY_RULES.some((r) => r.modules.includes(m) && everything.has(r.capability))
  }
  return { recommended: rec, maybe: rest.filter(applies), later: rest.filter((m) => !applies(m)) }
}
