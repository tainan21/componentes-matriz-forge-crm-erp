'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { unavailableBillingProvider } from '@/domain/billing/plans'
import { type ActionResult, OnboardingModeSchema, TrainingStatusSchema } from '@/domain/onboarding/contracts'
import { repository } from '@/domain/onboarding/repository'
import {
  type ProductResult,
  type ServiceDeps,
  changeMode,
  createProduct,
  finish,
  getOrCreateSnapshot,
  publish,
  recordFirstEntry,
  recordHomeTask,
  recordTraining,
  saveStep,
  saveSteps,
  saveStoreEdits,
  setHomeRetired,
  startDemoCompany,
  undoComposition,
  updateComposition,
  updatePreferences,
  updateTracking,
} from '@/domain/onboarding/service'
import { clearCompanySession, getCompanyContext } from '@/domain/onboarding/session'
import { clearSnapshotCookie, persistSnapshot } from '@/domain/onboarding/snapshot-cookie'

const deps: ServiceDeps = {
  repo: repository,
  now: () => new Date().toISOString(),
  newId: () => `spv_${crypto.randomUUID()}`,
  billing: unavailableBillingProvider,
}

async function guarded(fn: () => ActionResult | Promise<ActionResult>): Promise<ActionResult> {
  try {
    const result = await fn()
    if (result.ok) await persistSnapshot(result.snapshot)
    return result
  } catch {
    return { ok: false, code: 'UNKNOWN', message: 'Sua sessão expirou. Recarregue a página.' }
  }
}

export async function saveStepAction(input: unknown) {
  return guarded(async () => saveStep(deps, await getCompanyContext(), input))
}

export async function saveStepsAction(input: unknown) {
  return guarded(async () => saveSteps(deps, await getCompanyContext(), input))
}

export async function changeModeAction(mode: unknown, expectedVersion: number) {
  return guarded(async () => {
    const parsed = OnboardingModeSchema.safeParse(mode)
    if (!parsed.success) return { ok: false, code: 'VALIDATION', message: 'Modo inválido.', fieldErrors: {} }
    return changeMode(deps, await getCompanyContext(), parsed.data, expectedVersion)
  })
}

export async function updatePreferencesAction(input: unknown) {
  return guarded(async () => updatePreferences(deps, await getCompanyContext(), input))
}

/** Store name/address/look edited inline on the final screen (works after completion). */
export async function saveStoreEditsAction(input: unknown) {
  return guarded(async () => saveStoreEdits(deps, await getCompanyContext(), input))
}

/** Google tag (gtag.js): stored on the company and injected on the public pages. */
export async function saveTrackingAction(input: unknown) {
  const result = await guarded(async () => updateTracking(deps, await getCompanyContext(), input))
  if (result.ok) revalidatePath('/', 'layout')
  return result
}

export async function finishOnboardingAction(expectedVersion: number, idempotencyKey: string) {
  return guarded(async () => finish(deps, await getCompanyContext(), expectedVersion, idempotencyKey))
}

export async function publishStoreAction(expectedVersion: number, idempotencyKey: string) {
  return guarded(async () => publish(deps, await getCompanyContext(), expectedVersion, idempotencyKey))
}

export async function refreshSnapshotAction(): Promise<ActionResult> {
  return guarded(async () => ({ ok: true, snapshot: getOrCreateSnapshot(deps, await getCompanyContext()) }))
}

export async function recordFirstEntryAction() {
  return guarded(async () => recordFirstEntry(deps, await getCompanyContext()))
}

export async function recordTrainingAction(status: unknown, tourId?: string) {
  return guarded(async () => {
    const parsed = TrainingStatusSchema.safeParse(status)
    if (!parsed.success) return { ok: false, code: 'VALIDATION', message: 'Status inválido.', fieldErrors: {} }
    return recordTraining(deps, await getCompanyContext(), parsed.data, typeof tourId === 'string' ? tourId.slice(0, 80) : undefined)
  })
}

export async function createProductAction(input: unknown): Promise<ProductResult> {
  try {
    const result = createProduct(deps, await getCompanyContext(), input)
    if (result.ok) revalidatePath('/erp', 'layout')
    return result
  } catch {
    return { ok: false, message: 'Sua sessão expirou. Recarregue a página.', fieldErrors: {} }
  }
}

export async function restartSandboxAction() {
  await clearSnapshotCookie()
  await clearCompanySession()
  redirect('/onboarding')
}

export async function completeHomeTaskAction(taskId: unknown) {
  return guarded(async () => recordHomeTask(deps, await getCompanyContext(), typeof taskId === 'string' ? taskId.slice(0, 60) : ''))
}

export async function setHomeRetiredAction(retired: boolean) {
  return guarded(async () => {
    const res = setHomeRetired(deps, await getCompanyContext(), retired === true)
    if (res.ok) revalidatePath('/erp', 'layout')
    return res
  })
}

/** Composition after onboarding: add modules, install/remove apps, update integrations. */
export async function updateCompositionAction(input: unknown) {
  return guarded(async () => {
    const res = updateComposition(deps, await getCompanyContext(), input)
    if (res.ok) revalidatePath('/', 'layout')
    return res
  })
}

export async function undoCompositionAction() {
  return guarded(async () => {
    const res = undoComposition(deps, await getCompanyContext())
    if (res.ok) revalidatePath('/', 'layout')
    return res
  })
}

export async function startDemoCompanyAction() {
  const res = await guarded(async () => startDemoCompany(deps, await getCompanyContext()))
  if (res.ok) redirect('/erp')
  return res
}
