'use client'

import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  Globe,
  Handshake,
  LayoutGrid,
  Loader2,
  type LucideIcon,
  MapPin,
  Package,
  Rocket,
  Settings2,
  Shapes,
  Sparkles,
  Store,
  Store as StoreIcon,
  TrendingUp,
  User,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { type ReactNode, type Ref, useRef, useState } from 'react'
import { businessArchetype } from '@/domain/archetype/archetype'
import { DemoShortcut } from './demo-shortcut'
import {
  type BusinessNiche,
  type BusinessType,
  MAX_PRIORITIES,
  NICHES_BY_TYPE,
  type OnboardingMode,
  type OperationMode,
  type Priority,
  type Routine,
} from '@/domain/onboarding/contracts'
import { BUSINESS_TYPES, NICHES, OPERATION_MODES, PRIORITIES, ROUTINES } from '@/domain/onboarding/copy'
import { EASE, forwardVariants } from '@matriz/tokens'
import { cn } from '@matriz/react-utils'
import { ChoiceCard, SuggestedTag } from './choice-card'
import { OnboardingTopBar } from './chrome'
import { IntakeLivePanel } from './intake-live-panel'
import { IntegrationPicker } from './scenes/integrations-scene'

export interface IntakeAnswers {
  businessType: BusinessType | null
  niche: BusinessNiche | null
  operationModes: OperationMode[]
  priorities: Priority[]
  integrations: string[]
  routine: Routine | null
}

const BLOCKS = [
  { id: 'activity', title: ['O que seu ', 'negócio', ' faz?'], lead: 'Escolha a opção que mais se aproxima da sua atividade.' },
  { id: 'where', title: ['Onde você ', 'atende', '?'], lead: 'Pode marcar mais de um.' },
  { id: 'priorities', title: ['O que mais quer ', 'organizar', '?'], lead: 'Escolha quantas quiser. O resto você configura depois.' },
  { id: 'integrations', title: ['', 'Integrações', ' do seu negócio'], lead: 'Conecte seu negócio às principais plataformas e aumente suas vendas.' },
  { id: 'routine', title: ['Como é seu ', 'dia a dia', '?'], lead: 'O sistema segue seu ritmo.' },
] as const

/** Index of the integrations block: editing INTEGRATIONS from the review reopens it. */
export const INTAKE_INTEGRATIONS_BLOCK = 3
export const INTAKE_LAST_BLOCK = BLOCKS.length - 1

const TYPE_ICON: Record<BusinessType, LucideIcon> = { FOOD: UtensilsCrossed, RETAIL: StoreIcon, SERVICES: Handshake, OTHER: Shapes }
const MODE_ICON: Record<OperationMode, LucideIcon> = { PHYSICAL: Store, ONLINE: Globe, ON_SITE: MapPin }
const PRIORITY_ICON: Record<Priority, LucideIcon> = { SALES: TrendingUp, MONEY: Wallet, STOCK: Package, CUSTOMERS: Users, SCHEDULE: CalendarDays }
const ROUTINE_ICON: Record<Routine, LucideIcon> = { SOLO: User, TEAM: Users, HIGH_VOLUME: Zap, MADE_TO_ORDER: ClipboardList }

const PRIORITY_USES: Record<Priority, string[]> = {
  SALES: ['Vender no balcão e online', 'Acompanhar pedidos', 'Ver o que mais vende'],
  MONEY: ['Entradas e saídas', 'Fechar o caixa', 'Saber quanto sobra'],
  STOCK: ['Avisar antes de faltar', 'Registrar compras', 'Contar o estoque'],
  CUSTOMERS: ['Fazer voltar a comprar', 'Novos clientes', 'Histórico e preferências'],
  SCHEDULE: ['Agendar horários', 'Lembrar o cliente', 'Evitar faltas'],
}

const MODE_OPTIONS: { value: OnboardingMode; label: string; hint: string; icon: LucideIcon; points: string[] }[] = [
  {
    value: 'SIMPLE',
    label: 'Simples',
    hint: 'O essencial para começar a vender.',
    icon: Rocket,
    points: ['Poucas perguntas', 'O sistema sugere o resto', 'Ajuste tudo depois'],
  },
  {
    value: 'ADVANCED',
    label: 'Avançado',
    hint: 'Cada detalhe do jeito que você quer.',
    icon: Settings2,
    points: ['Todas as etapas', 'Loja, vitrine e ambiente', 'Controle total'],
  },
]

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[]

function Title({ parts, headingRef }: { parts: readonly [string, string, string]; headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <h1 ref={headingRef} tabIndex={-1} className="text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight focus:outline-none md:text-5xl">
      {parts[0]}
      <span className="text-[color-mix(in_oklab,var(--primary)_72%,var(--foreground))]">{parts[1]}</span>
      {parts[2]}
    </h1>
  )
}

/**
 * Entrada: an optional depth choice (Simples / Avançado), then five blocks, each answering ONE
 * question (activity, channel, priority, integrations, routine). Every block can be skipped.
 * Answers stay local until the last block, then are saved in one go.
 */
export function IntakeFlow({
  initial,
  startAt = 0,
  editing = false,
  askMode = false,
  mode,
  pending,
  error,
  onMode,
  controls,
  onDone,
  onClose,
}: {
  /** Light/dark and language, shown in the top bar. `compact` hides the words on small screens. */
  controls?: (compact: boolean) => ReactNode
  initial: IntakeAnswers
  startAt?: number
  /** Reopened from the review/rail: shows a close button and a "Salvar" label. */
  editing?: boolean
  /** First visit: shows the Simples / Avançado choice before the questions. */
  askMode?: boolean
  mode: OnboardingMode
  pending: boolean
  error?: string | null
  onMode: (m: OnboardingMode) => void
  onDone: (answers: IntakeAnswers) => void
  onClose?: () => void
}) {
  const reduce = useReducedMotion()
  const [a, setA] = useState<IntakeAnswers>(initial)
  const [block, setBlock] = useState(askMode ? -1 : startAt)
  const [direction, setDirection] = useState(1)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const archetype = businessArchetype(a)
  const choosingMode = block === -1
  const current = BLOCKS[Math.max(0, block)]
  const last = block === BLOCKS.length - 1

  const answered = choosingMode
    ? true
    : [a.businessType !== null, a.operationModes.length > 0, a.priorities.length > 0, a.integrations.length > 0, a.routine !== null][block]
  const progress = choosingMode ? 0 : (block + (answered ? 1 : 0.4)) / BLOCKS.length

  const goTo = (next: number) => {
    setDirection(next >= block ? 1 : -1)
    // Channel is deducible from the activity: pre-mark the usual ones, the person only confirms.
    if (next === 1 && a.operationModes.length === 0) setA((v) => ({ ...v, operationModes: businessArchetype(v).suggestedModes }))
    setBlock(next)
  }

  const nicheRef = useRef<HTMLDivElement>(null)
  /** O1: on a phone the niche chips open below the fold; bring them into view once they finish opening. */
  const revealNiches = () => {
    const el = nicheRef.current
    if (!el || typeof window === 'undefined' || window.innerWidth >= 1024) return
    const rect = el.getBoundingClientRect()
    if (rect.bottom > window.innerHeight - 96) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  }

  const advance = () => {
    if (pending) return
    // O3: "Um pouco de cada" is an answer (OTHER), never an empty profile.
    if (block === 0 && a.businessType === null) {
      const next = { ...a, businessType: 'OTHER' as const }
      setA(next)
      if (last) onDone(next)
      else {
        setDirection(1)
        setA({ ...next, operationModes: businessArchetype(next).suggestedModes })
        setBlock(1)
      }
      return
    }
    if (last) onDone(a)
    else goTo(block + 1)
  }

  const toggleMode = (m: OperationMode) =>
    setA((v) => ({ ...v, operationModes: v.operationModes.includes(m) ? v.operationModes.filter((x) => x !== m) : [...v.operationModes, m] }))
  const togglePriority = (p: Priority) =>
    setA((v) => {
      if (v.priorities.includes(p)) return { ...v, priorities: v.priorities.filter((x) => x !== p) }
      if (v.priorities.length >= MAX_PRIORITIES) return v
      return { ...v, priorities: [...v.priorities, p] }
    })

  const suggestedModes = new Set(businessArchetype({ ...a, operationModes: [] }).suggestedModes)
  const suggestedPriorities = new Set(archetype.suggestedPriorities)
  const niches = a.businessType ? NICHES_BY_TYPE[a.businessType] : []
  const segment = a.niche ? NICHES[a.niche] : a.businessType ? BUSINESS_TYPES[a.businessType].label : null
  const SegmentIcon = a.businessType ? TYPE_ICON[a.businessType] : LayoutGrid
  const wide = current.id === 'integrations' || choosingMode

  const primaryLabel = choosingMode
    ? 'Começar'
    : !answered
      ? block === 0
        ? 'Um pouco de cada'
        : 'Pular'
      : last
        ? editing
          ? 'Salvar'
          : 'Montar meu sistema'
        : 'Continuar'

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate flex min-h-dvh flex-col bg-background">
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent)] transition-opacity duration-700',
            choosingMode ? 'opacity-100' : 'opacity-0',
          )}
        />
        <OnboardingTopBar
          progress={progress}
          right={
            <>
              {!choosingMode && controls?.(true)}
              {!choosingMode && (
                <span className="text-sm font-medium tabular-nums text-foreground lg:hidden" aria-live="polite">
                  <span className="text-muted-foreground">Perfil · </span>
                  {block + 1} de {BLOCKS.length}
                </span>
              )}
              {editing && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar"
                  className="ml-2 grid size-9 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </>
          }
        />

        <main
          className={cn(
            'mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 pb-32 pt-8 md:px-8 lg:pb-12 lg:pt-12',
            !wide && 'lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12',
          )}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              advance()
            }}
            className="flex min-w-0 flex-col gap-8"
          >
            <AnimatePresence mode="wait" custom={direction} initial={false} onExitComplete={() => headingRef.current?.focus({ preventScroll: true })}>
              <motion.div
                key={choosingMode ? 'mode' : current.id}
                custom={direction}
                variants={forwardVariants(reduce)}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.4, ease: EASE }}
                className="flex flex-col gap-6"
              >
                {choosingMode ? (
                  <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center md:pt-6">
                    <div className="flex flex-col items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        Boas-vindas
                      </span>
                      <Title parts={['Vamos montar o ', 'seu sistema', '']} headingRef={headingRef} />
                      <p className="max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
                        Que bom ter você aqui. Escolha o ritmo que combina com você: dá para trocar a qualquer momento, no topo da tela.
                      </p>
                    </div>
                    <fieldset className="grid w-full gap-4 text-left sm:grid-cols-2">
                      <legend className="sr-only">Profundidade da configuração</legend>
                      {MODE_OPTIONS.map((o, i) => (
                        <ChoiceCard
                          key={o.value}
                          type="radio"
                          name="mode"
                          value={o.value}
                          index={i}
                          checked={mode === o.value}
                          onChange={() => onMode(o.value)}
                          label={o.label}
                          hint={o.hint}
                          icon={o.icon}
                          badge={<SuggestedTag>{o.value === 'SIMPLE' ? 'Bom para começar' : 'Completa desde o início'}</SuggestedTag>}
                          glow="halo"
                        >
                          <ul className="mt-2.5 flex flex-col gap-1">
                            {o.points.map((p) => (
                              <li key={p} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Check className="size-3.5 shrink-0 text-primary" strokeWidth={2.5} aria-hidden="true" />
                                {p}
                              </li>
                            ))}
                          </ul>
                        </ChoiceCard>
                      ))}
                    </fieldset>
                    {controls && (
                      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-full border border-border bg-card px-4 py-1.5 shadow-xs">
                        <span className="text-sm font-medium text-muted-foreground">Aparência e idioma</span>
                        {controls(false)}
                      </div>
                    )}
                    <p className="text-sm text-muted-foreground">Nada aqui é definitivo: tudo pode ser ajustado depois.</p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex flex-col gap-3">
                        {/* O2: one progress indicator per viewport (top bar on mobile, this badge on desktop). */}
                        <span className="hidden w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary lg:inline-block">
                          Perfil · Passo {block + 1} de {BLOCKS.length}
                        </span>
                        <Title parts={current.title} headingRef={headingRef} />
                        <p className="text-pretty text-lg text-muted-foreground">{current.lead}</p>
                      </div>
                      {current.id === 'integrations' && segment && (
                        <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-2 text-sm font-semibold">
                          <SegmentIcon className="size-4 text-primary" aria-hidden="true" />
                          {segment}
                        </span>
                      )}
                    </div>

                    {current.id === 'activity' && (
                      <fieldset className="flex flex-col gap-5">
                        <legend className="sr-only">O que seu negócio faz?</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {keys(BUSINESS_TYPES).map((t, i) => (
                            <ChoiceCard
                              key={t}
                              type="radio"
                              name="businessType"
                              value={t}
                              index={i}
                              checked={a.businessType === t}
                              onChange={() =>
                                setA((v) => ({
                                  ...v,
                                  businessType: t,
                                  niche: v.businessType === t ? v.niche : null,
                                  operationModes: v.businessType === t ? v.operationModes : [],
                                }))
                              }
                              label={BUSINESS_TYPES[t].label}
                              hint={BUSINESS_TYPES[t].hint}
                              icon={TYPE_ICON[t]}
                            />
                          ))}
                        </div>
                        <AnimatePresence initial={false}>
                          {niches.length > 0 && (
                            <motion.div
                              key={a.businessType}
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.3, ease: EASE }}
                              onAnimationComplete={revealNiches}
                              className="overflow-hidden"
                            >
                              <div ref={nicheRef} role="group" aria-label="Mais específico (opcional)" className="flex flex-col gap-2.5 pt-1">
                                <span className="text-sm font-medium">
                                  Mais específico? <span className="font-normal text-muted-foreground">(Opcional)</span>
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {niches.map((n) => {
                                    const on = a.niche === n
                                    return (
                                      <button
                                        key={n}
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => setA((v) => ({ ...v, niche: on ? null : n, operationModes: [] }))}
                                        className={cn(
                                          'relative inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                                          on ? 'mz-glow border-transparent bg-primary/10 text-foreground' : 'border-border bg-card hover:border-primary/40',
                                        )}
                                        data-glow={on ? 'line' : undefined}
                                      >
                                        {NICHES[n]}
                                        {on && (
                                          <span className="grid size-4 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden="true">
                                            <Check className="size-2.5" strokeWidth={4} />
                                          </span>
                                        )}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </fieldset>
                    )}

                    {current.id === 'where' && (
                      <fieldset className="grid gap-3">
                        <legend className="sr-only">Onde você atende?</legend>
                        {keys(OPERATION_MODES).map((m, i) => (
                          <ChoiceCard
                            key={m}
                            type="checkbox"
                            name="operationModes"
                            value={m}
                            index={i}
                            checked={a.operationModes.includes(m)}
                            onChange={() => toggleMode(m)}
                            label={OPERATION_MODES[m].label}
                            hint={OPERATION_MODES[m].hint}
                            icon={MODE_ICON[m]}
                            badge={a.businessType && suggestedModes.has(m) ? <SuggestedTag>Comum no seu ramo</SuggestedTag> : undefined}
                          />
                        ))}
                      </fieldset>
                    )}

                    {current.id === 'priorities' && (
                      <fieldset className="flex flex-col gap-3">
                        <legend className="sr-only">O que mais quer organizar?</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {keys(PRIORITIES).map((p, i) => (
                            <ChoiceCard
                              key={p}
                              type="checkbox"
                              name="priorities"
                              value={p}
                              index={i}
                              checked={a.priorities.includes(p)}
                              onChange={() => togglePriority(p)}
                              label={PRIORITIES[p].label}
                              hint={PRIORITIES[p].hint}
                              icon={PRIORITY_ICON[p]}
                              badge={suggestedPriorities.has(p) ? <SuggestedTag /> : undefined}
                            >
                              <span className="mt-1.5 text-xs leading-relaxed text-muted-foreground/90">{PRIORITY_USES[p].join(' · ')}</span>
                            </ChoiceCard>
                          ))}
                        </div>
                        <p className="text-sm text-muted-foreground" aria-live="polite">
                          {a.priorities.length ? `${a.priorities.length} selecionada${a.priorities.length > 1 ? 's' : ''}.` : 'Nenhuma selecionada.'}
                        </p>
                      </fieldset>
                    )}

                    {current.id === 'integrations' && (
                      <IntegrationPicker
                        signals={{ businessType: a.businessType, niche: a.niche, operationModes: a.operationModes, modules: archetype.modules }}
                        value={a.integrations}
                        onChange={(integrations) => setA((v) => ({ ...v, integrations }))}
                      />
                    )}

                    {current.id === 'routine' && (
                      <fieldset className="grid gap-3 sm:grid-cols-2">
                        <legend className="sr-only">Como é seu dia a dia?</legend>
                        {keys(ROUTINES).map((r, i) => (
                          <ChoiceCard
                            key={r}
                            type="radio"
                            name="routine"
                            value={r}
                            index={i}
                            checked={a.routine === r}
                            onChange={() => setA((v) => ({ ...v, routine: r }))}
                            label={ROUTINES[r].label}
                            hint={ROUTINES[r].hint}
                            icon={ROUTINE_ICON[r]}
                          />
                        ))}
                      </fieldset>
                    )}
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            {error && (
              <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:pt-2 lg:backdrop-blur-none">
              <div className={cn('mx-auto flex max-w-6xl items-center gap-3', choosingMode ? 'flex-col justify-center gap-1 min-[400px]:flex-row min-[400px]:gap-3' : 'justify-between')}>
                <button
                  type="button"
                  onClick={() => goTo(block - 1)}
                  disabled={block <= (askMode ? -1 : 0) || pending}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold shadow-xs transition-colors hover:bg-muted disabled:invisible',
                    choosingMode && 'hidden',
                  )}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Voltar
                </button>
                <motion.button
                  type="submit"
                  disabled={pending}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-display text-base font-semibold shadow-sm transition-[filter,background-color] disabled:opacity-70',
                    answered ? 'bg-primary text-primary-foreground hover:brightness-105' : 'border border-border bg-card text-foreground hover:bg-muted',
                  )}
                >
                  {pending && <Loader2 className="size-5 animate-spin" aria-hidden="true" />}
                  {primaryLabel}
                  {!pending && <ArrowRight className="size-5" aria-hidden="true" />}
                </motion.button>
                {choosingMode && <DemoShortcut />}
              </div>
            </div>
          </form>

          {!wide && (
            <aside aria-label="Seu SeuMei até agora" className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
              <IntakeLivePanel archetype={archetype} answers={a} />
            </aside>
          )}
        </main>
      </div>
    </MotionConfig>
  )
}
