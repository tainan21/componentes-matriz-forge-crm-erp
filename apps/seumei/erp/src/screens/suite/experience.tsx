'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createContext, type ReactNode, use, useMemo, useRef, useState, useTransition } from 'react'
import {
  completeHomeTaskAction,
  recordFirstEntryAction,
  recordTrainingAction,
  setHomeRetiredAction,
  undoCompositionAction,
  updateCompositionAction,
  updatePreferencesAction,
} from '@/actions/onboarding'
import { type ResolvedExperience, profileFromSnapshot, resolveExperience } from '@/domain/experience/capabilities'
import { type HomeStatus, TASK_BY_EVENT, homeStatus } from '@/domain/experience/home'
import { entitlementsFor } from '@/domain/modules/entitlements'
import type { CompositionInput, Language, Layout, OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { ERP_FIRST_RUN } from '@/domain/tutorial/erp-manifest'
import { installedApps } from '@/domain/apps/installed'
import { useDomainEvents, useErpMaybe } from '@/mocks/store'

const NO_MODULES_OFF: string[] = []
import { resolveTutorial, type ResolvedTutorialStep, tourKey, useToast } from '@matriz/blocks'
import type { ColorMode } from '@matriz/themes'

export type TourPhase = 'assembling' | 'prompt' | 'touring' | 'idle'

export interface AppearancePatch {
  theme?: string
  layout?: Layout
  language?: Language
  colorMode?: ColorMode
}

interface ExperienceApi {
  snapshot: OnboardingSnapshot
  /** Effective business experience: the single source for menu, guards, tour, palette and dashboard. */
  experience: ResolvedExperience
  home: HomeStatus
  phase: TourPhase
  setPhase: (p: TourPhase) => void
  tourSteps: ResolvedTutorialStep[]
  busy: boolean
  startTour: () => void
  finishTour: (status: 'COMPLETED' | 'SKIPPED') => void
  markFirstEntry: () => void
  /** Company default (onboarding snapshot). Optimistic; AppearanceSync is the only writer of <html>. */
  savePreferences: (patch: AppearancePatch) => void
  setHomeRetired: (retired: boolean) => void
  /**
   * Re-compose the company after onboarding (add modules, install/remove apps, update integrations).
   * Resolves `true` when saved; the whole shell (menu, apps, tour, Início) re-derives from the new snapshot.
   */
  compose: (input: CompositionInput, message?: { title: string; description?: string }) => Promise<boolean>
  /** Reverts the newest composition change (versioned log; the undo is a revision too). */
  undoComposition: () => Promise<boolean>
  /** Set when Início retires by completion, to celebrate once. */
  celebrate: boolean
  dismissCelebration: () => void
}

const Ctx = createContext<ExperienceApi | null>(null)

/**
 * Bridges the persisted onboarding snapshot (server actions) and the ERP mock repository:
 * domain events from the repository complete Início tasks; finishing everything retires Início.
 */
export function ExperienceProvider({ initial, children }: { initial: OnboardingSnapshot; children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { toast } = useToast()
  /**
   * Server-confirmed snapshot plus preference saves still in flight. The visible snapshot is derived
   * from both, so rapid theme clicks never flicker back and a late response can't roll the UI back
   * (versions only move forward). Plain state, no refs read during render.
   */
  const [prefs, setPrefs] = useState<{ confirmed: OnboardingSnapshot; pending: { id: number; patch: AppearancePatch }[] }>({ confirmed: initial, pending: [] })
  const snapshot = useMemo(() => prefs.pending.reduce((acc, p) => applyPatch(acc, p.patch), prefs.confirmed), [prefs])
  const prefSeq = useRef(0)
  const newer = (next: OnboardingSnapshot, cur: OnboardingSnapshot) => next.onboarding.version >= cur.onboarding.version
  const setSnapshot = (next: OnboardingSnapshot) => setPrefs((s) => (newer(next, s.confirmed) ? { ...s, confirmed: next } : s))
  // The layout re-renders with a fresh snapshot after revalidation: adopt it when it is newer.
  const [seenInitial, setSeenInitial] = useState(initial)
  if (initial !== seenInitial) {
    setSeenInitial(initial)
    setPrefs((s) => (initial.onboarding.version > s.confirmed.onboarding.version ? { ...s, confirmed: initial } : s))
  }
  const [busy, startTransition] = useTransition()
  const [celebrate, setCelebrate] = useState(false)
  const [phase, setPhase] = useState<TourPhase>(() =>
    !initial.experience.firstEntryAt ? 'assembling' : initial.experience.training.status === 'NOT_STARTED' ? 'prompt' : 'idle',
  )
  const pendingTasks = useRef(new Set<string>())

  // The provider sits above StoreGate: before the local repository hydrates, nothing is switched off yet.
  const companySettings = useErpMaybe()?.settings
  const modulesOff = companySettings?.modulesOff ?? NO_MODULES_OFF
  const modulesOn = companySettings?.modulesOn ?? NO_MODULES_OFF
  const addons = companySettings?.addons ?? NO_MODULES_OFF
  const modulesKey = `${modulesOff.join()}|${modulesOn.join()}|${addons.join()}`
  const planId = snapshot.activation.effectivePlanId
  const experience = useMemo(
    () => resolveExperience(profileFromSnapshot(snapshot, modulesOff, entitlementsFor(planId, addons), modulesOn)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot.setup, modulesKey, planId],
  )
  const home = useMemo(() => homeStatus(snapshot), [snapshot])
  const tourSteps = useMemo(
    () =>
      resolveTutorial(ERP_FIRST_RUN, {
        modules: [...experience.modules],
        businessType: snapshot.setup.businessType,
        homeRetired: home.retired,
        capabilities: [...experience.capabilities],
        apps: installedApps(snapshot.setup),
        companyName: snapshot.company.name,
        firstOperation: home.tasks.find((t) => t.id === home.firstOperation && !t.done)?.title ?? null,
      }),
    [experience, snapshot.setup, snapshot.company.name, home],
  )

  const accept = (next: OnboardingSnapshot) => {
    const wasRetired = snapshot.experience.home.retiredAt !== null
    setSnapshot(next)
    if (!wasRetired && next.experience.home.retiredBy === 'COMPLETION') setCelebrate(true)
  }

  useDomainEvents((event) => {
    const taskId = TASK_BY_EVENT[event]
    if (!taskId || home.retired || pendingTasks.current.has(taskId)) return
    const task = home.tasks.find((t) => t.id === taskId)
    if (!task || task.done) return
    pendingTasks.current.add(taskId)
    startTransition(async () => {
      const res = await completeHomeTaskAction(taskId)
      pendingTasks.current.delete(taskId)
      if (res.ok) {
        accept(res.snapshot)
        if (!res.snapshot.experience.home.retiredAt)
          toast({ title: 'Primeiro passo concluído', description: task.title, tone: 'success', action: pathname === '/erp' ? undefined : { label: 'Ver Início', onClick: () => router.push('/erp') } })
      }
    })
  })

  const api: ExperienceApi = {
    snapshot,
    experience,
    home,
    phase,
    setPhase,
    tourSteps,
    busy,
    celebrate,
    dismissCelebration: () => setCelebrate(false),
    startTour() {
      setPhase('touring')
      startTransition(async () => {
        const res = await recordTrainingAction('IN_PROGRESS')
        if (res.ok) setSnapshot(res.snapshot)
      })
    },
    finishTour(status) {
      setPhase('idle')
      startTransition(async () => {
        const res = await recordTrainingAction(status, status === 'COMPLETED' ? tourKey(ERP_FIRST_RUN) : undefined)
        if (res.ok) accept(res.snapshot)
      })
    },
    markFirstEntry() {
      setPhase(snapshot.experience.training.status === 'NOT_STARTED' ? 'prompt' : 'idle')
      startTransition(async () => {
        const res = await recordFirstEntryAction()
        if (res.ok) setSnapshot(res.snapshot)
      })
    },
    savePreferences(patch) {
      const id = ++prefSeq.current
      setPrefs((s) => ({ ...s, pending: [...s.pending, { id, patch }] }))
      startTransition(async () => {
        const res = await updatePreferencesAction({ themeSystem: snapshot.setup.appearance.themeSystem, ...patch })
        setPrefs((s) => ({
          confirmed: res.ok && newer(res.snapshot, s.confirmed) ? res.snapshot : s.confirmed,
          pending: s.pending.filter((p) => p.id !== id),
        }))
        if (!res.ok) toast({ title: 'Não salvamos a preferência', description: res.message, tone: 'error' })
      })
    },
    async compose(input, message) {
      const res = await updateCompositionAction(input)
      if (!res.ok) {
        toast({ title: 'Não conseguimos salvar', description: res.message, tone: 'error' })
        return false
      }
      setSnapshot(res.snapshot)
      if (message) toast({ title: message.title, description: message.description, tone: 'success' })
      router.refresh()
      return true
    },
    async undoComposition() {
      const res = await undoCompositionAction()
      if (!res.ok) {
        toast({ title: 'Não deu para desfazer', description: res.message, tone: 'error' })
        return false
      }
      setSnapshot(res.snapshot)
      toast({ title: 'Mudança desfeita', description: 'A composição voltou ao que era. Nada foi apagado.', tone: 'success' })
      router.refresh()
      return true
    },
    setHomeRetired(retired) {
      startTransition(async () => {
        const res = await setHomeRetiredAction(retired)
        if (!res.ok) return
        setSnapshot(res.snapshot)
        if (retired) {
          toast({ title: 'Início encerrado', description: 'O Dashboard agora é sua página principal. Dá para reativar em Configurações.', tone: 'info' })
          router.push('/erp/dashboard')
        } else {
          toast({ title: 'Início reativado', description: 'Suas tarefas concluídas continuam concluídas.', tone: 'success' })
          router.push('/erp')
        }
      })
    },
  }

  return <Ctx value={api}>{children}</Ctx>
}

function applyPatch(s: OnboardingSnapshot, patch: AppearancePatch): OnboardingSnapshot {
  const { language, ...look } = patch
  return {
    ...s,
    setup: {
      ...s.setup,
      appearance: { ...s.setup.appearance, ...Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined)) },
      localization: language ? { ...s.setup.localization, language } : s.setup.localization,
    },
  }
}

export function useExperience(): ExperienceApi {
  const ctx = use(Ctx)
  if (!ctx) throw new Error('ExperienceProvider missing')
  return ctx
}
