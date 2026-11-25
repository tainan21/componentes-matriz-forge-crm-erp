'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { StepId } from '@/domain/onboarding/contracts'
import { BUSINESS_TYPES, COUNTRIES, CURRENCIES, MODULES, NICHES, OPERATION_MODES, PRIORITIES } from '@/domain/onboarding/copy'
import { cn } from '@matriz/react-utils'
import type { Draft } from './draft'

interface Row {
  id: StepId
  label: string
  value: string | null
}

/** Signature element: the company "takes shape" as each scene adds a layer. */
export function IdentitySpecimen({ draft, step, compact = false }: { draft: Draft; step: StepId; compact?: boolean }) {
  const reduce = useReducedMotion()
  const name = draft.name.trim()
  const chars = Array.from(name || 'Sua empresa')
  const words = (name || 'Sua empresa').split(/\s+/)

  const rows: Row[] = [
    {
      id: 'BUSINESS',
      label: 'Negócio',
      value: draft.businessType
        ? [BUSINESS_TYPES[draft.businessType].label, draft.niche && NICHES[draft.niche]].filter(Boolean).join(' · ')
        : null,
    },
    {
      id: 'OPERATION',
      label: 'Operação',
      value: draft.operationModes.map((m) => OPERATION_MODES[m].label).join(' + ') || null,
    },
    {
      id: 'BUSINESS',
      label: 'Foco',
      value: draft.priorities.map((p) => PRIORITIES[p].label).join(' + ') || null,
    },
    {
      id: 'LOCALIZATION',
      label: 'Cidade',
      value: draft.city ? `${draft.city} · ${COUNTRIES.BR} · ${CURRENCIES[draft.currency]}` : null,
    },
    { id: 'MODULES', label: 'Módulos', value: draft.modules.map((m) => MODULES[m].label).join(' · ') || null },
  ]

  const nameSize =
    chars.length > 22
      ? 'text-4xl md:text-5xl'
      : chars.length > 12
        ? 'text-5xl md:text-6xl'
        : 'text-6xl md:text-7xl lg:text-8xl'

  return (
    <div className="flex w-full flex-col gap-8" aria-hidden="true">
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">Ficha da empresa</p>
        <AnimatePresence initial={false}>
          {draft.logo && (
            <motion.img
              key={draft.logo.url.slice(-24)}
              src={draft.logo.url}
              alt=""
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -12 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              className={cn('rounded-xl border border-border bg-card object-contain p-1', compact ? 'size-10' : 'size-16')}
            />
          )}
        </AnimatePresence>
      </div>

      <div className="relative">
        <h2
          className={cn(
            'isolate font-display font-extrabold leading-[0.9] tracking-tighter',
            compact ? 'text-4xl' : nameSize,
            !name && 'text-foreground/15',
          )}
        >
          <span className="relative inline">
            <motion.span
              className="absolute inset-x-[-0.08em] bottom-[0.06em] -z-10 h-[0.42em] origin-left rounded-sm bg-primary"
              initial={false}
              animate={{ scaleX: name.length >= 2 ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : 0.7, ease: [0.65, 0, 0.35, 1] }}
            />
            {/* Letters animate one by one, but each word stays unbroken when the name wraps. */}
            {words.map((word, wi) => (
              <span key={`${wi}-${word}`} className="inline-block whitespace-nowrap">
                {Array.from(word).map((char, i) => (
                  <motion.span
                    key={`${i}-${char}`}
                    className="inline-block"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: '0.5em', rotate: -8, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, rotate: 0, filter: 'blur(0px)' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  >
                    {char}
                  </motion.span>
                ))}
                {wi < words.length - 1 && <span className="inline-block">&nbsp;</span>}
              </span>
            ))}
          </span>
        </h2>
        <p className="mt-4 font-mono text-sm text-muted-foreground">
          seumei.com.br/<span className="text-foreground">{draft.slug || 'sua-empresa'}</span>
        </p>
      </div>

      {!compact && (
        <dl className="flex flex-col border-t border-border">
          {rows.map((row) => {
            const active = row.id === step
            return (
              <div
                key={row.label}
                className={cn(
                  'grid grid-cols-[6.5rem_1fr] items-baseline gap-4 border-b border-foreground/15 py-3 transition-colors',
                  active && 'bg-primary/25',
                )}
              >
                <dt className="pl-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{row.label}</dt>
                <dd className="min-h-6 text-base font-medium">
                  <AnimatePresence mode="wait" initial={false}>
                    {row.value ? (
                      <motion.span
                        key={row.value}
                        className="block"
                        initial={reduce ? { opacity: 0 } : { opacity: 0, x: -12, clipPath: 'inset(0 100% 0 0)' }}
                        animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {row.value}
                      </motion.span>
                    ) : (
                      <motion.span
                        key="empty"
                        className="block text-muted-foreground/60"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        {active ? 'tomando forma…' : '—'}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </div>
  )
}
