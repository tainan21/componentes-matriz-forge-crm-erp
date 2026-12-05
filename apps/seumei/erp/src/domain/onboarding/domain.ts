import { evaluatePlatformCoupon, normalizePlatformCode } from '@/domain/billing/coupons'
import { type PlanId, isPaidPlan } from '@/domain/billing/plans'
import { DEFAULT_THEME, isRegisteredTheme, normalizeAppearance } from '@matriz/themes'
import { modulesRequiredByApps, normalizeApps } from '@/domain/apps/installed'
import { appendRevision, compositionOf, diffComposition, isEmptyDiff, undoableRevision } from './composition'
import {
  type CompositionInput,
  CompositionInputSchema,
  type BusinessNiche,
  type BusinessType,
  type CompanyOnboarding,
  type ModuleKey,
  type OnboardingMode,
  type OnboardingSnapshot,
  type OperationMode,
  type OperationType,
  type PreferencesInput,
  type Priority,
  type Routine,
  type StepId,
  type StorePreset,
  type TrainingStatus,
  NICHES_BY_TYPE,
  ONBOARDING_CONTRACT_VERSION,
  STEP_IDS,
  StepPayloadSchemas,
} from './contracts'

export class DomainError extends Error {
  constructor(
    public code: 'VALIDATION' | 'SLUG_TAKEN' | 'INCOMPLETE',
    message: string,
    public fieldErrors: Record<string, string> = {},
    public missing: StepId[] = [],
  ) {
    super(message)
  }
}

export class OnboardingConflictError extends Error {
  constructor(public currentVersion: number) {
    super('Essa configuração mudou em outra sessão.')
  }
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
}

/* ---------- Operation: multi-mode with legacy compatibility ---------- */

const MODE_ORDER: OperationMode[] = ['PHYSICAL', 'ONLINE', 'ON_SITE']

export function normalizeModes(modes: OperationMode[]): OperationMode[] {
  return MODE_ORDER.filter((m) => modes.includes(m))
}

/** v3 → v2: keeps legacy readers (reports, integrations) working. */
export function deriveOperationType(modes: OperationMode[]): OperationType | null {
  const set = new Set(modes)
  if (set.size === 0) return null
  if (set.size > 1) return 'HYBRID'
  if (set.has('ONLINE')) return 'ONLINE_STORE'
  if (set.has('PHYSICAL')) return 'PHYSICAL_STORE'
  return 'SERVICE'
}

/** v2 → v3. */
export function modesFromOperationType(type: OperationType | null): OperationMode[] {
  switch (type) {
    case 'PHYSICAL_STORE':
      return ['PHYSICAL']
    case 'ONLINE_STORE':
      return ['ONLINE']
    case 'SERVICE':
      return ['ON_SITE']
    case 'HYBRID':
      return ['PHYSICAL', 'ONLINE']
    default:
      return []
  }
}

/* ---------- Recommendations (never obligations) ---------- */

export const MODULE_ORDER: ModuleKey[] = ['catalog', 'orders', 'stock', 'restaurant', 'customers', 'finance', 'store']

/** V2 intake answers. Both optional: without them the recommendation is exactly the v4 one. */
export interface IntakeSignals {
  priorities?: Priority[]
  routine?: Routine | null
}

/** Modules each priority needs to work. Priorities only ever ADD modules. */
export const PRIORITY_MODULES: Record<Priority, ModuleKey[]> = {
  SALES: ['catalog', 'orders'],
  MONEY: ['finance', 'orders'],
  STOCK: ['stock', 'catalog'],
  CUSTOMERS: ['customers'],
  SCHEDULE: ['catalog'],
}

export function recommendModules(
  businessType: BusinessType | null,
  operation: OperationMode[] | OperationType | null,
  niche: BusinessNiche | null = null,
  signals: IntakeSignals = {},
): ModuleKey[] {
  const modes = Array.isArray(operation) ? operation : modesFromOperationType(operation)
  const set = new Set<ModuleKey>(['customers', 'finance'])
  if (businessType === 'FOOD') set.add('catalog').add('orders').add('stock').add('restaurant')
  if (businessType === 'RETAIL') set.add('catalog').add('stock')
  if (businessType === 'SERVICES') set.add('orders')
  if (businessType === 'OTHER') set.add('catalog')
  if (niche === 'BEAUTY') set.add('catalog')
  if (modes.includes('ONLINE')) set.add('store').add('catalog').add('orders')
  if (modes.includes('PHYSICAL') && businessType !== 'SERVICES') set.add('store')
  for (const p of signals.priorities ?? []) for (const m of PRIORITY_MODULES[p]) set.add(m)
  if (signals.routine === 'HIGH_VOLUME' || signals.routine === 'MADE_TO_ORDER') set.add('orders')
  return MODULE_ORDER.filter((m) => set.has(m))
}

export function recommendPreset(businessType: BusinessType | null, niche: BusinessNiche | null = null): StorePreset {
  if (niche === 'CONSTRUCTION') return 'INDUSTRIAL'
  if (niche === 'FASHION') return 'BOUTIQUE'
  if (niche === 'CAFE' || niche === 'BAKERY') return 'SOFT_STUDIO'
  if (niche === 'BURGER') return 'COSMIC_DINER'
  if (businessType === 'FOOD') return 'BRAZILIAN_WARMTH'
  if (businessType === 'RETAIL') return 'MARKET_FRESH'
  if (businessType === 'SERVICES') return 'MINIMAL'
  return 'COSMIC_DINER'
}

export function storeEnabled(snapshot: OnboardingSnapshot): boolean {
  return snapshot.setup.modules.includes('store')
}

/* ---------- Journey ---------- */

const SIMPLE_STEPS: StepId[] = ['IDENTITY', 'BUSINESS', 'OPERATION', 'LOCALIZATION', 'MODULES', 'INTEGRATIONS', 'APPS', 'PLAN', 'REVIEW']
const STORE_STEPS: StepId[] = ['STORE', 'STORE_LOOK']

export function visibleSteps(mode: OnboardingMode, hasStore: boolean): StepId[] {
  const base = mode === 'SIMPLE' ? SIMPLE_STEPS : [...STEP_IDS]
  return base.filter((s) => hasStore || !STORE_STEPS.includes(s))
}

export function requiredSteps(snapshot: OnboardingSnapshot): StepId[] {
  // INTEGRATIONS is optional ("configurar depois"): older journeys never block on it.
  return visibleSteps(snapshot.onboarding.mode, storeEnabled(snapshot)).filter((s) => s !== 'REVIEW' && s !== 'INTEGRATIONS')
}

/** First visible scene still unanswered; REVIEW when everything is answered. */
export function firstOpenStep(snapshot: OnboardingSnapshot): StepId {
  return requiredSteps(snapshot).find((s) => !snapshot.onboarding.completedSteps.includes(s)) ?? 'REVIEW'
}

export function intakeSignals(setup: OnboardingSnapshot['setup']): IntakeSignals {
  return { priorities: setup.priorities ?? [], routine: setup.routine ?? null }
}

export function createInitialSnapshot(ids: { tenantId: string; companyId: string }, now: string): OnboardingSnapshot {
  return {
    company: {
      id: ids.companyId,
      tenantId: ids.tenantId,
      name: '',
      slug: '',
      registrationDocument: null,
      status: 'ONBOARDING',
      plan: 'sandbox',
      brand: { logo: null },
    },
    setup: {
      businessType: null,
      businessNiche: null,
      operationModes: [],
      operationType: null,
      localization: { city: null, country: 'BR', currency: 'BRL', language: 'pt-BR', timezone: 'America/Sao_Paulo' },
      modules: recommendModules(null, null),
      recommendedModules: recommendModules(null, null),
      modulesSource: 'RECOMMENDED',
      apps: ['erp'],
      // O6: follow the device from the very first screen (the person can still pin light or dark).
      appearance: { ...DEFAULT_THEME, layout: 'standard', colorMode: 'system' },
    },
    store: {
      tenantId: ids.tenantId,
      companyId: ids.companyId,
      storeSlug: null,
      displayName: null,
      displayNameInherited: true,
      description: null,
      isPublished: false,
      version: 0,
      publishedAt: null,
      draftPreset: 'COSMIC_DINER',
      draftHeadline: null,
      draftAnnouncement: null,
      draftDescription: null,
      draftHeroImageUrl: null,
      draftVersion: 0,
      publishedVersionId: null,
      addressSettings: { subdomainEnabled: false },
      setupLevel: 'MINIMAL',
    },
    activation: {
      selectedPlanId: null,
      effectivePlanId: 'FREE',
      status: 'NOT_SELECTED',
      provider: null,
      checkoutReference: null,
      activatedAt: null,
    },
    experience: {
      firstEntryAt: null,
      training: { status: 'NOT_STARTED', completedTours: [], updatedAt: null },
      checklist: { completed: [], updatedAt: null },
      home: { retiredAt: null, retiredBy: null },
    },
    onboarding: {
      companyId: ids.companyId,
      contractVersion: ONBOARDING_CONTRACT_VERSION,
      mode: 'ADVANCED',
      version: 0,
      currentStep: 'IDENTITY',
      completedSteps: [],
      skippedFields: [],
      updatedAt: now,
      completedAt: null,
    },
  }
}

/**
 * Upgrades persisted v2 snapshots in place. Pure and idempotent: v3 input is returned as is.
 * v2 STORE held both identity and look, so a completed v2 STORE completes both v3 scenes.
 */
export function upgradeSnapshot(raw: OnboardingSnapshot): OnboardingSnapshot {
  if (raw.onboarding.contractVersion === ONBOARDING_CONTRACT_VERSION) return raw
  const s = structuredClone(raw) as OnboardingSnapshot
  const base = createInitialSnapshot({ tenantId: s.company.tenantId, companyId: s.company.id }, s.onboarding.updatedAt)
  s.company.brand ??= base.company.brand
  s.setup.businessNiche ??= null
  s.setup.operationModes ??= modesFromOperationType(s.setup.operationType)
  s.setup.operationType = deriveOperationType(s.setup.operationModes)
  s.setup.recommendedModules ??= recommendModules(s.setup.businessType, s.setup.operationModes)
  s.store.setupLevel ??= s.store.draftVersion > 0 ? 'CONFIGURED' : 'MINIMAL'
  s.activation ??= base.activation
  s.experience ??= base.experience
  s.experience.checklist ??= base.experience.checklist
  s.experience.home ??= base.experience.home
  const appearance = normalizeAppearance(s.setup.appearance.theme, (s.setup.appearance as { colorMode?: 'light' | 'dark' | 'system' }).colorMode)
  s.setup.appearance = { ...s.setup.appearance, ...appearance }
  if (s.onboarding.completedSteps.includes('STORE') && !s.onboarding.completedSteps.includes('STORE_LOOK')) {
    s.onboarding.completedSteps.push('STORE_LOOK')
  }
  s.onboarding.contractVersion = ONBOARDING_CONTRACT_VERSION
  return s
}

function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || '_'
    out[key] ??= issue.message
  }
  return out
}

function nextStepAfter(snapshot: OnboardingSnapshot, step: StepId): StepId {
  const steps = visibleSteps(snapshot.onboarding.mode, storeEnabled(snapshot))
  const idx = steps.indexOf(step)
  // Once every scene is answered (e.g. after "Monte pra mim"), an edit goes straight back to the review.
  if (steps.every((st) => st === 'REVIEW' || snapshot.onboarding.completedSteps.includes(st))) return 'REVIEW'
  if (idx === -1) return steps.find((st) => !snapshot.onboarding.completedSteps.includes(st)) ?? 'REVIEW'
  return steps[Math.min(idx + 1, steps.length - 1)] ?? 'REVIEW'
}

function bump(onboarding: CompanyOnboarding, now: string): CompanyOnboarding {
  return { ...onboarding, version: onboarding.version + 1, updatedAt: now }
}

function blankToNull(v: string | undefined, current: string | null): string | null {
  if (v === undefined) return current
  return v.trim() === '' ? null : v.trim()
}

/** Keeps a publishable-later store draft in sync for stores never configured by hand. */
function ensureMinimalStore(s: OnboardingSnapshot) {
  if (s.store.displayNameInherited) s.store.displayName = s.company.name || null
  if (!s.store.storeSlug && s.company.slug) s.store.storeSlug = s.company.slug
  if (s.store.setupLevel === 'MINIMAL' && s.store.draftVersion === 0) {
    s.store.draftPreset = recommendPreset(s.setup.businessType, s.setup.businessNiche)
  }
}

function trackSkipped(s: OnboardingSnapshot, fields: [string, unknown][]) {
  const skipped = new Set(s.onboarding.skippedFields)
  for (const [field, value] of fields) {
    if (value) skipped.delete(field)
    else skipped.add(field)
  }
  s.onboarding.skippedFields = [...skipped]
}

/** Pure reducer: validates the step payload and returns the next snapshot. */
export function applyStep(snapshot: OnboardingSnapshot, step: StepId, rawPayload: unknown, now: string): OnboardingSnapshot {
  if (snapshot.onboarding.currentStep === 'COMPLETED') {
    throw new DomainError('VALIDATION', 'O onboarding já foi concluído. Continue editando pelo ERP.')
  }
  const parsed = StepPayloadSchemas[step].safeParse(rawPayload)
  if (!parsed.success) {
    throw new DomainError('VALIDATION', 'Revise os campos destacados.', zodFieldErrors(parsed.error.issues))
  }

  const s: OnboardingSnapshot = structuredClone(snapshot)

  switch (step) {
    case 'IDENTITY': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.IDENTITY.parse>
      s.company.name = p.name
      s.company.slug = p.slug ? p.slug : slugify(p.name)
      if (p.registrationDocument !== undefined) s.company.registrationDocument = blankToNull(p.registrationDocument, null)
      if (p.logo !== undefined) s.company.brand.logo = p.logo
      trackSkipped(s, [
        ['company.registrationDocument', s.company.registrationDocument],
        ['company.logo', s.company.brand.logo],
      ])
      break
    }
    case 'BUSINESS': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.BUSINESS.parse>
      const niche = p.niche ?? null
      if (niche && !NICHES_BY_TYPE[p.businessType].includes(niche)) {
        throw new DomainError('VALIDATION', 'Esse segmento não combina com o tipo escolhido.', { niche: 'Escolha um segmento da lista.' })
      }
      s.setup.businessType = p.businessType
      s.setup.businessNiche = niche
      if (p.priorities !== undefined) s.setup.priorities = [...new Set(p.priorities)]
      if (p.routine !== undefined) s.setup.routine = p.routine
      break
    }
    case 'OPERATION': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.OPERATION.parse>
      s.setup.operationModes = normalizeModes(p.operationModes ?? modesFromOperationType(p.operationType ?? null))
      s.setup.operationType = deriveOperationType(s.setup.operationModes)
      break
    }
    case 'LOCALIZATION': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.LOCALIZATION.parse>
      s.setup.localization = {
        city: p.city,
        country: p.country,
        currency: p.currency ?? s.setup.localization.currency,
        language: p.language ?? s.setup.localization.language,
        timezone: p.timezone || s.setup.localization.timezone,
      }
      break
    }
    case 'MODULES': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.MODULES.parse>
      const next = MODULE_ORDER.filter((m) => p.modules.includes(m))
      s.setup.modules = next
      s.setup.modulesSource = next.join() === s.setup.recommendedModules.join() ? 'RECOMMENDED' : 'EXPLICIT'
      addRequiredModules(s)
      break
    }
    case 'INTEGRATIONS': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.INTEGRATIONS.parse>
      s.setup.integrations = [...new Set(p.integrations)]
      break
    }
    case 'APPS': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.APPS.parse>
      s.setup.apps = normalizeApps(p.apps)
      addRequiredModules(s)
      break
    }
    case 'APPEARANCE': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.APPEARANCE.parse>
      if (!isRegisteredTheme(p.themeSystem, p.theme)) {
        throw new DomainError('VALIDATION', 'Escolha uma aparência válida.', { theme: 'Tema indisponível.' })
      }
      s.setup.appearance = { themeSystem: p.themeSystem, layout: p.layout, ...normalizeAppearance(p.theme, p.colorMode ?? s.setup.appearance.colorMode) }
      break
    }
    case 'STORE': {
      if (!storeEnabled(s)) throw new DomainError('VALIDATION', 'O módulo Loja não está ativo para esta empresa.')
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.STORE.parse>
      if (p.displayName !== undefined) {
        s.store.displayName = p.displayName
        s.store.displayNameInherited = p.displayName === s.company.name
      }
      s.store.storeSlug = p.storeSlug
      if (p.subdomainEnabled !== undefined) s.store.addressSettings.subdomainEnabled = p.subdomainEnabled
      break
    }
    case 'STORE_LOOK': {
      if (!storeEnabled(s)) throw new DomainError('VALIDATION', 'O módulo Loja não está ativo para esta empresa.')
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.STORE_LOOK.parse>
      s.store.draftPreset = p.preset
      s.store.draftHeadline = p.headline
      s.store.draftDescription = p.description
      s.store.draftAnnouncement = blankToNull(p.announcement, s.store.draftAnnouncement)
      s.store.draftHeroImageUrl = blankToNull(p.heroImageUrl, s.store.draftHeroImageUrl)
      s.store.draftVersion += 1
      s.store.setupLevel = 'CONFIGURED'
      trackSkipped(s, [
        ['store.announcement', s.store.draftAnnouncement],
        ['store.heroImageUrl', s.store.draftHeroImageUrl],
      ])
      break
    }
    case 'PLAN': {
      const p = parsed.data as ReturnType<typeof StepPayloadSchemas.PLAN.parse>
      const code = p.couponCode ? normalizePlatformCode(p.couponCode) : ''
      if (code) {
        const result = evaluatePlatformCoupon(code, p.planId)
        if (!result.ok) throw new DomainError('VALIDATION', result.reason, { couponCode: result.reason })
      }
      s.activation.selectedPlanId = p.planId
      s.activation.couponCode = code || null
      s.activation.status = 'SELECTED'
      break
    }
    case 'REVIEW': {
      const missing = requiredSteps(s).filter((r) => !s.onboarding.completedSteps.includes(r))
      if (missing.length) throw new DomainError('INCOMPLETE', 'Ainda faltam algumas cenas.', {}, missing)
      break
    }
  }

  if (step === 'BUSINESS' || step === 'OPERATION') {
    s.setup.recommendedModules = recommendModules(s.setup.businessType, s.setup.operationModes, s.setup.businessNiche, intakeSignals(s.setup))
    if (s.setup.modulesSource === 'RECOMMENDED') s.setup.modules = s.setup.recommendedModules
  }
  ensureMinimalStore(s)

  if (!s.onboarding.completedSteps.includes(step)) s.onboarding.completedSteps.push(step)
  if (!storeEnabled(s)) s.onboarding.completedSteps = s.onboarding.completedSteps.filter((c) => !STORE_STEPS.includes(c))
  s.onboarding.currentStep = nextStepAfter(s, step)
  s.onboarding = bump(s.onboarding, now)
  return s
}

export function setMode(snapshot: OnboardingSnapshot, mode: OnboardingMode, now: string): OnboardingSnapshot {
  const s = structuredClone(snapshot)
  if (s.onboarding.mode === mode) return s
  s.onboarding.mode = mode
  const steps = visibleSteps(mode, storeEnabled(s))
  if (s.onboarding.currentStep !== 'COMPLETED' && !steps.includes(s.onboarding.currentStep)) {
    s.onboarding.currentStep = steps.find((st) => !s.onboarding.completedSteps.includes(st)) ?? 'REVIEW'
  }
  s.onboarding = bump(s.onboarding, now)
  return s
}

/** Installed apps pull the ERP modules they read from (e.g. CRM → Clientes). Never removes. */
function addRequiredModules(s: OnboardingSnapshot) {
  const need = modulesRequiredByApps(s.setup.apps ?? [])
  if (need.every((m) => s.setup.modules.includes(m))) return
  s.setup.modules = MODULE_ORDER.filter((m) => s.setup.modules.includes(m) || need.includes(m))
  s.setup.modulesSource = 'EXPLICIT'
}

/**
 * Composition after (or during) onboarding: add modules, install/remove apps, update chosen
 * integrations. Never removes a module (that is `modulesOff`, data-preserving) and never touches
 * answers of other steps. Idempotent: the same input twice yields the same snapshot (no bump).
 */
export function applyComposition(snapshot: OnboardingSnapshot, raw: unknown, now: string): OnboardingSnapshot {
  const parsed = CompositionInputSchema.safeParse(raw)
  if (!parsed.success) throw new DomainError('VALIDATION', 'Nada para atualizar.', zodFieldErrors(parsed.error.issues))
  const input: CompositionInput = parsed.data
  const s = structuredClone(snapshot)
  if (input.addModules) {
    const next = MODULE_ORDER.filter((m) => s.setup.modules.includes(m) || input.addModules?.includes(m))
    if (next.join() !== s.setup.modules.join()) {
      s.setup.modules = next
      s.setup.modulesSource = 'EXPLICIT'
    }
  }
  if (input.apps) {
    s.setup.apps = normalizeApps(input.apps)
    addRequiredModules(s)
  }
  if (input.integrations) s.setup.integrations = [...new Set(input.integrations)]
  if (JSON.stringify(s.setup) === JSON.stringify(snapshot.setup)) return snapshot
  // Adding the store later still gets a publishable minimal draft (name/slug inherited).
  if (storeEnabled(s)) ensureMinimalStore(s)
  s.onboarding = bump(s.onboarding, now)
  // After the onboarding, every effective change is versioned (the journey itself is not history).
  const before = compositionOf(snapshot.setup)
  const after = compositionOf(s.setup)
  if (snapshot.onboarding.currentStep === 'COMPLETED' && !isEmptyDiff(diffComposition(before, after))) {
    s.compositionLog = appendRevision(snapshot.compositionLog, { version: s.onboarding.version, at: now, kind: 'change', before, after, undoneAt: null })
  }
  return s
}

/**
 * Undo of the newest composition change: restores its `before` as a NEW revision (history is
 * append-only). Refuses when nothing is undoable or the composition drifted since that change.
 */
export function undoLastComposition(snapshot: OnboardingSnapshot, now: string): OnboardingSnapshot {
  const target = undoableRevision(snapshot)
  if (!target) throw new DomainError('VALIDATION', 'Não há mudança para desfazer.')
  const s = structuredClone(snapshot)
  s.setup.modules = MODULE_ORDER.filter((m) => target.before.modules.includes(m))
  s.setup.apps = normalizeApps(target.before.apps)
  s.setup.integrations = [...target.before.integrations]
  s.setup.modulesSource = 'EXPLICIT'
  s.onboarding = bump(s.onboarding, now)
  const log = (snapshot.compositionLog ?? []).map((r) => (r.version === target.version ? { ...r, undoneAt: now } : r))
  s.compositionLog = appendRevision(log, { version: s.onboarding.version, at: now, kind: 'undo', before: target.after, after: target.before, undoes: target.version, undoneAt: null })
  return s
}

/** Theme, density and language. Allowed during and after onboarding. */
export function setPreferences(snapshot: OnboardingSnapshot, input: PreferencesInput, now: string): OnboardingSnapshot {
  const s = structuredClone(snapshot)
  const themeSystem = input.themeSystem ?? s.setup.appearance.themeSystem
  const theme = input.theme ?? s.setup.appearance.theme
  if (!isRegisteredTheme(themeSystem, theme)) {
    throw new DomainError('VALIDATION', 'Escolha uma aparência válida.', { theme: 'Tema indisponível.' })
  }
  s.setup.appearance = {
    themeSystem,
    layout: input.layout ?? s.setup.appearance.layout,
    ...normalizeAppearance(theme, input.colorMode ?? s.setup.appearance.colorMode),
  }
  if (input.language) s.setup.localization.language = input.language
  s.onboarding = bump(s.onboarding, now)
  return s
}

/** Activation: free plans activate now; paid plans wait for a confirmed payment. */
export function completeOnboarding(
  snapshot: OnboardingSnapshot,
  now: string,
  billing: { providerId: string } = { providerId: 'none' },
): OnboardingSnapshot {
  if (snapshot.onboarding.currentStep === 'COMPLETED') return snapshot
  const missing = [...requiredSteps(snapshot), 'REVIEW' as const].filter((r) => !snapshot.onboarding.completedSteps.includes(r))
  if (missing.length) throw new DomainError('INCOMPLETE', 'Ainda faltam algumas cenas.', {}, missing)
  const s = structuredClone(snapshot)
  const plan: PlanId = s.activation.selectedPlanId ?? 'FREE'
  if (isPaidPlan(plan)) {
    s.activation = { ...s.activation, status: 'PENDING_PAYMENT', effectivePlanId: 'FREE', provider: billing.providerId }
  } else {
    s.activation = { ...s.activation, selectedPlanId: plan, status: 'ACTIVE', effectivePlanId: plan, activatedAt: now }
  }
  s.company.status = 'ACTIVE'
  s.onboarding.currentStep = 'COMPLETED'
  s.onboarding.completedAt = now
  s.onboarding = bump(s.onboarding, now)
  return s
}

/** Entry point for a verified PSP webhook. The only path that turns a paid plan ACTIVE. */
export function confirmPayment(
  snapshot: OnboardingSnapshot,
  event: { planId: PlanId; reference: string; verified: boolean },
  now: string,
): OnboardingSnapshot {
  const { activation } = snapshot
  if (!event.verified) throw new DomainError('VALIDATION', 'Pagamento não verificado.')
  if (activation.status !== 'PENDING_PAYMENT' || activation.selectedPlanId !== event.planId) {
    throw new DomainError('VALIDATION', 'Não há pagamento pendente para esse plano.')
  }
  const s = structuredClone(snapshot)
  s.activation = { ...s.activation, status: 'ACTIVE', effectivePlanId: event.planId, checkoutReference: event.reference, activatedAt: now }
  s.onboarding = bump(s.onboarding, now)
  return s
}

/**
 * Applies a subscription verified server-side with the PSP (checkout return or webhook).
 * Works for onboarding (PENDING_PAYMENT) and later upgrades/downgrades. Idempotent per reference.
 */
export function applyVerifiedSubscription(
  snapshot: OnboardingSnapshot,
  event: { planId: PlanId; reference: string; customerId: string | null; provider: string; verified: boolean },
  now: string,
): OnboardingSnapshot {
  if (!event.verified) throw new DomainError('VALIDATION', 'Pagamento não verificado.')
  const { activation } = snapshot
  if (activation.checkoutReference === event.reference && activation.effectivePlanId === event.planId) return snapshot
  const s = structuredClone(snapshot)
  s.activation = {
    ...s.activation,
    status: 'ACTIVE',
    selectedPlanId: event.planId,
    effectivePlanId: event.planId,
    provider: event.provider,
    checkoutReference: event.reference,
    customerId: event.customerId ?? s.activation.customerId ?? null,
    activatedAt: now,
  }
  s.onboarding = bump(s.onboarding, now)
  return s
}

/** Explicit publication: never triggered by onboarding steps. Creates an immutable version id. */
export function publishStore(snapshot: OnboardingSnapshot, now: string, versionId: string): OnboardingSnapshot {
  const { store } = snapshot
  if (!storeEnabled(snapshot)) throw new DomainError('VALIDATION', 'O módulo Loja não está ativo.')
  if (!store.storeSlug || !store.draftHeadline || !store.draftDescription || !store.displayName) {
    throw new DomainError('INCOMPLETE', 'Configure a loja antes de publicar.', {}, ['STORE_LOOK'])
  }
  const s = structuredClone(snapshot)
  s.store.isPublished = true
  s.store.publishedAt = now
  s.store.version += 1
  s.store.publishedVersionId = versionId
  s.store.description = s.store.draftDescription
  s.onboarding = bump(s.onboarding, now)
  return s
}

export function markFirstEntry(snapshot: OnboardingSnapshot, now: string): OnboardingSnapshot {
  if (snapshot.experience.firstEntryAt) return snapshot
  const s = structuredClone(snapshot)
  s.experience.firstEntryAt = now
  s.onboarding = bump(s.onboarding, now)
  return s
}

export function updateTraining(
  snapshot: OnboardingSnapshot,
  input: { status: TrainingStatus; tourId?: string },
  now: string,
): OnboardingSnapshot {
  const s = structuredClone(snapshot)
  const tours = new Set(s.experience.training.completedTours)
  if (input.tourId && input.status === 'COMPLETED') tours.add(input.tourId)
  s.experience.training = { status: input.status, completedTours: [...tours], updatedAt: now }
  s.onboarding = bump(s.onboarding, now)
  return s
}

/**
 * Legacy shared-contract adapter (DEPRECATED source).
 * establishmentType/operationMode map onto the canonical businessType/operationModes.
 * serviceRadiusKm has no persistent delivery domain yet, so it is reported as dropped.
 */
export function fromLegacySeuMeiExtension(legacy: {
  establishmentType?: 'bar' | 'restaurant' | 'club' | 'cafe' | 'other'
  operationMode?: 'dine-in' | 'delivery' | 'both'
  serviceRadiusKm?: number
}): { businessType?: BusinessType; operationType?: OperationType; operationModes?: OperationMode[]; dropped: string[] } {
  const businessType: BusinessType | undefined = legacy.establishmentType
    ? legacy.establishmentType === 'other'
      ? 'OTHER'
      : 'FOOD'
    : undefined
  const operationModes: OperationMode[] | undefined =
    legacy.operationMode === 'dine-in'
      ? ['PHYSICAL']
      : legacy.operationMode === 'delivery'
        ? ['ONLINE']
        : legacy.operationMode === 'both'
          ? ['PHYSICAL', 'ONLINE']
          : undefined
  return {
    businessType,
    operationType: operationModes ? (deriveOperationType(operationModes) ?? undefined) : undefined,
    operationModes,
    dropped: legacy.serviceRadiusKm !== undefined ? ['serviceRadiusKm'] : [],
  }
}
