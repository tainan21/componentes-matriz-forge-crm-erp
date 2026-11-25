/**
 * App-agnostic tutorial contract. Any app (ERP, CRM, Finance, Hub) declares a manifest;
 * the same engine resolves and plays it. Targets are `data-tour` attributes, never coordinates.
 */
export interface TutorialStep<C> {
  id: string
  title: string
  body: string
  /** Value of a `data-tour` attribute. Omit for a centered, untargeted step. */
  target?: string
  route?: string
  module?: string
  order: number
  condition?: (ctx: C) => boolean
}

export interface TutorialManifest<C> {
  id: string
  appId: string
  version: number
  title: string
  steps: TutorialStep<C>[]
}

export interface ResolvedTutorialStep {
  id: string
  title: string
  body: string
  target?: string
  module?: string
}

export function resolveTutorial<C>(manifest: TutorialManifest<C>, ctx: C): ResolvedTutorialStep[] {
  return manifest.steps
    .filter((s) => !s.condition || s.condition(ctx))
    .sort((a, b) => a.order - b.order)
    .map(({ id, title, body, target, module }) => ({ id, title, body, target, module }))
}

/** Stable id for persistence, so a new manifest version can be offered again. */
export function tourKey(manifest: Pick<TutorialManifest<never>, 'appId' | 'id' | 'version'>): string {
  return `${manifest.appId}:${manifest.id}@${manifest.version}`
}
