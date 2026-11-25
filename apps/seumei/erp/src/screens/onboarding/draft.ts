import type {
  AssetRef,
  BusinessNiche,
  BusinessType,
  Currency,
  InstallableAppId,
  Language,
  Layout,
  ModuleKey,
  OnboardingMode,
  OnboardingSnapshot,
  OperationMode,
  Priority,
  Routine,
  StepId,
  StorePreset,
} from '@/domain/onboarding/contracts'
import { type PlanId, isPaidPlan } from '@/domain/billing/plans'
import { slugify } from '@/domain/onboarding/domain'
import { installedApps } from '@/domain/apps/installed'

/** Local, unsaved UI state. Mirrors the snapshot; never a second source of truth. */
export interface Draft {
  name: string
  slug: string
  slugTouched: boolean
  registrationDocument: string
  logo: AssetRef | null
  businessType: BusinessType | null
  niche: BusinessNiche | null
  operationModes: OperationMode[]
  priorities: Priority[]
  routine: Routine | null
  city: string
  currency: Currency
  language: Language
  timezone: string
  modules: ModuleKey[]
  recommendedModules: ModuleKey[]
  integrations: string[]
  /** Installed apps. Always contains `erp`. */
  apps: InstallableAppId[]
  themeSystem: string
  theme: string
  /** UI only: the person picked a brand color, so suggestions must not overwrite it. */
  themeTouched: boolean
  layout: Layout
  displayName: string
  storeSlug: string
  storeSlugTouched: boolean
  preset: StorePreset
  headline: string
  description: string
  announcement: string
  heroImageUrl: string
  subdomainEnabled: boolean
  planId: PlanId
  couponCode: string
}

export function draftFromSnapshot(s: OnboardingSnapshot): Draft {
  return {
    name: s.company.name,
    slug: s.company.slug,
    slugTouched: false,
    registrationDocument: s.company.registrationDocument ?? '',
    logo: s.company.brand.logo,
    businessType: s.setup.businessType,
    niche: s.setup.businessNiche,
    operationModes: s.setup.operationModes,
    priorities: s.setup.priorities ?? [],
    routine: s.setup.routine ?? null,
    city: s.setup.localization.city ?? '',
    currency: s.setup.localization.currency,
    language: s.setup.localization.language,
    timezone: s.setup.localization.timezone,
    modules: s.setup.modules,
    recommendedModules: s.setup.recommendedModules,
    integrations: s.setup.integrations ?? [],
    apps: installedApps(s.setup),
    themeSystem: s.setup.appearance.themeSystem,
    theme: s.setup.appearance.theme,
    themeTouched: false,
    layout: s.setup.appearance.layout,
    displayName: s.store.displayName ?? s.company.name,
    storeSlug: s.store.storeSlug ?? s.company.slug,
    storeSlugTouched: false,
    preset: s.store.draftPreset,
    headline: s.store.draftHeadline ?? '',
    description: s.store.draftDescription ?? '',
    announcement: s.store.draftAnnouncement ?? '',
    heroImageUrl: s.store.draftHeroImageUrl ?? '',
    subdomainEnabled: s.store.addressSettings.subdomainEnabled,
    planId: s.activation.selectedPlanId ?? 'FREE',
    couponCode: s.activation.couponCode ?? '',
  }
}

/** Every intake answer the suggestion engine reads, in one place. */
export function archetypeInput(d: Pick<Draft, 'businessType' | 'niche' | 'operationModes' | 'priorities' | 'routine'>) {
  return { businessType: d.businessType, niche: d.niche, operationModes: d.operationModes, priorities: d.priorities, routine: d.routine }
}

/** Applies a local edit, keeping auto-derived slugs in sync until the user edits them. */
export function editDraft(d: Draft, patch: Partial<Draft>): Draft {
  const next = { ...d, ...patch }
  if ('name' in patch && !d.slugTouched) next.slug = slugify(patch.name ?? '')
  if ('name' in patch && !d.storeSlugTouched && d.storeSlug === d.slug) next.storeSlug = next.slug
  if ('slug' in patch) next.slugTouched = true
  if ('storeSlug' in patch) next.storeSlugTouched = true
  if ('businessType' in patch && patch.businessType !== d.businessType) next.niche = null
  return next
}

/** Builds the step payload. Simples sends only essentials; the server fills the rest. */
export function payloadFor(step: StepId, d: Draft, mode: OnboardingMode): unknown {
  const advanced = mode === 'ADVANCED'
  switch (step) {
    case 'IDENTITY':
      return advanced
        ? { name: d.name, slug: d.slug || undefined, registrationDocument: d.registrationDocument, logo: d.logo }
        : { name: d.name, logo: d.logo }
    case 'BUSINESS':
      return { businessType: d.businessType ?? undefined, niche: d.niche, priorities: d.priorities, routine: d.routine }
    case 'OPERATION':
      return { operationModes: d.operationModes }
    case 'LOCALIZATION':
      return advanced
        ? { city: d.city, country: 'BR', currency: d.currency, language: d.language, timezone: d.timezone }
        : { city: d.city, country: 'BR' }
    case 'MODULES':
      return { modules: d.modules }
    case 'INTEGRATIONS':
      return { integrations: d.integrations }
    case 'APPS':
      return { apps: d.apps }
    case 'APPEARANCE':
      return { themeSystem: d.themeSystem, theme: d.theme, layout: d.layout }
    case 'STORE':
      return { displayName: d.displayName, storeSlug: d.storeSlug, subdomainEnabled: d.subdomainEnabled }
    case 'STORE_LOOK':
      return {
        preset: d.preset,
        headline: d.headline,
        description: d.description,
        announcement: d.announcement,
        heroImageUrl: d.heroImageUrl,
      }
    case 'PLAN':
      return { planId: d.planId, couponCode: isPaidPlan(d.planId) && d.couponCode.trim() ? d.couponCode.trim() : undefined }
    case 'REVIEW':
      return { confirmed: true }
  }
}
