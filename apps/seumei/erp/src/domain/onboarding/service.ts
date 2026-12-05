import { type BillingProvider, unavailableBillingProvider } from '@/domain/billing/plans'
import { type Product, ProductInputSchema, normalizeImages } from '@/domain/catalog/products'
import {
  type ActionResult,
  type OnboardingMode,
  type OnboardingSnapshot,
  type TrainingStatus,
  PreferencesInputSchema,
  SaveStepInputSchema,
  SaveStepsInputSchema,
  TrackingInputSchema,
} from './contracts'
import {
  DomainError,
  OnboardingConflictError,
  applyComposition,
  applyStep,
  applyVerifiedSubscription,
  completeOnboarding,
  createInitialSnapshot,
  firstOpenStep,
  markFirstEntry,
  publishStore,
  setMode,
  setPreferences,
  undoLastComposition,
  updateTraining,
} from './domain'
import type { OnboardingRepository } from './repository'
import { completeHomeTask, reactivateHome, reconcileHome, retireHome } from '@/domain/experience/home'
import { createDemoCompanySnapshot } from './demo-company'

export interface CompanyContext {
  tenantId: string
  companyId: string
}

export interface ServiceDeps {
  repo: OnboardingRepository
  now: () => string
  newId: () => string
  billing?: BillingProvider
}

export function getOrCreateSnapshot(deps: ServiceDeps, ctx: CompanyContext): OnboardingSnapshot {
  const existing = deps.repo.load(ctx.companyId)
  if (existing) return existing
  const initial = createInitialSnapshot(ctx, deps.now())
  deps.repo.save(ctx.companyId, initial, -1)
  return initial
}

function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {}
  for (const i of issues) out[i.path.map(String).join('.') || '_'] ??= i.message
  return out
}

function toResult(error: unknown, deps: ServiceDeps, ctx: CompanyContext): ActionResult {
  if (error instanceof OnboardingConflictError) {
    return {
      ok: false,
      code: 'CONFLICT',
      message: 'Essa configuração mudou em outra janela.',
      snapshot: getOrCreateSnapshot(deps, ctx),
    }
  }
  if (error instanceof DomainError) {
    if (error.code === 'INCOMPLETE') return { ok: false, code: 'INCOMPLETE', message: error.message, missing: error.missing }
    return { ok: false, code: error.code, message: error.message, fieldErrors: error.fieldErrors }
  }
  console.error('[onboarding] unexpected error', error)
  return { ok: false, code: 'UNKNOWN', message: 'Não conseguimos salvar agora. Tente novamente em instantes.' }
}

function mutate(
  deps: ServiceDeps,
  ctx: CompanyContext,
  expectedVersion: number | null,
  idempotencyKey: string | undefined,
  fn: (current: OnboardingSnapshot) => OnboardingSnapshot,
): ActionResult {
  if (idempotencyKey) {
    const replay = deps.repo.getIdempotent(ctx.companyId, idempotencyKey)
    if (replay) return replay.ok ? { ...replay, replayed: true } : replay
  }
  let result: ActionResult
  try {
    const current = getOrCreateSnapshot(deps, ctx)
    if (expectedVersion !== null && current.onboarding.version !== expectedVersion) {
      throw new OnboardingConflictError(current.onboarding.version)
    }
    const next = fn(current)
    if (next !== current && next.store.storeSlug && next.store.storeSlug !== current.store.storeSlug) {
      const owner = deps.repo.findStoreSlugOwner(next.store.storeSlug)
      if (owner && owner !== ctx.companyId) {
        throw new DomainError('SLUG_TAKEN', 'Esse endereço de loja já está em uso.', {
          storeSlug: 'Esse endereço de loja já está em uso.',
        })
      }
    }
    if (next !== current) deps.repo.save(ctx.companyId, next, current.onboarding.version)
    result = { ok: true, snapshot: next }
  } catch (error) {
    result = toResult(error, deps, ctx)
  }
  const cacheable = result.ok || (result.code !== 'UNKNOWN' && result.code !== 'CONFLICT')
  if (idempotencyKey && cacheable) {
    deps.repo.putIdempotent(ctx.companyId, idempotencyKey, result)
  }
  return result
}

export function saveStep(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  const input = SaveStepInputSchema.safeParse(rawInput)
  if (!input.success) return { ok: false, code: 'VALIDATION', message: 'Requisição inválida.', fieldErrors: {} }
  const { step, payload, expectedVersion, idempotencyKey } = input.data
  return mutate(deps, ctx, expectedVersion, idempotencyKey, (s) => applyStep(s, step, payload, deps.now()))
}

export function saveSteps(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  const input = SaveStepsInputSchema.safeParse(rawInput)
  if (!input.success) return { ok: false, code: 'VALIDATION', message: 'Requisição inválida.', fieldErrors: {} }
  const { steps, expectedVersion, idempotencyKey, land = 'REVIEW' } = input.data
  return mutate(deps, ctx, expectedVersion, idempotencyKey, (current) => {
    let s = current
    for (const { step, payload } of steps) s = applyStep(s, step, payload, deps.now())
    return { ...s, onboarding: { ...s.onboarding, currentStep: land === 'NEXT' ? firstOpenStep(s) : 'REVIEW' } }
  })
}

/** Google tag: last-write-wins like preferences, it never touches onboarding answers. */
export function updateTracking(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  const input = TrackingInputSchema.safeParse(rawInput)
  if (!input.success) {
    return { ok: false, code: 'VALIDATION', message: 'Confira o ID da tag.', fieldErrors: zodFieldErrors(input.error.issues) }
  }
  return mutate(deps, ctx, null, undefined, (s) => ({
    ...s,
    setup: { ...s.setup, tracking: { gtagId: input.data.gtagId, updatedAt: deps.now() } },
    onboarding: { ...s.onboarding, version: s.onboarding.version + 1, updatedAt: deps.now() },
  }))
}

const STORE_EDIT_STEPS = new Set(['STORE', 'STORE_LOOK'])

/**
 * Store edits from the final screen: same reducers as the scenes (validation, slug check),
 * allowed after completion because they only touch the public store draft.
 */
export function saveStoreEdits(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  const input = SaveStepsInputSchema.safeParse(rawInput)
  if (!input.success || input.data.steps.some((s) => !STORE_EDIT_STEPS.has(s.step))) {
    return { ok: false, code: 'VALIDATION', message: 'Requisição inválida.', fieldErrors: {} }
  }
  const { steps, expectedVersion, idempotencyKey } = input.data
  return mutate(deps, ctx, expectedVersion, idempotencyKey, (current) => {
    let s: OnboardingSnapshot = { ...current, onboarding: { ...current.onboarding, currentStep: 'STORE' } }
    for (const { step, payload } of steps) s = applyStep(s, step, payload, deps.now())
    return {
      ...s,
      onboarding: {
        ...s.onboarding,
        currentStep: current.onboarding.currentStep,
        completedSteps: [...new Set([...current.onboarding.completedSteps, ...s.onboarding.completedSteps])],
      },
    }
  })
}

export function changeMode(deps: ServiceDeps, ctx: CompanyContext, mode: OnboardingMode, expectedVersion: number): ActionResult {
  return mutate(deps, ctx, expectedVersion, undefined, (s) => setMode(s, mode, deps.now()))
}

/**
 * Preferences are last-write-wins on purpose: they never touch onboarding answers,
 * so a stale tab must not block a theme or language change.
 */
export function updatePreferences(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  const input = PreferencesInputSchema.safeParse(rawInput)
  if (!input.success) return { ok: false, code: 'VALIDATION', message: 'Preferência inválida.', fieldErrors: {} }
  return mutate(deps, ctx, null, undefined, (s) => setPreferences(s, input.data, deps.now()))
}

export function finish(deps: ServiceDeps, ctx: CompanyContext, expectedVersion: number, idempotencyKey: string): ActionResult {
  const billing = deps.billing ?? unavailableBillingProvider
  return mutate(deps, ctx, expectedVersion, idempotencyKey, (s) => completeOnboarding(s, deps.now(), { providerId: billing.id }))
}

export function applySubscription(
  deps: ServiceDeps,
  ctx: CompanyContext,
  event: Parameters<typeof applyVerifiedSubscription>[1],
): ActionResult {
  return mutate(deps, ctx, null, `sub_${event.reference}`, (s) => applyVerifiedSubscription(s, event, deps.now()))
}

export function publish(deps: ServiceDeps, ctx: CompanyContext, expectedVersion: number, idempotencyKey: string): ActionResult {
  return mutate(deps, ctx, expectedVersion, idempotencyKey, (s) => publishStore(s, deps.now(), deps.newId()))
}

export function recordFirstEntry(deps: ServiceDeps, ctx: CompanyContext): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => markFirstEntry(s, deps.now()))
}

export function recordTraining(deps: ServiceDeps, ctx: CompanyContext, status: TrainingStatus, tourId?: string): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => reconcileHome(updateTraining(s, { status, tourId }, deps.now()), deps.now()))
}

/** Adds modules / installs apps / updates integrations after onboarding. Last-write-wins like preferences. */
export function updateComposition(deps: ServiceDeps, ctx: CompanyContext, rawInput: unknown): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => applyComposition(s, rawInput, deps.now()))
}

/** Reverts the newest composition change (append-only: the undo is a revision too). */
export function undoComposition(deps: ServiceDeps, ctx: CompanyContext): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => undoLastComposition(s, deps.now()))
}

/* ---------- ERP home (Início) ---------- */

export function recordHomeTask(deps: ServiceDeps, ctx: CompanyContext, taskId: string): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => completeHomeTask(s, taskId, deps.now()))
}

export function setHomeRetired(deps: ServiceDeps, ctx: CompanyContext, retired: boolean): ActionResult {
  return mutate(deps, ctx, null, undefined, (s) => (retired ? retireHome(s, deps.now()) : reactivateHome(s, deps.now())))
}

/** Visual lab shortcut: replaces the sandbox company with a fully onboarded demo company. */
export function startDemoCompany(deps: ServiceDeps, ctx: CompanyContext): ActionResult {
  const current = getOrCreateSnapshot(deps, ctx)
  const demo = createDemoCompanySnapshot(ctx, deps.now(), current.onboarding.version + 1)
  deps.repo.save(ctx.companyId, demo, current.onboarding.version)
  return { ok: true, snapshot: demo }
}

export type ProductResult =
  | { ok: true; product: Product }
  | { ok: false; message: string; fieldErrors: Record<string, string> }

export function createProduct(deps: ServiceDeps, ctx: CompanyContext, raw: unknown): ProductResult {
  const snapshot = getOrCreateSnapshot(deps, ctx)
  if (!snapshot.setup.modules.includes('catalog')) {
    return { ok: false, message: 'O módulo Catálogo não está ativo.', fieldErrors: {} }
  }
  const parsed = ProductInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, message: 'Revise os campos destacados.', fieldErrors: zodFieldErrors(parsed.error.issues) }
  const product: Product = {
    id: `prd_${deps.newId()}`,
    companyId: ctx.companyId,
    name: parsed.data.name,
    priceCents: parsed.data.priceCents,
    description: parsed.data.description,
    images: normalizeImages(parsed.data.images),
    createdAt: deps.now(),
  }
  deps.repo.saveProduct(product)
  return { ok: true, product }
}
