'use client'

import { Check } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { PLANS } from '@/domain/billing/plans'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { MODULES } from '@/domain/onboarding/copy'
import { EASE } from '@matriz/tokens'
import { storePublicUrl } from '@/domain/store/presets'
import { findTheme } from '@matriz/themes'
import { cn } from '@matriz/react-utils'

/** Narrative of what was actually provisioned. Every line is derived from persisted state. */
function tasksFrom(s: OnboardingSnapshot): string[] {
  const theme = findTheme(s.setup.appearance.themeSystem, s.setup.appearance.theme)
  const tasks = [
    `Empresa ${s.company.name} configurada`,
    `${s.setup.modules.length} ${s.setup.modules.length === 1 ? 'módulo preparado' : 'módulos preparados'}`,
    `Ambiente ${theme?.label ?? ''} · densidade ${s.setup.appearance.layout === 'compact' ? 'compacta' : 'confortável'}`,
  ]
  if (s.setup.modules.includes('store')) {
    tasks.push(`Loja em rascunho em ${storePublicUrl(s.store.storeSlug, s.store.addressSettings.subdomainEnabled)}`)
  }
  tasks.push(
    s.activation.status === 'PENDING_PAYMENT' && s.activation.selectedPlanId
      ? `Plano ${PLANS[s.activation.selectedPlanId].name} aguardando pagamento`
      : `Plano ${PLANS[s.activation.effectivePlanId].name} ativo`,
  )
  return tasks
}

export function AssemblySequence({ snapshot, onDone }: { snapshot: OnboardingSnapshot; onDone: () => void }) {
  const reduce = useReducedMotion()
  const tasks = tasksFrom(snapshot)
  const [done, setDone] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const stepMs = reduce ? 160 : 380
  const finished = done >= tasks.length

  useEffect(() => {
    if (finished) {
      const t = window.setTimeout(() => setLeaving(true), reduce ? 250 : 650)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setDone((d) => d + 1), done === 0 ? stepMs + 250 : stepMs)
    return () => window.clearTimeout(t)
  }, [done, finished, stepMs, reduce])

  const modules = ['Início', ...snapshot.setup.modules.map((m) => MODULES[m].label)]
  const logo = snapshot.company.brand.logo

  return (
    <AnimatePresence onExitComplete={onDone}>
      {!leaving && (
        <motion.div
          key="assembly"
          role="status"
          aria-live="polite"
          aria-label="Montando seu sistema pela primeira vez"
          initial={{ opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
          transition={{ duration: 0.5, ease: EASE }}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-10 overflow-hidden bg-background px-6"
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.6em' }}
              animate={{ opacity: 1, letterSpacing: '0.25em' }}
              transition={{ duration: 0.8, ease: EASE }}
              className="text-xs font-semibold uppercase text-muted-foreground"
            >
              Primeira entrada
            </motion.p>
            <h1 className="text-balance font-display text-4xl font-extrabold tracking-tight md:text-6xl">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={finished ? 'done' : 'building'}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -20 }}
                  transition={{ duration: 0.4, ease: EASE }}
                  className="inline-block"
                >
                  {finished ? 'Seu sistema está pronto.' : 'Montando seu sistema pela primeira vez…'}
                </motion.span>
              </AnimatePresence>
            </h1>
          </div>

          <div className="flex w-full max-w-4xl flex-col items-stretch gap-8 md:flex-row md:items-center">
            <motion.div
              aria-hidden="true"
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotateX: 18, y: 30 }}
              animate={{ opacity: 1, rotateX: 0, y: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
              style={{ transformPerspective: 1200 }}
              className="flex min-h-[18rem] flex-1 overflow-hidden rounded-[22px] border-2 border-foreground bg-card shadow-hard-lg"
            >
              <motion.div
                initial={reduce ? { opacity: 0 } : { x: '-100%' }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.25, duration: 0.6, ease: EASE }}
                className="flex w-36 shrink-0 flex-col gap-1.5 border-r border-border bg-muted p-3"
              >
                <span className="mb-2 flex items-center gap-2 truncate font-display text-sm font-bold">
                  {logo && <img src={logo.url} alt="" className="size-5 rounded object-contain" />}
                  {snapshot.company.name}
                </span>
                {modules.map((label, i) => (
                  <motion.span
                    key={label}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, x: -24, scale: 0.8 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={reduce ? { delay: 0.05 * i } : { delay: 0.5 + i * 0.12, type: 'spring', stiffness: 420, damping: 24 }}
                    className={cn('truncate rounded-md px-2 py-1.5 text-xs font-medium', i === 0 ? 'bg-primary text-primary-foreground' : 'bg-card')}
                  >
                    {label}
                  </motion.span>
                ))}
              </motion.div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.4, duration: 0.6, ease: EASE }}
                  className="h-3 w-1/2 origin-left rounded-full bg-foreground/80"
                />
                <div className="grid flex-1 grid-cols-2 gap-3">
                  {modules.slice(1, 5).map((label, i) => (
                    <motion.span
                      key={label}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -40, rotate: i % 2 ? 4 : -4 }}
                      animate={{ opacity: 1, y: 0, rotate: 0 }}
                      transition={reduce ? { delay: 0.1 } : { delay: 0.8 + i * 0.18, type: 'spring', stiffness: 300, damping: 18 }}
                      className="flex flex-col justify-end rounded-xl border-2 border-border bg-background p-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground"
                    >
                      {label}
                    </motion.span>
                  ))}
                </div>
              </div>
            </motion.div>

            <ul className="flex flex-col gap-3 md:w-80">
              {tasks.map((task, i) => {
                const isDone = i < done
                const isCurrent = i === done
                return (
                  <motion.li
                    key={task}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: isDone || isCurrent ? 1 : 0.35, x: 0 }}
                    transition={{ delay: reduce ? 0 : 0.1 * i, duration: 0.35, ease: EASE }}
                    className="flex items-center gap-3 text-sm font-medium"
                  >
                    <span
                      className={cn(
                        'relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-foreground transition-colors duration-300',
                        isDone ? 'bg-success text-card' : 'bg-card',
                      )}
                    >
                      <AnimatePresence>
                        {isDone && (
                          <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 20 }}>
                            <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                      {isCurrent && !reduce && (
                        <motion.span
                          className="absolute inset-0 rounded-full border-2 border-primary"
                          animate={{ scale: [1, 1.6], opacity: [1, 0] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                      )}
                    </span>
                    <span className="leading-relaxed">{task}</span>
                  </motion.li>
                )
              })}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setLeaving(true)}
            className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Pular animação
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
