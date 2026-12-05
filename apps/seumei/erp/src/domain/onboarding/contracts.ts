import { z } from 'zod'
import { PlanIdSchema } from '@/domain/billing/plans'

/**
 * Canonical SeuMei onboarding contract (v4).
 * v4 evolves v3 in place: adds `appearance.colorMode` (light/dark/system) and the ERP
 * home experience (`experience.checklist`, `experience.home`). Every v2/v3 field keeps its meaning.
 * Legacy-only fields are derived (see `operationType`) so older readers keep working.
 */

export const ONBOARDING_CONTRACT_VERSION = 4 as const

export const OnboardingModeSchema = z.enum(['SIMPLE', 'ADVANCED'])
export const BusinessTypeSchema = z.enum(['RETAIL', 'FOOD', 'SERVICES', 'OTHER'])
export const BusinessNicheSchema = z.enum([
  'RESTAURANT',
  'BURGER',
  'CAFE',
  'BAKERY',
  'GENERAL_STORE',
  'CONSTRUCTION',
  'FASHION',
  'PROFESSIONAL',
  'MAINTENANCE',
  'BEAUTY',
])
/** Legacy single-choice operation (v2). Derived from `operationModes` in v3. */
export const OperationTypeSchema = z.enum(['PHYSICAL_STORE', 'ONLINE_STORE', 'SERVICE', 'HYBRID'])
/** v3: combinable sales/service channels. */
export const OperationModeSchema = z.enum(['PHYSICAL', 'ONLINE', 'ON_SITE'])
/** V2 intake: what the person most wants to organize (up to 2). Optional; feeds the archetype. */
export const PrioritySchema = z.enum(['SALES', 'MONEY', 'STOCK', 'CUSTOMERS', 'SCHEDULE'])
/** No practical cap anymore: the person can mark every priority; the rest is configured later. */
export const MAX_PRIORITIES = 12
/** V2 intake: day-to-day shape of the operation. Optional; suggests density and mode. */
export const RoutineSchema = z.enum(['SOLO', 'TEAM', 'HIGH_VOLUME', 'MADE_TO_ORDER'])
export const CountrySchema = z.enum(['BR'])
export const CurrencySchema = z.enum(['BRL', 'USD', 'EUR'])
export const LanguageSchema = z.enum(['pt-BR', 'en-US', 'es'])
export const ModuleKeySchema = z.enum(['catalog', 'orders', 'stock', 'restaurant', 'customers', 'finance', 'store'])
/**
 * v4.1 (additive): SeuMei applications installed for the company. `erp` is the base product and is
 * always present; the others are opt-in and only reach the apps menu when installed.
 */
export const InstallableAppIdSchema = z.enum(['erp', 'crm', 'matrizlib'])
export type InstallableAppId = z.infer<typeof InstallableAppIdSchema>
/** Apps that are part of every company and can never be removed. */
export const LOCKED_APPS: readonly InstallableAppId[] = ['erp']
/** Snapshots saved before the APPS step keep the menu they always had (ERP + MatrizLib). */
export const LEGACY_DEFAULT_APPS: readonly InstallableAppId[] = ['erp', 'matrizlib']
/** System density. Same field as v2 `layout`; only the UI name changed. */
export const LayoutSchema = z.enum(['standard', 'compact'])
/** v4: light/dark/system, independent from the theme family. */
export const ColorModeSchema = z.enum(['light', 'dark', 'system'])
export const StorePresetSchema = z.enum([
  'COSMIC_DINER',
  'BRAZILIAN_WARMTH',
  'MARKET_FRESH',
  'MINIMAL',
  'NOIR',
  'BOUTIQUE',
  'BOLD_COMMERCE',
  'SOFT_STUDIO',
  'INDUSTRIAL',
  'LITORAL',
])
export const CompanyStatusSchema = z.enum(['ONBOARDING', 'ACTIVE'])
export const ActivationStatusSchema = z.enum(['NOT_SELECTED', 'SELECTED', 'ACTIVE', 'PENDING_PAYMENT'])

export type OnboardingMode = z.infer<typeof OnboardingModeSchema>
export type BusinessType = z.infer<typeof BusinessTypeSchema>
export type BusinessNiche = z.infer<typeof BusinessNicheSchema>
export type OperationType = z.infer<typeof OperationTypeSchema>
export type OperationMode = z.infer<typeof OperationModeSchema>
export type Priority = z.infer<typeof PrioritySchema>
export type Routine = z.infer<typeof RoutineSchema>
export type Currency = z.infer<typeof CurrencySchema>
export type Language = z.infer<typeof LanguageSchema>
export type ModuleKey = z.infer<typeof ModuleKeySchema>
export type Layout = z.infer<typeof LayoutSchema>
export type ColorMode = z.infer<typeof ColorModeSchema>
export type StorePreset = z.infer<typeof StorePresetSchema>
export type ActivationStatus = z.infer<typeof ActivationStatusSchema>

export const STEP_IDS = [
  'IDENTITY',
  'BUSINESS',
  'OPERATION',
  'LOCALIZATION',
  'MODULES',
  'INTEGRATIONS',
  'APPS',
  'APPEARANCE',
  'STORE',
  'STORE_LOOK',
  'PLAN',
  'REVIEW',
] as const
export const StepIdSchema = z.enum(STEP_IDS)
export type StepId = z.infer<typeof StepIdSchema>
export type CurrentStep = StepId | 'COMPLETED'

/** Journey context each step belongs to. Company and Store are configured separately. */
export type StepContext = 'COMPANY' | 'STORE' | 'ACTIVATION'
export const STEP_CONTEXT: Record<StepId, StepContext> = {
  IDENTITY: 'COMPANY',
  BUSINESS: 'COMPANY',
  OPERATION: 'COMPANY',
  LOCALIZATION: 'COMPANY',
  MODULES: 'COMPANY',
  INTEGRATIONS: 'COMPANY',
  APPS: 'COMPANY',
  APPEARANCE: 'COMPANY',
  STORE: 'STORE',
  STORE_LOOK: 'STORE',
  PLAN: 'ACTIVATION',
  REVIEW: 'ACTIVATION',
}

export const NICHES_BY_TYPE: Record<BusinessType, BusinessNiche[]> = {
  FOOD: ['RESTAURANT', 'BURGER', 'CAFE', 'BAKERY'],
  RETAIL: ['GENERAL_STORE', 'CONSTRUCTION', 'FASHION'],
  SERVICES: ['PROFESSIONAL', 'MAINTENANCE', 'BEAUTY'],
  OTHER: [],
}

const slugRule = z
  .string()
  .trim()
  .min(2, 'Use pelo menos 2 caracteres.')
  .max(60, 'Use no máximo 60 caracteres.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens.')

/** Structural only: the onboarding is not a fiscal system. */
const registrationDocumentRule = z
  .string()
  .trim()
  .max(32, 'Use no máximo 32 caracteres.')
  .regex(/^[0-9./\-\s]*$/, 'Use apenas números e pontuação de documento.')

/**
 * Minimal asset contract. Accepts local assets, https URLs and small inline images
 * (sandbox adapter). A storage adapter can later swap inline images for hosted URLs
 * without changing this shape.
 */
export const MAX_INLINE_IMAGE_CHARS = 450_000
export const AssetUrlSchema = z
  .string()
  .trim()
  .max(MAX_INLINE_IMAGE_CHARS, 'Imagem muito grande. Use uma imagem menor.')
  .refine(
    (v) => v.startsWith('/') || /^https:\/\/\S+$/.test(v) || /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(v),
    'Use uma imagem PNG, JPG ou WebP.',
  )
export const AssetRefSchema = z.object({ url: AssetUrlSchema, alt: z.string().trim().max(140).default('') })
export type AssetRef = z.infer<typeof AssetRefSchema>

const optionalHeroUrl = z
  .string()
  .trim()
  .refine((v) => v === '' || AssetUrlSchema.safeParse(v).success, 'Use uma URL https ou uma imagem enviada.')
  .optional()

export const StepPayloadSchemas = {
  IDENTITY: z.object({
    name: z.string().trim().min(2, 'O nome precisa de pelo menos 2 caracteres.').max(80, 'Use no máximo 80 caracteres.'),
    slug: slugRule.optional(),
    registrationDocument: registrationDocumentRule.optional(),
    logo: AssetRefSchema.nullable().optional(),
  }),
  BUSINESS: z.object({
    businessType: BusinessTypeSchema,
    niche: BusinessNicheSchema.nullable().optional(),
    /** V2 (optional): omitted keeps the stored value; [] clears it. */
    priorities: z.array(PrioritySchema).max(MAX_PRIORITIES).optional(),
    routine: RoutineSchema.nullable().optional(),
  }),
  OPERATION: z
    .object({
      operationModes: z.array(OperationModeSchema).min(1, 'Escolha pelo menos um jeito de atender.').optional(),
      /** v2 clients may still send the single legacy value. */
      operationType: OperationTypeSchema.optional(),
    })
    .refine((v) => v.operationModes || v.operationType, {
      message: 'Escolha pelo menos um jeito de atender.',
      path: ['operationModes'],
    }),
  LOCALIZATION: z.object({
    city: z.string().trim().min(2, 'Informe a cidade.').max(80),
    country: CountrySchema.default('BR'),
    currency: CurrencySchema.optional(),
    language: LanguageSchema.optional(),
    timezone: z.string().trim().max(64).optional(),
  }),
  MODULES: z.object({ modules: z.array(ModuleKeySchema).min(1, 'Escolha pelo menos um módulo.') }),
  /** Optional: [] means "configuro depois". Ids come from the integrations catalog. */
  INTEGRATIONS: z.object({ integrations: z.array(z.string().min(1).max(40)).max(60) }),
  /** ERP is always kept by the reducer, so `{ apps: [] }` means "only the ERP". */
  APPS: z.object({ apps: z.array(InstallableAppIdSchema).max(InstallableAppIdSchema.options.length) }),
  APPEARANCE: z.object({
    themeSystem: z.string().min(1),
    theme: z.string().min(1),
    layout: LayoutSchema,
    colorMode: ColorModeSchema.optional(),
  }),
  STORE: z.object({
    displayName: z.string().trim().min(2, 'Use pelo menos 2 caracteres.').max(80).optional(),
    storeSlug: slugRule,
    subdomainEnabled: z.boolean().optional(),
  }),
  STORE_LOOK: z.object({
    preset: StorePresetSchema,
    headline: z.string().trim().min(3, 'A headline precisa de 3 a 80 caracteres.').max(80, 'A headline precisa de 3 a 80 caracteres.'),
    description: z.string().trim().min(10, 'A descrição precisa de 10 a 280 caracteres.').max(280, 'A descrição precisa de 10 a 280 caracteres.'),
    announcement: z.string().trim().max(60, 'O aviso pode ter até 60 caracteres.').optional(),
    heroImageUrl: optionalHeroUrl,
  }),
  PLAN: z.object({ planId: PlanIdSchema, couponCode: z.string().trim().max(24, 'O cupom tem até 24 caracteres.').optional() }),
  REVIEW: z.object({ confirmed: z.literal(true) }),
} satisfies Record<StepId, z.ZodType>

export type StepPayload<S extends StepId> = z.input<(typeof StepPayloadSchemas)[S]>

export const SaveStepInputSchema = z.object({
  step: StepIdSchema,
  payload: z.unknown(),
  expectedVersion: z.number().int().nonnegative(),
  idempotencyKey: z.string().min(8).max(100),
})
export type SaveStepInput = z.infer<typeof SaveStepInputSchema>

/** "Monte pra mim": several steps saved atomically (all or nothing), then the journey lands on REVIEW. */
export const SaveStepsInputSchema = z.object({
  steps: z
    .array(z.object({ step: StepIdSchema.exclude(['REVIEW']), payload: z.unknown() }))
    .min(1)
    .max(STEP_IDS.length),
  expectedVersion: z.number().int().nonnegative(),
  idempotencyKey: z.string().min(8).max(100),
  /** V2 (optional): REVIEW (default, "Monte pra mim") or NEXT (first open scene, used by the intake). */
  land: z.enum(['REVIEW', 'NEXT']).optional(),
})
export type SaveStepsInput = z.infer<typeof SaveStepsInputSchema>

/** Google tag IDs: GA4 (G-), Google Ads (AW-), Google tag (GT-) or Floodlight (DC-). */
export const GTAG_ID_PATTERN = /^(G|AW|GT|DC)-[A-Z0-9]{4,20}$/
export const TrackingInputSchema = z.object({
  gtagId: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => GTAG_ID_PATTERN.test(v), 'Use um ID como G-XXXXXXX ou AW-XXXXXXX.')
    .nullable(),
})

/** System preferences: editable during and after onboarding, never advance steps. */
export const PreferencesInputSchema = z
  .object({
    themeSystem: z.string().min(1).optional(),
    theme: z.string().min(1).optional(),
    layout: LayoutSchema.optional(),
    language: LanguageSchema.optional(),
    colorMode: ColorModeSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar.')
export type PreferencesInput = z.infer<typeof PreferencesInputSchema>

/**
 * Composition after onboarding: everything chosen in the journey can be extended later
 * (modules, apps, integrations). Each field is optional; omitted = unchanged.
 * Modules here are only ADDED (switching off lives in Configurações → Módulos, `modulesOff`).
 */
export const CompositionInputSchema = z
  .object({
    addModules: z.array(ModuleKeySchema).max(ModuleKeySchema.options.length).optional(),
    apps: z.array(InstallableAppIdSchema).max(InstallableAppIdSchema.options.length).optional(),
    integrations: z.array(z.string().min(1).max(40)).max(60).optional(),
  })
  .refine((v) => v.addModules !== undefined || v.apps !== undefined || v.integrations !== undefined, 'Nada para atualizar.')
export type CompositionInput = z.infer<typeof CompositionInputSchema>

export const TrainingStatusSchema = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED'])
export type TrainingStatus = z.infer<typeof TrainingStatusSchema>

/** --- Persisted aggregates (one shape per semantic) --- */

export interface Company {
  id: string
  tenantId: string
  name: string
  slug: string
  registrationDocument: string | null
  status: z.infer<typeof CompanyStatusSchema>
  /** Internal infrastructure tier. Commercial plan lives in `activation`. */
  plan: 'sandbox'
  /** Company brand. Not the store's visual identity. */
  brand: { logo: AssetRef | null }
}

export interface CompanySetup {
  businessType: BusinessType | null
  businessNiche: BusinessNiche | null
  operationModes: OperationMode[]
  /** V2 intake (optional: snapshots saved before it simply lack these). */
  priorities?: Priority[]
  routine?: Routine | null
  /** Derived from `operationModes` for v2 readers. Never written directly. */
  operationType: OperationType | null
  localization: {
    city: string | null
    country: 'BR'
    currency: Currency
    language: Language
    timezone: string
  }
  modules: ModuleKey[]
  recommendedModules: ModuleKey[]
  modulesSource: 'RECOMMENDED' | 'EXPLICIT'
  /** Optional (older snapshots lack it): integration ids chosen in the onboarding. */
  integrations?: string[]
  /** v4.1 optional: installed SeuMei apps. Missing = LEGACY_DEFAULT_APPS. Always contains `erp` once written. */
  apps?: InstallableAppId[]
  /** Optional: Google tag (gtag.js) injected on the public pages when set. */
  tracking?: { gtagId: string | null; updatedAt: string | null }
  appearance: { themeSystem: string; theme: string; layout: Layout; colorMode: ColorMode }
}

export interface StorePublicationDraft {
  tenantId: string
  companyId: string
  storeSlug: string | null
  displayName: string | null
  displayNameInherited: boolean
  description: string | null
  isPublished: boolean
  version: number
  publishedAt: string | null
  draftPreset: StorePreset
  draftHeadline: string | null
  draftAnnouncement: string | null
  draftDescription: string | null
  draftHeroImageUrl: string | null
  draftVersion: number
  publishedVersionId: string | null
  addressSettings: { subdomainEnabled: boolean }
  /** MINIMAL: created automatically (modo Simples). CONFIGURED: user went through the store flow. */
  setupLevel: 'MINIMAL' | 'CONFIGURED'
}

export interface Activation {
  selectedPlanId: z.infer<typeof PlanIdSchema> | null
  /** Plan whose entitlements apply right now. Paid plans only apply after confirmed payment. */
  effectivePlanId: z.infer<typeof PlanIdSchema>
  status: ActivationStatus
  provider: string | null
  checkoutReference: string | null
  activatedAt: string | null
  /** SeuMei subscription coupon (never a store coupon). Optional for older snapshots. */
  couponCode?: string | null
  /** PSP customer id (e.g. Stripe `cus_…`), needed to open the billing portal. */
  customerId?: string | null
}

export interface Experience {
  firstEntryAt: string | null
  training: { status: TrainingStatus; completedTours: string[]; updatedAt: string | null }
  /** v4: getting-started tasks completed in the ERP (ids from the home domain). */
  checklist: { completed: string[]; updatedAt: string | null }
  /**
   * v4: the "Início" page exists only while the company is getting started.
   * It retires on COMPLETION (tour + every applicable task) or when the USER ends it; it can be reactivated.
   */
  home: { retiredAt: string | null; retiredBy: 'COMPLETION' | 'USER' | null }
}

export interface CompanyOnboarding {
  companyId: string
  contractVersion: typeof ONBOARDING_CONTRACT_VERSION
  mode: OnboardingMode
  version: number
  currentStep: CurrentStep
  completedSteps: StepId[]
  skippedFields: string[]
  updatedAt: string
  completedAt: string | null
}

/** What the composition layer controls: modules chosen, apps installed, integrations selected. */
export interface CompositionState {
  modules: ModuleKey[]
  apps: InstallableAppId[]
  integrations: string[]
}

/**
 * One entry of the versioned composition log. `version` is the snapshot version it produced, so
 * every change is traceable and undo is a new revision (never a rewrite of history).
 */
export interface CompositionRevision {
  version: number
  at: string
  kind: 'change' | 'undo'
  before: CompositionState
  after: CompositionState
  /** For `undo`: the revision it reverted. */
  undoes?: number
  /** For `change`: when it was undone (it stays in the log). */
  undoneAt: string | null
}

export interface OnboardingSnapshot {
  company: Company
  setup: CompanySetup
  store: StorePublicationDraft
  activation: Activation
  experience: Experience
  onboarding: CompanyOnboarding
  /** v4.2 optional: composition changes after the onboarding, newest first (capped). */
  compositionLog?: CompositionRevision[]
}

export type ActionResult =
  | { ok: true; snapshot: OnboardingSnapshot; replayed?: boolean }
  | { ok: false; code: 'CONFLICT'; message: string; snapshot: OnboardingSnapshot }
  | { ok: false; code: 'VALIDATION'; message: string; fieldErrors: Record<string, string> }
  | { ok: false; code: 'SLUG_TAKEN'; message: string; fieldErrors: Record<string, string> }
  | { ok: false; code: 'INCOMPLETE'; message: string; missing: StepId[] }
  | { ok: false; code: 'UNKNOWN'; message: string }
