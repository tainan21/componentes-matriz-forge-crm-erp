'use client'

import { AlertCircle, Check, ChevronDown, Compass, Globe, Loader2, LogOut, Moon, SlidersHorizontal, Sun, UserRound } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { type Language, type OnboardingMode, STEP_CONTEXT, type StepContext, type StepId } from '@/domain/onboarding/contracts'
import { CONTEXTS, LANGUAGES, SCENES } from '@/domain/onboarding/copy'
import { EASE } from '@matriz/tokens'
import type { ColorMode } from '@matriz/themes'
import { cn } from '@matriz/react-utils'

export function Wordmark() {
  return (
    <span className="flex items-center gap-1 font-display text-xl font-extrabold tracking-tight">
      SeuMei
      <span className="size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden="true" />
    </span>
  )
}

/**
 * Shared top bar for the whole onboarding: brand, one quiet label, the step counter (or controls)
 * on the right and a thin rounded progress bar. Same frame in the intake and in the scenes.
 */
export function OnboardingTopBar({
  progress,
  right,
  below,
  label = 'Onboarding da sua empresa',
}: {
  progress: number
  right?: ReactNode
  below?: ReactNode
  label?: string
}) {
  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-border/70 bg-background/85 backdrop-blur-md lg:static lg:bg-background lg:backdrop-blur-none">
      <div className="flex w-full flex-col gap-3 px-4 pb-3 pt-3 md:px-8 xl:px-12">
        {/* The brand never shrinks under the controls (at 375px the mode switch covered "SeuMei"). */}
        <div className="flex min-h-9 items-center justify-between gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center gap-3 sm:min-w-0 sm:shrink">
            <Wordmark />
            <span className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <span className="hidden truncate text-sm text-muted-foreground sm:block">{label}</span>
          </div>
          <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-2">{right}</div>
        </div>
        {below}
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Progresso"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <motion.div
            className="h-full origin-left rounded-full bg-primary"
            initial={false}
            animate={{ scaleX: Math.max(0.02, progress) }}
            transition={{ type: 'spring', stiffness: 150, damping: 26 }}
          />
        </div>
      </div>
    </header>
  )
}

function groupSteps(steps: StepId[]) {
  const groups: { context: StepContext; steps: StepId[] }[] = []
  for (const s of steps) {
    const ctx = STEP_CONTEXT[s]
    const last = groups.at(-1)
    if (last?.context === ctx) last.steps.push(s)
    else groups.push({ context: ctx, steps: [s] })
  }
  return groups
}

export function SceneRail({
  steps,
  active,
  completed,
  onSelect,
}: {
  steps: StepId[]
  active: StepId | 'COMPLETED'
  completed: StepId[]
  onSelect: (s: StepId) => void
}) {
  const activeIndex = active === 'COMPLETED' ? steps.length : steps.indexOf(active)
  const activeContext = active === 'COMPLETED' ? 'ACTIVATION' : STEP_CONTEXT[active]
  const groups = groupSteps(steps)
  const activeGroup = groups.findIndex((g) => g.context === activeContext)
  return (
    <nav aria-label="Etapas do onboarding" className="w-full">
      {/* Only what matters now: finished contexts collapse to a check, future ones stay hidden. */}
      <ol className="hidden items-center gap-2 lg:flex">
        {groups.map((group, gi) => {
          if (gi > activeGroup) return null
          const current = gi === activeGroup
          if (!current) {
            return (
              <li key={group.context} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={active === 'COMPLETED'}
                  onClick={() => onSelect(group.steps[0])}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none"
                >
                  <Check className="size-3.5 text-primary" strokeWidth={3} aria-hidden="true" />
                  {CONTEXTS[group.context].label}
                  <span className="sr-only">(concluído)</span>
                </button>
                <span className="h-4 w-px bg-border" aria-hidden="true" />
              </li>
            )
          }
          return (
            <li key={group.context} className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground">{CONTEXTS[group.context].label}</span>
              <ol className="flex items-center gap-0.5" aria-label={CONTEXTS[group.context].label}>
                {group.steps.map((s) => {
                  const i = steps.indexOf(s)
                  const isActive = s === active
                  const isDone = completed.includes(s)
                  const reachable = isDone || i <= activeIndex
                  return (
                    <li key={s}>
                      <button
                        type="button"
                        disabled={!reachable || active === 'COMPLETED'}
                        onClick={() => onSelect(s)}
                        aria-current={isActive ? 'step' : undefined}
                        className={cn(
                          'relative isolate flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors disabled:cursor-not-allowed',
                          isActive ? 'font-semibold text-primary' : isDone ? 'text-foreground/80 hover:bg-muted hover:text-foreground' : 'text-muted-foreground/60',
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="rail-pill"
                            className="absolute inset-0 -z-10 rounded-full bg-primary/10 ring-1 ring-primary/25"
                            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                          />
                        )}
                        {isDone && !isActive && <Check className="size-3.5 text-primary" strokeWidth={3} aria-hidden="true" />}
                        {SCENES[s].rail}
                        {isDone && <span className="sr-only">(concluída)</span>}
                      </button>
                    </li>
                  )
                })}
              </ol>
            </li>
          )
        })}
      </ol>
      <p className="flex items-center justify-between gap-3 text-sm lg:hidden">
        <span>
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{CONTEXTS[activeContext].label}</span>
          <span className="mx-1.5 text-muted-foreground" aria-hidden="true">
            /
          </span>
          <span className="font-semibold">{active === 'COMPLETED' ? 'Pronto' : SCENES[active].rail}</span>
        </span>
        <span className="tabular-nums text-muted-foreground">
          Configuração · {Math.min(activeIndex + 1, steps.length)} de {steps.length}
        </span>
      </p>
    </nav>
  )
}

export function ModeSwitch({
  mode,
  disabled,
  onChange,
}: {
  mode: OnboardingMode
  disabled?: boolean
  onChange: (m: OnboardingMode) => void
}) {
  const options: { value: OnboardingMode; label: string }[] = [
    { value: 'SIMPLE', label: 'Simples' },
    { value: 'ADVANCED', label: 'Avançado' },
  ]
  return (
    <div role="radiogroup" aria-label="Profundidade da configuração" className="flex rounded-full border border-border bg-card p-0.5">
      {options.map((o) => {
        const selected = o.value === mode
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => !selected && onChange(o.value)}
            className={cn(
              'relative isolate rounded-full px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 sm:px-3 sm:text-sm',
              selected ? 'text-background' : 'text-foreground',
            )}
          >
            {selected && (
              <motion.span
                layoutId="mode-pill"
                className="absolute inset-0 -z-10 rounded-full bg-foreground"
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
              />
            )}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function SaveIndicator({ state }: { state: SaveState }) {
  return (
    <span className="hidden min-w-20 items-center justify-end text-sm sm:flex" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {state === 'saving' && (
          <motion.span key="saving" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="flex items-center gap-1.5 text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            Salvando
          </motion.span>
        )}
        {state === 'saved' && (
          <motion.span key="saved" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 font-medium text-success">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            Salvo
          </motion.span>
        )}
        {state === 'error' && (
          <motion.span key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 font-medium text-destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            Não salvo
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

function useMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return { open, setOpen, ref }
}

function MenuPanel({ open, id, label, children }: { open: boolean; id: string; label: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id={id}
          role="menu"
          aria-label={label}
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.18, ease: EASE }}
          className="absolute right-0 top-full z-50 mt-2 flex w-64 origin-top-right flex-col gap-1 rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-sm"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Light ⇄ dark for the current theme. "system" resolves to what the device shows right now. */
export function ColorModeToggle({
  mode,
  onChange,
  disabled,
  compact = false,
}: {
  mode: ColorMode
  onChange: (m: ColorMode) => void
  disabled?: boolean
  /** Tight bars: the words "Claro" / "Escuro" only show from `sm` up. */
  compact?: boolean
}) {
  const systemDark = useSyncExternalStore(subscribeSystemDark, readSystemDark, () => false)
  const isDark = mode === 'dark' || (mode === 'system' && systemDark)
  const word = (active: boolean) =>
    cn('text-sm font-medium transition-colors', compact && 'hidden sm:inline', active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground/80')
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Tema escuro"
      title={isDark ? 'Trocar para o tema claro' : 'Trocar para o tema escuro'}
      onClick={() => onChange(isDark ? 'light' : 'dark')}
      disabled={disabled}
      className={cn(
        'group inline-flex shrink-0 items-center gap-2 rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
        compact ? 'sm:px-1' : 'px-1',
      )}
    >
      <span className={word(!isDark)} aria-hidden="true">
        Claro
      </span>
      <span
        className={cn(
          'flex items-center rounded-full border border-border bg-muted p-0.5 transition-colors group-hover:border-primary/40',
          compact ? 'h-7 w-9 sm:w-12' : 'h-7 w-12',
          isDark ? 'justify-end' : 'justify-start',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="grid size-[22px] place-items-center overflow-hidden rounded-full bg-card text-primary shadow-sm ring-1 ring-border"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isDark ? 'moon' : 'sun'}
              initial={{ rotate: -90, scale: 0.3, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0.3, opacity: 0 }}
              transition={{ duration: 0.16, ease: EASE }}
              className="grid place-items-center"
            >
              {isDark ? <Moon className="size-3.5" aria-hidden="true" /> : <Sun className="size-3.5" aria-hidden="true" />}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </span>
      <span className={word(isDark)} aria-hidden="true">
        Escuro
      </span>
    </button>
  )
}

function subscribeSystemDark(onChange: () => void) {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function readSystemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function LanguageMenu({ value, onChange, disabled }: { value: Language; onChange: (l: Language) => void; disabled?: boolean }) {
  const { open, setOpen, ref } = useMenu()
  const id = useId()
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="menu"
        disabled={disabled}
        className="flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold hover:bg-muted"
      >
        <Globe className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{LANGUAGES[value].short}</span>
        <span className="sr-only">Idioma: {LANGUAGES[value].label}</span>
        <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" aria-hidden="true" />
      </button>
      <MenuPanel open={open} id={id} label="Idioma">
        {(Object.keys(LANGUAGES) as Language[]).map((lang) => (
          <button
            key={lang}
            type="button"
            role="menuitemradio"
            aria-checked={lang === value}
            onClick={() => {
              onChange(lang)
              setOpen(false)
            }}
            className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
          >
            {LANGUAGES[lang].label}
            {lang === value && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
          </button>
        ))}
        <p className="px-3 pb-1 pt-2 text-xs leading-relaxed text-muted-foreground">
          A preferência é salva. Por enquanto, os textos do SeuMei estão em português.
        </p>
      </MenuPanel>
    </div>
  )
}

export function AvatarMenu({
  companyName,
  onPreferences,
  onTour,
  signOutAction,
  tour,
}: {
  companyName: string
  onPreferences?: () => void
  onTour?: () => void
  signOutAction: () => Promise<void>
  tour?: string
}) {
  const { open, setOpen, ref } = useMenu()
  const id = useId()
  return (
    <div ref={ref} className="relative" data-tour={tour}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="menu"
        className="flex size-8 items-center justify-center rounded-full border border-transparent bg-primary sm:size-9 text-primary-foreground transition-[transform,filter] hover:brightness-105 active:scale-[0.98]"
      >
        <UserRound className="size-4" aria-hidden="true" />
        <span className="sr-only">Abrir menu da conta</span>
      </button>
      <MenuPanel open={open} id={id} label="Conta">
        <div className="flex items-center gap-3 border-b border-border px-3 pb-3 pt-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-muted">
            <UserRound className="size-4" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold">Sessão de teste</span>
            <span className="truncate text-xs text-muted-foreground">{companyName || 'Empresa em configuração'}</span>
          </span>
        </div>
        {onPreferences && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onPreferences()
              setOpen(false)
            }}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Preferências do ambiente
          </button>
        )}
        {onTour && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onTour()
              setOpen(false)
            }}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
          >
            <Compass className="size-4" aria-hidden="true" />
            Tour rápido do sistema
          </button>
        )}
        <form action={signOutAction}>
          <button type="submit" role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted">
            <LogOut className="size-4" aria-hidden="true" />
            Sair e recomeçar
          </button>
        </form>
      </MenuPanel>
    </div>
  )
}

export function ConflictDialog({ open, onRefresh }: { open: boolean; onRefresh: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="conflict-title"
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[min(92vw,28rem)] rounded-3xl border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-foreground/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-4">
        <h2 id="conflict-title" className="font-display text-2xl font-bold tracking-tight">
          Essa configuração mudou em outra janela.
        </h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          Outra sessão salvou alterações enquanto você editava. Atualize para continuar a partir da versão mais recente.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          autoFocus
          className="self-start rounded-full border border-transparent bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
        >
          Atualizar
        </button>
      </div>
    </dialog>
  )
}
