'use client'

import { parseBrandThemeId } from '@matriz/themes'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { type StoreExperienceConfig, TEMPLATE_FOR_LEGACY_PRESET, experienceFromTemplate, sanitizeExperience } from '@/domain/store/experience'
import type { StorePreset } from '@/domain/onboarding/contracts'
import { TEMPLATE_IDS, type TemplateId, recommendTemplates } from '@/domain/store/templates'
import { useExperience } from '@/screens/erp/shell/experience'

/**
 * Store Studio persistence — same mock architecture as the ERP repository (localStorage per
 * company, versioned, sanitized on read). "Publicar" only snapshots the draft locally: there is
 * no production publishing until the Caju backend exists.
 */

interface StudioRecord {
  draft: StoreExperienceConfig
  published: StoreExperienceConfig | null
  publishedAt: string | null
}

const listeners = new Set<() => void>()
const cache = new Map<string, { sig: string; value: StudioRecord }>()
/**
 * Source of truth for this tab. localStorage is shared with the ERP repository and can hit its
 * quota (product photos); when a write fails, edits must keep applying instead of silently
 * snapping back to the last value that fit on disk.
 */
const memory = new Map<string, string>()
const keyFor = (companyId: string) => `seumei-store-studio:${companyId}`

function read(companyId: string, fallback: TemplateId, theme: StorePreset, brand: string | null = null): StudioRecord {
  const key = keyFor(companyId)
  let raw: string | null = memory.get(key) ?? null
  if (raw === null) {
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      raw = null
    }
  }
  const sig = `${raw}|${fallback}|${theme}|${brand}`
  const hit = cache.get(key)
  if (hit && hit.sig === sig) return hit.value
  const fresh = (): StudioRecord => ({ draft: experienceFromTemplate(fallback, { themeId: theme, brandAccent: brand }), published: null, publishedAt: null })
  let value: StudioRecord
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<StudioRecord>) : null
    value = parsed
      ? { draft: sanitizeExperience(parsed.draft, fallback), published: parsed.published ? sanitizeExperience(parsed.published, fallback) : null, publishedAt: typeof parsed.publishedAt === 'string' ? parsed.publishedAt : null }
      : fresh()
  } catch {
    value = fresh()
  }
  cache.set(key, { sig, value })
  return value
}

function write(companyId: string, record: StudioRecord) {
  const raw = JSON.stringify(record)
  cache.delete(keyFor(companyId))
  memory.set(keyFor(companyId), raw)
  try {
    window.localStorage.setItem(keyFor(companyId), raw)
  } catch {
    // Storage full/blocked: keep working in memory for this session.
  }
  for (const l of listeners) l()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (!e.key?.startsWith('seumei-store-studio:')) return
    // Another tab saved: its version wins over this tab's in-memory copy.
    memory.delete(e.key)
    l()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

/* ---------- Template picked during onboarding (Advanced) ---------- */

const PENDING_KEY = 'seumei-store-studio:onboarding-template'
const readPending = (): TemplateId | null => {
  try {
    const v = window.localStorage.getItem(PENDING_KEY)
    return v && (TEMPLATE_IDS as readonly string[]).includes(v) ? (v as TemplateId) : null
  } catch {
    return null
  }
}

/** Onboarding runs before the company has a Studio record, so the choice waits here until first use. */
export function usePendingTemplate(): [TemplateId | null, (id: TemplateId) => void] {
  const value = useSyncExternalStore(subscribe, readPending, () => null)
  const set = useCallback((id: TemplateId) => {
    try {
      window.localStorage.setItem(PENDING_KEY, id)
    } catch {
      // ignore: falls back to the recommendation
    }
    for (const l of listeners) l()
  }, [])
  return [value, set]
}

export function useDefaultTemplate(): TemplateId {
  const { snapshot } = useExperience()
  const [pending] = usePendingTemplate()
  const rec = recommendTemplates({ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType, operationModes: snapshot.setup.operationModes })
  return pending ?? rec[0]?.templateId ?? TEMPLATE_FOR_LEGACY_PRESET[snapshot.store.draftPreset]
}

export function useStoreStudio() {
  const { snapshot } = useExperience()
  const companyId = snapshot.store.companyId
  const fallback = useDefaultTemplate()
  const theme = snapshot.store.draftPreset
  const brand = parseBrandThemeId(snapshot.setup.appearance.theme)?.seed ?? null
  const serverRecord = useMemo<StudioRecord>(() => ({ draft: experienceFromTemplate(fallback, { themeId: theme, brandAccent: brand }), published: null, publishedAt: null }), [fallback, theme, brand])
  const record = useSyncExternalStore(
    subscribe,
    () => read(companyId, fallback, theme, brand),
    () => serverRecord,
  )

  const saveDraft = useCallback((draft: StoreExperienceConfig) => write(companyId, { ...read(companyId, fallback, theme, brand), draft: { ...draft, updatedAt: new Date().toISOString() } }), [companyId, fallback, theme, brand])
  const publish = useCallback(() => {
    const cur = read(companyId, fallback, theme, brand)
    const at = new Date().toISOString()
    write(companyId, { draft: cur.draft, published: structuredClone(cur.draft), publishedAt: at })
    return at
  }, [companyId, fallback, theme, brand])
  /** Restores a previous draft exactly as it was (used by "Descartar" in the studio panel). */
  const replaceDraft = useCallback((draft: StoreExperienceConfig) => write(companyId, { ...read(companyId, fallback, theme, brand), draft }), [companyId, fallback, theme, brand])
  const reset = useCallback((templateId: TemplateId) => write(companyId, { ...read(companyId, fallback, theme, brand), draft: experienceFromTemplate(templateId, { themeId: theme, brandAccent: brand }) }), [companyId, fallback, theme, brand])

  const hasUnpublished = record.published ? JSON.stringify({ ...record.published, updatedAt: null }) !== JSON.stringify({ ...record.draft, updatedAt: null }) : true
  return { ...record, hasUnpublished, saveDraft, replaceDraft, publish, reset }
}
