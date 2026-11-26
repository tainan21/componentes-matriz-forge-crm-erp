import type { Archetype } from '@/domain/archetype/archetype'
import type { OnboardingMode, StepId } from '@/domain/onboarding/contracts'
import { STEP_IDS } from '@/domain/onboarding/contracts'
import { DESIGN_SYSTEMS, designSystemForTheme, parseBrandThemeId } from '@matriz/themes'
import { type Draft, payloadFor } from './draft'

/**
 * "Monte pra mim": fills every answer the archetype can infer, keeping what the user already chose.
 * Only name, segment and city come from the person; everything else is a sensible, editable default.
 */
export function autoBuildDraft(d: Draft, a: Archetype, opts: { city: string; themeId?: string }): Draft {
  const modules = a.modules
  return {
    ...d,
    operationModes: d.operationModes.length ? d.operationModes : a.suggestedModes,
    city: opts.city || d.city,
    modules,
    recommendedModules: modules,
    // An identity already picked always wins. Otherwise a design system (legacy themes are frozen).
    theme: opts.themeId ?? (d.themeTouched || parseBrandThemeId(d.theme) || designSystemForTheme(d.theme) ? d.theme : DESIGN_SYSTEMS[0].theme),
    layout: a.layout,
    displayName: d.displayName || d.name,
    storeSlug: d.storeSlug || d.slug,
    preset: a.store.preset,
    headline: d.headline.trim().length >= 3 ? d.headline : a.store.headline,
    description: d.description.trim().length >= 10 ? d.description : a.store.description,
    planId: d.planId,
  }
}

/** Every step except REVIEW, in contract order. Store steps only when the store module is on. */
export function autoBuildSteps(d: Draft, mode: OnboardingMode): { step: Exclude<StepId, 'REVIEW'>; payload: unknown }[] {
  const hasStore = d.modules.includes('store')
  return STEP_IDS.filter((s): s is Exclude<StepId, 'REVIEW'> => s !== 'REVIEW' && (hasStore || (s !== 'STORE' && s !== 'STORE_LOOK'))).map((step) => ({
    step,
    payload: payloadFor(step, d, mode),
  }))
}
