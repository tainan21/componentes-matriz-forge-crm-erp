'use client'

import { ArrowLeft, ArrowRight, Eye, Info, Loader2, Maximize2, Minimize2, X } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  changeModeAction,
  finishOnboardingAction,
  publishStoreAction,
  restartSandboxAction,
  saveStepAction,
  saveStepsAction,
  saveStoreEditsAction,
  updatePreferencesAction,
} from '@/actions/onboarding'
import { businessArchetype } from '@/domain/archetype/archetype'
import { Drawer } from '@matriz/blocks'
import { cn } from '@matriz/react-utils'
import { AutoBuildCard } from './auto-build-card'
import { INTAKE_INTEGRATIONS_BLOCK, INTAKE_LAST_BLOCK, type IntakeAnswers, IntakeFlow } from './intake'
import { autoBuildDraft, autoBuildSteps } from './auto-build'
import {
  type ActionResult,
  type Language,
  type OnboardingMode,
  type OnboardingSnapshot,
  STEP_CONTEXT,
  type StepId,
  StepPayloadSchemas,
} from '@/domain/onboarding/contracts'
import { CONTEXTS, IDENTITY_PARTS, SCENES, SIMPLE_MODE_NOTICE } from '@/domain/onboarding/copy'
import { firstOpenStep, visibleSteps } from '@/domain/onboarding/domain'
import { EASE, contextVariants, forwardVariants } from '@matriz/tokens'
import { type ColorMode, DEFAULT_THEME, applyGrammar, designSystemForTheme } from '@matriz/themes'
import { GRAMMAR_COOKIE, cookieAttrs, encodeGrammarCookie } from '@/domain/theme/shell'
import { applyLookWithReveal } from '../theme-reveal'
import { AvatarMenu, ColorModeToggle, ConflictDialog, LanguageMenu, ModeSwitch, OnboardingTopBar, type SaveState, SaveIndicator, SceneRail } from './chrome'
import { type Draft, archetypeInput, draftFromSnapshot, editDraft, payloadFor } from './draft'
import { ErpPreview } from './erp-preview'
import { IdentitySpecimen } from './identity-specimen'
import { BusinessScene, IdentityScene, LocalizationScene, OperationScene } from './scenes/company-scenes'
import { CompletedScene } from './scenes/completed-scene'
import { PlanScene } from './scenes/plan-scene'
import { ReviewScene } from './scenes/review-scene'
import { AppearanceScene, ModulesScene } from './scenes/setup-scenes'
import { StoreLookScene, StoreScene } from './scenes/store-scene'
import { StorePreview } from './store-preview'
import { StorefrontFacade } from './storefront-facade'
import { StylePreviewStage } from './style-preview-stage'
import { IntegrationsScene } from './scenes/integrations-scene'
import { AppsScene } from './scenes/apps-scene'

type Active = StepId | 'COMPLETED'
type IdentityPart = 0 | 1

/** BUSINESS, OPERATION and INTEGRATIONS are answered by the intake: editing them reopens the right block. */
const INTAKE_BLOCK: Partial<Record<StepId, number>> = { BUSINESS: 0, OPERATION: 1, INTEGRATIONS: INTAKE_INTEGRATIONS_BLOCK }
const CLOSED_INTAKE = { open: false, block: 0, editing: false }

/** Where to land after a save: never on a scene that is already answered (e.g. the intake ones). */
function landingStep(s: OnboardingSnapshot): Active {
  const cur = s.onboarding.currentStep
  if (cur === 'COMPLETED' || cur === 'REVIEW') return cur
  if (cur in INTAKE_BLOCK || s.onboarding.completedSteps.includes(cur)) return firstOpenStep(s)
  return cur
}

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {}
  for (const i of issues) out[i.path.map(String).join('.') || '_'] ??= i.message
  return out
}

function newKey() {
  return crypto.randomUUID()
}

export function OnboardingExperience({
  initialSnapshot,
  checkoutAvailable,
}: {
  initialSnapshot: OnboardingSnapshot
  checkoutAvailable: boolean
}) {
  const reduce = useReducedMotion()
  const [snapshot, setSnapshot] = useState(initialSnapshot)
  const [draft, setDraft] = useState<Draft>(() => draftFromSnapshot(initialSnapshot))
  const [active, setActive] = useState<Active>(() => landingStep(initialSnapshot))
  const [identityPart, setIdentityPart] = useState<IdentityPart>(0)
  const [stageMax, setStageMax] = useState(false)

  useEffect(() => {
    if (!stageMax) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStageMax(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stageMax])
  const [intake, setIntake] = useState(() => ({
    ...CLOSED_INTAKE,
    open: initialSnapshot.onboarding.currentStep !== 'COMPLETED' && !initialSnapshot.onboarding.completedSteps.includes('BUSINESS'),
  }))
  const [modeTouched, setModeTouched] = useState(false)
  const themeTimer = useRef<number | null>(null)
  const [direction, setDirection] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [conflict, setConflict] = useState<OnboardingSnapshot | null>(null)
  const [missing, setMissing] = useState<StepId[]>([])
  const [publishError, setPublishError] = useState<string | null>(null)
  const [simpleNoticeDismissed, setSimpleNoticeDismissed] = useState(false)
  const [showResume, setShowResume] = useState(
    initialSnapshot.onboarding.completedSteps.length > 0 && initialSnapshot.onboarding.currentStep !== 'COMPLETED',
  )
  const [isPending, startTransition] = useTransition()
  const pending = useRef<{ fingerprint: string; key: string } | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const prefSeq = useRef(0)

  const mode = snapshot.onboarding.mode
  const hasStore = draft.modules.includes('store')
  const steps = visibleSteps(mode, hasStore)
  const completed = snapshot.onboarding.completedSteps
  const archetype = businessArchetype(archetypeInput(draft))
  const [previewOpen, setPreviewOpen] = useState(false)
  const [storeEditing, setStoreEditing] = useState(false)

  // Light/dark only flips the mode: the chosen theme (palette, type, shape) stays exactly the same.
  const [colorMode, setColorMode] = useState<ColorMode>(initialSnapshot.setup.appearance.colorMode)

  useEffect(() => {
    applyLookWithReveal({ theme: draft.theme, colorMode, layout: draft.layout, language: draft.language })
  }, [draft.theme, colorMode, draft.layout, draft.language])

  // A design system carries its grammar: painted live and mirrored in the cookie the ERP adopts on
  // first load. Frozen themes leave the grammar alone.
  const companyId = snapshot.company.id
  const systemGrammar = designSystemForTheme(draft.theme)?.grammar
  useEffect(() => {
    if (!systemGrammar) return
    applyGrammar(systemGrammar)
    document.cookie = `${GRAMMAR_COOKIE}=${encodeGrammarCookie(companyId, systemGrammar)}; ${cookieAttrs(31536000)}`
  }, [systemGrammar, companyId])

  function keyFor(fingerprint: string) {
    if (pending.current?.fingerprint === fingerprint) return pending.current.key
    pending.current = { fingerprint, key: newKey() }
    return pending.current.key
  }

  function adopt(next: OnboardingSnapshot) {
    setSnapshot(next)
    setDraft((prev) => ({ ...draftFromSnapshot(next), slugTouched: prev.slugTouched, storeSlugTouched: prev.storeSlugTouched, themeTouched: prev.themeTouched }))
  }

  /** Preferences must not wipe unsaved answers of the current step. */
  function adoptPreferences(next: OnboardingSnapshot) {
    setSnapshot(next)
    setColorMode(next.setup.appearance.colorMode)
    setDraft((prev) => ({
      ...prev,
      themeSystem: next.setup.appearance.themeSystem,
      theme: next.setup.appearance.theme,
      layout: next.setup.appearance.layout,
      language: next.setup.localization.language,
    }))
  }

  function go(step: Active, part: IdentityPart = 0) {
    setErrors({})
    setMessage(null)
    setShowResume(false)
    if (step !== 'COMPLETED' && step in INTAKE_BLOCK) {
      setIntake({ open: true, block: INTAKE_BLOCK[step] ?? 0, editing: true })
      return
    }
    const from = active === 'COMPLETED' ? steps.length : steps.indexOf(active)
    const to = step === 'COMPLETED' ? steps.length : steps.indexOf(step)
    setDirection(to >= from ? 1 : -1)
    setIdentityPart(step === 'IDENTITY' ? part : 0)
    setActive(step)
  }

  /** Saves the 5 intake answers (BUSINESS + OPERATION + INTEGRATIONS) atomically and lands on the first open scene. */
  function finishIntake(ans: IntakeAnswers) {
    if (isPending) return
    const firstTime = !completed.includes('BUSINESS')
    const businessType = ans.businessType ?? 'OTHER'
    const arch = businessArchetype({ ...ans, businessType })
    const next: Draft = {
      ...draft,
      businessType,
      niche: ans.niche,
      operationModes: ans.operationModes.length ? ans.operationModes : arch.suggestedModes,
      priorities: ans.priorities,
      integrations: ans.integrations,
      routine: ans.routine,
    }
    setDraft(next)
    setMessage(null)
    setSaveState('saving')
    startTransition(async () => {
      const res = await saveStepsAction({
        steps: (['BUSINESS', 'OPERATION', 'INTEGRATIONS'] as const).map((step) => ({ step, payload: payloadFor(step, next, mode) })),
        expectedVersion: snapshot.onboarding.version,
        idempotencyKey: newKey(),
        land: 'NEXT',
      })
      if (!handleResult(res) || !res.ok) return
      let latest = res.snapshot
      // The routine suggests the depth once, unless the person picked it on the first screen.
      if (firstTime && !modeTouched && arch.suggestedMode !== latest.onboarding.mode) {
        const moded = await changeModeAction(arch.suggestedMode, latest.onboarding.version)
        if (handleResult(moded) && moded.ok) latest = moded.snapshot
      }
      setIntake(CLOSED_INTAKE)
      setDirection(1)
      setIdentityPart(0)
      setActive(landingStep(latest))
    })
  }

  /** Brand color from the identity screen: applied live, persisted once the person stops dragging. */
  function persistThemeSoon(theme: string) {
    if (themeTimer.current) window.clearTimeout(themeTimer.current)
    themeTimer.current = window.setTimeout(() => persistPreferences({ theme }), 450)
  }

  function handleResult(res: ActionResult, onOk?: (s: OnboardingSnapshot) => void) {
    if (res.ok) {
      pending.current = null
      adopt(res.snapshot)
      setSaveState('saved')
      setMissing([])
      onOk?.(res.snapshot)
      return true
    }
    setSaveState('error')
    switch (res.code) {
      case 'CONFLICT':
        setConflict(res.snapshot)
        break
      case 'VALIDATION':
      case 'SLUG_TAKEN':
        pending.current = null
        setErrors(res.fieldErrors)
        setMessage(res.message)
        break
      case 'INCOMPLETE':
        setMissing(res.missing)
        setMessage(res.message)
        break
      default:
        setMessage(res.message)
    }
    return false
  }

  function autoBuild() {
    if (isPending) return
    const city = draft.city.trim()
    if (city.length < 2) {
      setErrors({ city: 'Informe a cidade.' })
      return
    }
    const built = autoBuildDraft(draft, archetype, { city })
    setDraft(built)
    setErrors({})
    setMessage(null)
    setSaveState('saving')
    const steps = autoBuildSteps(built, mode)
    startTransition(async () => {
      const res = await saveStepsAction({ steps, expectedVersion: snapshot.onboarding.version, idempotencyKey: newKey() })
      handleResult(res, () => go('REVIEW'))
    })
  }

  /** Step by step: the city screen pre-fills the next scenes with the suggestions, keeping explicit choices. */
  function suggestedDraft(): Draft {
    const built = autoBuildDraft(draft, archetype, { city: draft.city })
    return snapshot.setup.modulesSource === 'EXPLICIT' ? { ...built, modules: draft.modules, recommendedModules: draft.recommendedModules } : built
  }

  function submit(override?: Draft) {
    if (active === 'COMPLETED' || isPending) return
    const step = active
    const source = override ?? (step === 'LOCALIZATION' ? suggestedDraft() : draft)
    const payload = payloadFor(step, source, mode)
    const local = StepPayloadSchemas[step].safeParse(payload)
    if (!local.success) {
      setErrors(fieldErrorsFrom(local.error.issues))
      setMessage(null)
      return
    }
    if (step === 'IDENTITY' && identityPart < 1) {
      setErrors({})
      setDirection(1)
      setIdentityPart((p) => (p + 1) as IdentityPart)
      return
    }
    if (source !== draft) setDraft(source)
    setErrors({})
    setMessage(null)
    setSaveState('saving')
    const fingerprint = `${snapshot.onboarding.version}:${step}:${JSON.stringify(payload)}`
    const idempotencyKey = keyFor(fingerprint)

    startTransition(async () => {
      if (step !== 'REVIEW') {
        const res = await saveStepAction({ step, payload, expectedVersion: snapshot.onboarding.version, idempotencyKey })
        handleResult(res, (next) => go(landingStep(next)))
        return
      }
      let version = snapshot.onboarding.version
      // Simples skips the store scenes: give the minimal store a publishable draft from the suggestions.
      if (hasStore && snapshot.store.setupLevel === 'MINIMAL') {
        const built = autoBuildDraft(draft, archetype, { city: draft.city })
        const pre = await saveStepsAction({
          steps: (['STORE', 'STORE_LOOK'] as const).map((st) => ({ step: st, payload: payloadFor(st, built, mode) })),
          expectedVersion: version,
          idempotencyKey: newKey(),
        })
        if (!handleResult(pre) || !pre.ok) return
        version = pre.snapshot.onboarding.version
      }
      const res = await saveStepAction({ step, payload, expectedVersion: version, idempotencyKey: version === snapshot.onboarding.version ? idempotencyKey : newKey() })
      if (!handleResult(res) || !res.ok) return
      setSaveState('saving')
      const done = await finishOnboardingAction(res.snapshot.onboarding.version, newKey())
      handleResult(done, () => go('COMPLETED'))
    })
  }

  function switchMode(next: OnboardingMode) {
    setSaveState('saving')
    if (next === 'SIMPLE') setSimpleNoticeDismissed(false)
    startTransition(async () => {
      const res = await changeModeAction(next, snapshot.onboarding.version)
      handleResult(res, (s) => {
        const nextSteps = visibleSteps(s.onboarding.mode, s.setup.modules.includes('store'))
        if (active !== 'COMPLETED' && !nextSteps.includes(active)) go(s.onboarding.currentStep)
      })
    })
  }

  function persistPreferences(patch: { theme?: string; layout?: Draft['layout']; language?: Language; colorMode?: ColorMode }) {
    setSaveState('saving')
    const seq = ++prefSeq.current
    startTransition(async () => {
      const res = await updatePreferencesAction({ themeSystem: draft.themeSystem, ...patch })
      // Rapid toggles: only the newest answer may touch the screen, older ones would flip it back.
      if (seq !== prefSeq.current) return
      if (res.ok) {
        adoptPreferences(res.snapshot)
        setSaveState('saved')
      } else {
        setSaveState('error')
        setMessage(res.message)
      }
    })
  }

  /** Inline store editor on the final screen: validates both scenes, then saves them together. */
  function saveStoreInline() {
    if (isPending) return
    const steps = (['STORE', 'STORE_LOOK'] as const).map((step) => ({ step, payload: payloadFor(step, draft, mode) }))
    const issues = steps.flatMap(({ step, payload }) => {
      const r = StepPayloadSchemas[step].safeParse(payload)
      return r.success ? [] : r.error.issues
    })
    if (issues.length) {
      setErrors(fieldErrorsFrom(issues))
      return
    }
    setErrors({})
    setMessage(null)
    setSaveState('saving')
    startTransition(async () => {
      const res = await saveStoreEditsAction({ steps, expectedVersion: snapshot.onboarding.version, idempotencyKey: newKey() })
      if (handleResult(res)) setStoreEditing(false)
    })
  }

  function discardStoreInline() {
    setDraft((prev) => ({ ...draftFromSnapshot(snapshot), slugTouched: prev.slugTouched, storeSlugTouched: prev.storeSlugTouched, themeTouched: prev.themeTouched }))
    setErrors({})
    setStoreEditing(false)
  }

  function publish() {
    setPublishError(null)
    startTransition(async () => {
      const res = await publishStoreAction(snapshot.onboarding.version, keyFor(`publish:${snapshot.onboarding.version}`))
      if (!handleResult(res) && !res.ok && res.code !== 'CONFLICT') setPublishError(res.message)
    })
  }

  function back() {
    if (active === 'COMPLETED') return
    if (active === 'IDENTITY') {
      if (identityPart > 0) {
        setDirection(-1)
        setIdentityPart((p) => (p - 1) as IdentityPart)
      } else setIntake({ open: true, block: INTAKE_LAST_BLOCK, editing: true })
      return
    }
    // The intake scenes live before the identity now: going back skips them.
    const prev = steps.slice(0, steps.indexOf(active)).filter((s) => !(s in INTAKE_BLOCK)).at(-1)
    if (prev) go(prev, prev === 'IDENTITY' ? 1 : 0)
  }

  const onChange = (patch: Partial<Draft>) => {
    setDraft((d) => editDraft(d, patch))
    if (saveState !== 'saving') setSaveState('idle')
    if (active === 'APPEARANCE' && (patch.theme || patch.layout)) {
      persistPreferences({ theme: patch.theme, layout: patch.layout })
    }
    if (active === 'IDENTITY' && patch.theme) persistThemeSoon(patch.theme)
  }

  const sceneProps = { draft, mode, errors, onChange }
  const context = active === 'COMPLETED' ? 'ACTIVATION' : STEP_CONTEXT[active]
  const scene =
    active === 'COMPLETED'
      ? { title: 'Seu sistema está pronto.', lead: snapshot.setup.modules.includes('store') ? 'Falta só a sua loja.' : 'Tudo salvo.' }
      : active === 'IDENTITY'
        ? IDENTITY_PARTS[identityPart]
        : SCENES[active]
  const sceneKey = active === 'IDENTITY' ? `IDENTITY-${identityPart}` : active
  // The intake already answered its scenes: the rail and the progress only count what is left.
  const railSteps = steps.filter((s) => !(s in INTAKE_BLOCK))
  const stepIndex = active === 'COMPLETED' ? railSteps.length : railSteps.indexOf(active) + (active === 'IDENTITY' ? identityPart / 2 : 0)
  const progress = Math.min(1, (stepIndex + 1) / railSteps.length)
  const onModeSwitch = (m: OnboardingMode) => {
    setModeTouched(true)
    switchMode(m)
  }
  const lookControls = (compact: boolean) => (
    <>
      <ColorModeToggle
        compact={compact}
        mode={colorMode}
        onChange={(next) => {
          setColorMode(next)
          persistPreferences({ colorMode: next })
        }}
      />
      <LanguageMenu value={draft.language} disabled={isPending} onChange={(language) => persistPreferences({ language })} />
    </>
  )
  const conflictDialog = (
    <ConflictDialog
      open={conflict !== null}
      onRefresh={() => {
        if (!conflict) return
        adopt(conflict)
        go(landingStep(conflict))
        setConflict(null)
        setSaveState('idle')
      }}
    />
  )

  const showStore =
    hasStore &&
    (active === 'STORE' ||
      active === 'STORE_LOOK' ||
      (active === 'COMPLETED' && storeEditing) ||
      (mode === 'ADVANCED' && (active === 'PLAN' || active === 'REVIEW' || active === 'COMPLETED')))
  const stageKind = active === 'APPEARANCE' ? 'erp' : showStore ? 'store' : 'identity'
  const specimenStep: StepId = active === 'COMPLETED' ? 'REVIEW' : active
  const variants = forwardVariants(reduce)
  const stageVariants = contextVariants(reduce)

  const renderStage = (compact: boolean) => (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stageKind === 'identity' && active === 'IDENTITY' ? 'facade' : stageKind}
        variants={stageVariants}
        initial="hidden"
        animate="shown"
        exit="gone"
        transition={{ duration: 0.5, ease: EASE }}
        className="w-full"
      >
        {stageKind === 'store' ? (
          <StorePreview draft={draft} compact={compact} published={snapshot.store.isPublished} />
        ) : stageKind === 'erp' ? (
          <ErpPreview draft={draft} />
        ) : active === 'IDENTITY' && identityPart === 1 ? (
          <StylePreviewStage
            draft={draft}
            compact={compact}
            maximized={stageMax}
            onPickTheme={(theme) => onChange({ theme, themeSystem: DEFAULT_THEME.themeSystem, themeTouched: true })}
          />
        ) : active === 'IDENTITY' ? (
          <StorefrontFacade draft={draft} compact={compact} />
        ) : (
          <IdentitySpecimen draft={draft} step={specimenStep} compact={compact} />
        )}
      </motion.div>
    </AnimatePresence>
  )

  if (intake.open && active !== 'COMPLETED') {
    return (
      <>
        <IntakeFlow
          key={`${intake.block}-${intake.editing}`}
          initial={{
            businessType: draft.businessType,
            niche: draft.niche,
            operationModes: draft.operationModes,
            priorities: draft.priorities,
            integrations: draft.integrations,
            routine: draft.routine,
          }}
          startAt={intake.block}
          editing={intake.editing}
          askMode={!intake.editing && !completed.includes('BUSINESS')}
          mode={mode}
          onMode={onModeSwitch}
          controls={lookControls}
          pending={isPending}
          error={message}
          onDone={finishIntake}
          onClose={() => setIntake(CLOSED_INTAKE)}
        />
        {conflictDialog}
      </>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
        <OnboardingTopBar
          progress={progress}
          right={
            <>
              <SaveIndicator state={saveState} />
              {active !== 'COMPLETED' && <ModeSwitch mode={mode} disabled={isPending} onChange={onModeSwitch} />}
              {lookControls(true)}
              <AvatarMenu
                companyName={snapshot.company.name}
                onPreferences={mode === 'ADVANCED' && active !== 'COMPLETED' ? () => go('APPEARANCE') : undefined}
                signOutAction={restartSandboxAction}
              />
            </>
          }
          below={<SceneRail steps={railSteps} active={active} completed={completed} onSelect={(s) => go(s)} />}
        />

        <AnimatePresence initial={false}>
          {mode === 'SIMPLE' && active !== 'COMPLETED' && !simpleNoticeDismissed && !modeTouched ? (
            <motion.div
              key="simple"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-primary/15 bg-primary/[0.07] text-foreground"
              role="status"
            >
              <div className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-sm font-medium md:px-8 xl:px-12">
                <p className="flex items-center gap-2">
                  <Info className="size-4 shrink-0" aria-hidden="true" />
                  {SIMPLE_MODE_NOTICE}
                </p>
                <button type="button" onClick={() => setSimpleNoticeDismissed(true)} aria-label="Fechar aviso" className="rounded-full p-1">
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          ) : showResume ? (
            <motion.div
              key="resume"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-primary/15 bg-primary/[0.07] text-foreground"
            >
              <div className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-sm font-medium md:px-8 xl:px-12">
                <p>Bem-vindo de volta. Seguimos de onde parou.</p>
                <button type="button" onClick={() => setShowResume(false)} aria-label="Fechar aviso" className="rounded-full p-1">
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <main
          className={cn(
            'grid w-full flex-1 gap-8 px-4 pb-32 pt-6 md:px-8 lg:min-h-0 lg:gap-0 lg:p-0 lg:transition-[grid-template-columns] lg:duration-500 lg:ease-out',
            stageMax ? 'lg:grid-cols-[1fr_0fr]' : 'lg:grid-cols-[1.1fr_1fr]',
          )}
        >
          <section
            aria-label="Prévia"
            className="relative order-1 hidden min-h-0 min-w-0 flex-col items-center overflow-y-auto overscroll-contain border-r border-border/60 bg-muted/30 lg:flex lg:p-8 xl:p-12"
          >
            <button
              type="button"
              onClick={() => setStageMax((v) => !v)}
              aria-pressed={stageMax}
              aria-label={stageMax ? 'Restaurar prévia (Esc)' : 'Maximizar prévia'}
              title={stageMax ? 'Restaurar (Esc)' : 'Maximizar prévia'}
              className="mz-glow absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-full border border-transparent bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-glow={stageMax ? 'aurora' : 'trace'}
            >
              {stageMax ? <Minimize2 className="size-3.5" aria-hidden="true" /> : <Maximize2 className="size-3.5" aria-hidden="true" />}
              {stageMax ? 'Restaurar' : 'Expandir'}
            </button>
            <div className={cn('my-auto w-full transition-[max-width] duration-500', stageMax ? 'max-w-6xl' : 'max-w-3xl')}>{renderStage(false)}</div>
          </section>

          <section className={cn('order-2 flex min-h-0 min-w-0 flex-col', stageMax && 'lg:invisible lg:overflow-hidden')} aria-hidden={stageMax || undefined}>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
              className="flex flex-col gap-8 lg:h-full lg:gap-0"
            >
              <div className="flex flex-col gap-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-10 lg:py-10 xl:px-16">
              <AnimatePresence
                mode="wait"
                custom={direction}
                initial={false}
                onExitComplete={() => headingRef.current?.focus({ preventScroll: true })}
              >
                <motion.div
                  key={sceneKey}
                  custom={direction}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.45, ease: EASE }}
                  className="flex flex-col gap-8"
                >
                  <div className="flex flex-col gap-3">
                    <motion.p
                      key={context}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, ease: EASE }}
                      className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                    >
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">
                        {CONTEXTS[context].label}
                      </span>
                    </motion.p>
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className={cn(
                        'font-display font-bold leading-[1.02] tracking-tight focus:outline-none',
                        sceneKey === 'IDENTITY-1'
                          ? 'text-3xl md:text-4xl lg:whitespace-nowrap lg:text-[clamp(1.75rem,2.4vw,3rem)]'
                          : 'text-balance text-4xl md:text-5xl',
                      )}
                    >
                      {scene.title.split(' ').map((word, i) => (
                        <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-1 align-bottom">
                          <motion.span
                            className="inline-block"
                            initial={reduce ? { opacity: 0 } : { y: '105%' }}
                            animate={reduce ? { opacity: 1 } : { y: 0 }}
                            transition={{ delay: 0.03 * i + 0.05, duration: 0.55, ease: EASE }}
                          >
                            {word}&nbsp;
                          </motion.span>
                        </span>
                      ))}
                    </h1>
                    {scene.lead && <p className="text-pretty text-lg leading-relaxed text-muted-foreground">{scene.lead}</p>}
                  </div>

                  {active === 'IDENTITY' && <IdentityScene {...sceneProps} part={identityPart} />}
                  {active === 'BUSINESS' && <BusinessScene {...sceneProps} />}
                  {active === 'OPERATION' && <OperationScene {...sceneProps} />}
                  {active === 'LOCALIZATION' && <LocalizationScene {...sceneProps} />}
                  {active === 'LOCALIZATION' && draft.businessType && (
                    <AutoBuildCard
                      draft={draft}
                      archetype={archetype}
                      pending={isPending}
                      onBuild={autoBuild}
                      onEditAnswers={() => setIntake({ open: true, block: 0, editing: true })}
                    />
                  )}
                  {active === 'MODULES' && <ModulesScene {...sceneProps} />}
                  {active === 'INTEGRATIONS' && <IntegrationsScene {...sceneProps} />}
                  {active === 'APPS' && <AppsScene {...sceneProps} />}
                  {active === 'APPEARANCE' && <AppearanceScene {...sceneProps} />}
                  {active === 'STORE' && <StoreScene {...sceneProps} />}
                  {active === 'STORE_LOOK' && <StoreLookScene {...sceneProps} />}
                  {active === 'PLAN' && <PlanScene {...sceneProps} checkoutAvailable={checkoutAvailable} />}
                  {active === 'REVIEW' && (
                    <ReviewScene draft={draft} mode={mode} hasStore={hasStore} missing={missing} onEdit={go} />
                  )}
                  {active === 'COMPLETED' && (
                    <CompletedScene
                      snapshot={snapshot}
                      publishing={isPending}
                      publishError={publishError}
                      onPublish={publish}
                      editingStore={storeEditing}
                      onEditStore={() => (storeEditing ? discardStoreInline() : setStoreEditing(true))}
                      storeEditor={
                        <>
                          <StoreScene {...sceneProps} />
                          <StoreLookScene {...sceneProps} />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={discardStoreInline}
                              disabled={isPending}
                              className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
                            >
                              Descartar
                            </button>
                            <button
                              type="button"
                              onClick={saveStoreInline}
                              disabled={isPending}
                              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-[filter] hover:brightness-105 disabled:opacity-70"
                            >
                              {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                              Salvar loja
                            </button>
                          </div>
                        </>
                      }
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {message && (
                <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm font-medium text-destructive">
                  {message}
                </p>
              )}
              </div>

              {active !== 'COMPLETED' && (
                // Mobile: Voltar and Prévia shrink to 48px icon buttons and the primary action takes the
                // rest of the row, so it is never pushed off-screen (it was clipped at 375px). Safe-area aware.
                <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:static lg:shrink-0 lg:bg-background lg:px-10 lg:py-4 lg:backdrop-blur-none xl:px-16">
                  <div className="flex w-full items-center justify-between gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={back}
                      disabled={isPending}
                      aria-label="Voltar"
                      className="inline-flex size-12 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-semibold text-foreground shadow-xs outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:invisible sm:size-auto sm:px-5 sm:py-3"
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Voltar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      aria-label="Ver como está ficando"
                      className="inline-flex size-12 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card text-sm font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-auto sm:px-3.5 sm:py-2.5 lg:hidden"
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Prévia</span>
                    </button>
                    <motion.button
                      type="submit"
                      disabled={isPending}
                      aria-busy={isPending}
                      whileTap={{ scale: 0.97 }}
                      className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 font-display text-base font-semibold text-primary-foreground shadow-sm outline-none transition-[filter] hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-70 sm:flex-none sm:px-7 sm:py-3.5"
                    >
                      {isPending && <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />}
                      <span className="truncate">{active === 'REVIEW' ? 'Ativar meu sistema' : active === 'INTEGRATIONS' && draft.integrations.length === 0 ? 'Configurar depois' : active === 'APPS' && draft.apps.length === 1 ? 'Só o ERP por agora' : 'Continuar'}</span>
                      {!isPending && <ArrowRight className="size-5 shrink-0" aria-hidden="true" />}
                    </motion.button>
                  </div>
                </div>
              )}
            </form>
          </section>
        </main>
      </div>

      <Drawer open={previewOpen} onOpenChange={setPreviewOpen} title="Como está ficando" description="Atualiza a cada resposta.">
        <div className="p-4">{previewOpen && renderStage(true)}</div>
      </Drawer>

      {conflictDialog}
    </MotionConfig>
  )
}
