/**
 * App-agnostic tutorial contract. Any app (ERP, CRM, Finance, Hub) declares a manifest;
 * the same engine resolves and plays it. Targets are `data-tour` attributes, never coordinates.
 *
 * Adaptive by design: `title`/`body` may be functions of the context, `priority` decides what
 * survives when the manifest caps its length (`maxSteps`), and `order` decides the sequence.
 * Two companies assembled differently therefore get different tours from the same manifest.
 */
export type TutorialText<C> = string | ((ctx: C) => string)

export interface TutorialStep<C> {
  id: string
  title: TutorialText<C>
  body: TutorialText<C>
  /** Value of a `data-tour` attribute. Omit for a centered, untargeted step. */
  target?: string
  route?: string
  module?: string
  order: number
  /** 0 = essential. Higher numbers are dropped first when `maxSteps` is exceeded. Default 5. */
  priority?: number
  condition?: (ctx: C) => boolean
}

export interface TutorialManifest<C> {
  id: string
  appId: string
  version: number
  title: string
  /** Upper bound on resolved steps. Keeps the tour short no matter how many modules exist. */
  maxSteps?: number
  steps: TutorialStep<C>[]
}

export interface ResolvedTutorialStep {
  id: string
  title: string
  body: string
  target?: string
  module?: string
}

const text = <C>(t: TutorialText<C>, ctx: C) => (typeof t === 'function' ? t(ctx) : t)

export function resolveTutorial<C>(manifest: TutorialManifest<C>, ctx: C): ResolvedTutorialStep[] {
  let steps = manifest.steps.filter((s) => !s.condition || s.condition(ctx))
  if (manifest.maxSteps && steps.length > manifest.maxSteps) {
    const keep = new Set(
      [...steps]
        .map((s, i) => ({ s, i }))
        .sort((a, b) => (a.s.priority ?? 5) - (b.s.priority ?? 5) || a.s.order - b.s.order || a.i - b.i)
        .slice(0, manifest.maxSteps)
        .map((x) => x.s),
    )
    steps = steps.filter((s) => keep.has(s))
  }
  return steps
    .sort((a, b) => a.order - b.order)
    .map(({ id, title, body, target, module }) => ({ id, title: text(title, ctx), body: text(body, ctx), target, module }))
}

/** Stable id for persistence, so a new manifest version can be offered again. */
export function tourKey(manifest: Pick<TutorialManifest<never>, 'appId' | 'id' | 'version'>): string {
  return `${manifest.appId}:${manifest.id}@${manifest.version}`
}
