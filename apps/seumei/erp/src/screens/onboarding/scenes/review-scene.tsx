'use client'

import { ArrowUpRight, Check, Clock } from 'lucide-react'
import { motion } from 'motion/react'
import { businessArchetype, capabilitiesFor } from '@/domain/archetype/archetype'
import { PLANS, isPaidPlan } from '@/domain/billing/plans'
import { STEP_CONTEXT, type OnboardingMode, type StepContext, type StepId } from '@/domain/onboarding/contracts'
import { BUSINESS_TYPES, CONTEXTS, COUNTRIES, CURRENCIES, LANGUAGES, MODULES, NICHES, OPERATION_MODES, PRIORITIES, ROUTINES } from '@/domain/onboarding/copy'
import { EASE } from '@matriz/tokens'
import { APP_CATALOG } from '@/domain/apps/installed'
import { STORE_PRESETS, storePublicUrl } from '@/domain/store/presets'
import { findTheme } from '@matriz/themes'
import { cn } from '@matriz/react-utils'
import { type Draft, archetypeInput } from '../draft'

interface Line {
  text: string
  pending?: boolean
}

interface Chapter {
  title: string
  step: StepId | null
  lines: Line[]
}

const done = (text: string | null | undefined | false): Line[] => (text ? [{ text }] : [])

export function ReviewScene({
  draft,
  mode,
  hasStore,
  missing,
  onEdit,
}: {
  draft: Draft
  mode: OnboardingMode
  hasStore: boolean
  missing: StepId[]
  onEdit: (step: StepId) => void
}) {
  const advanced = mode === 'ADVANCED'
  const theme = findTheme(draft.themeSystem, draft.theme)

  const chapters: Chapter[] = [
    {
      title: 'Sua empresa',
      step: 'IDENTITY',
      lines: [
        ...done(draft.name),
        ...done(advanced && `seumei.com.br/${draft.slug}`),
        ...done(draft.logo ? 'Com logo' : 'Sem logo'),
      ],
    },
    {
      title: 'Seu negócio',
      step: 'BUSINESS',
      lines: [
        ...done(draft.businessType && BUSINESS_TYPES[draft.businessType].label),
        ...done(draft.niche && NICHES[draft.niche]),
        ...done(draft.priorities.length > 0 && `Foco: ${draft.priorities.map((p) => PRIORITIES[p].label).join(' + ')}`),
        ...done(draft.routine && ROUTINES[draft.routine].label),
      ],
    },
    { title: 'Sua operação', step: 'OPERATION', lines: draft.operationModes.map((m) => ({ text: OPERATION_MODES[m].label })) },
    {
      title: 'Seu lugar',
      step: 'LOCALIZATION',
      lines: [
        ...done(`${draft.city || 'Cidade'} · ${COUNTRIES.BR}`),
        ...done(advanced && `${CURRENCIES[draft.currency]} · ${LANGUAGES[draft.language].label}`),
      ],
    },
    { title: 'Módulos', step: 'MODULES', lines: draft.modules.map((m) => ({ text: MODULES[m].label })) },
    { title: 'Apps', step: 'APPS', lines: draft.apps.map((a) => ({ text: APP_CATALOG[a].name })) },
    {
      title: 'Seu ambiente',
      step: advanced ? 'APPEARANCE' : null,
      lines: [
        { text: `Tema ${theme?.label ?? ''}` },
        { text: `Densidade ${draft.layout === 'compact' ? 'compacta' : 'confortável'}` },
      ],
    },
  ]

  if (hasStore) {
    chapters.push(
      advanced
        ? {
            title: 'Sua loja',
            step: 'STORE',
            lines: [
              { text: draft.displayName || draft.name },
              { text: storePublicUrl(draft.storeSlug, draft.subdomainEnabled) },
              { text: `Tema ${STORE_PRESETS[draft.preset].label}` },
              { text: 'Rascunho, não publicada', pending: true },
            ],
          }
        : {
            title: 'Sua loja',
            step: null,
            lines: [
              { text: `Rascunho básico: ${storePublicUrl(draft.storeSlug, false)}` },
              { text: 'Ajuste depois no editor', pending: true },
            ],
          },
    )
  }

  chapters.push({
    title: 'Plano',
    step: 'PLAN',
    lines: [
      { text: PLANS[draft.planId].name },
      ...(isPaidPlan(draft.planId) ? [{ text: 'Ativa após pagamento confirmado', pending: true }] : []),
    ],
  })

  let lastContext: StepContext | null = null

  const input = archetypeInput(draft)
  const gained = capabilitiesFor(input, draft.modules).filter((c) => c.on)
  const calendar = businessArchetype(input).calendar

  return (
    <div className="flex flex-col gap-3">
      {gained.length > 0 && (
        <section aria-labelledby="gained-title" className="flex flex-col gap-3 rounded-2xl border border-transparent bg-primary p-4 text-primary-foreground">
          <h2 id="gained-title" className="font-display text-lg font-bold">
            {gained.length} funções prontas
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {gained.slice(0, 10).map((c) => (
              <li key={c.capability} className="rounded-full border border-current/30 px-2.5 py-1 text-xs font-semibold">
                {c.label}
              </li>
            ))}
            {gained.length > 10 && <li className="px-1 py-1 text-xs font-semibold">+{gained.length - 10}</li>}
          </ul>
          {calendar.seasonal.length > 0 && (
            <p className="text-pretty text-sm leading-relaxed">Datas fortes: {calendar.seasonal.join(', ')}.</p>
          )}
        </section>
      )}
      {missing.length > 0 && (
        <p role="alert" className="rounded-2xl border border-destructive bg-card p-4 text-sm font-medium text-destructive">
          Faltam etapas. Toque no bloco marcado.
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {chapters.map((c, i) => {
          const isMissing = c.step ? missing.includes(c.step) : false
          const context = c.step ? STEP_CONTEXT[c.step] : c.title === 'Sua loja' ? 'STORE' : 'COMPANY'
          const showContext = context !== lastContext
          lastContext = context
          const body = (
            <>
              <span className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {c.title}
                  {isMissing && <span className="ml-2 text-destructive">incompleto</span>}
                </span>
                {c.lines.map((line) => (
                  <span key={line.text} className={cn('flex items-center gap-2 text-base font-medium leading-relaxed', line.pending && 'text-muted-foreground')}>
                    {line.pending ? (
                      <Clock className="size-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Check className="size-4 shrink-0 text-success" strokeWidth={3} aria-hidden="true" />
                    )}
                    {line.text}
                  </span>
                ))}
              </span>
              {c.step && (
                <span className="flex items-center gap-1 text-sm text-muted-foreground group-hover:text-foreground">
                  Editar
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </span>
              )}
            </>
          )
          return (
            <motion.li
              key={c.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i + 0.1, duration: 0.45, ease: EASE }}
              className="flex flex-col gap-2"
            >
              {showContext && (
                <span className="pt-3 font-display text-sm font-bold uppercase tracking-[0.2em]">{CONTEXTS[context].label}</span>
              )}
              {c.step ? (
                <button
                  type="button"
                  onClick={() => c.step && onEdit(c.step)}
                  data-missing={isMissing}
                  className="group flex w-full items-start justify-between gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50 data-[missing=true]:border-destructive"
                >
                  {body}
                </button>
              ) : (
                <div className="flex w-full items-start justify-between gap-4 rounded-2xl border border-dashed border-border bg-card p-4">
                  {body}
                </div>
              )}
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}
