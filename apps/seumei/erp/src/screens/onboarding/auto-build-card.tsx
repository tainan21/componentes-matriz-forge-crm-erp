'use client'

import { Loader2, Pencil, Wand2 } from 'lucide-react'
import { motion } from 'motion/react'
import type { Archetype } from '@/domain/archetype/archetype'
import { MODULES, OPERATION_MODES, PRIORITIES } from '@/domain/onboarding/copy'
import { STORE_TEMPLATES } from '@/domain/store/templates'
import { EASE } from '@matriz/tokens'
import { DESIGN_SYSTEMS, designSystemForTheme, parseBrandThemeId, swatchFor } from '@matriz/themes'
import type { Draft } from './draft'

interface AutoBuildCardProps {
  draft: Draft
  archetype: Archetype
  pending: boolean
  /** Saves every step with the suggestions and jumps to the review. */
  onBuild: () => void
  /** Reopens the 4 intake questions with the current answers. */
  onEditAnswers: () => void
}

/**
 * "Monte pra mim": shows exactly what will be chosen, built from the 4 intake answers.
 * The city (asked on this same screen) is the only extra input. Everything stays editable.
 */
export function AutoBuildCard({ draft, archetype, pending, onBuild, onEditAnswers }: AutoBuildCardProps) {
  const modes = draft.operationModes.length ? draft.operationModes : archetype.suggestedModes
  const brand = parseBrandThemeId(draft.theme)
  const system = brand ? undefined : (designSystemForTheme(draft.theme) ?? DESIGN_SYSTEMS[0])
  const accent = brand ? brand.seed : system ? swatchFor(system.theme, 'light')?.accent : null
  const template = archetype.store.templates[0] ? STORE_TEMPLATES[archetype.store.templates[0].templateId] : null
  const featured = archetype.featuredModules
  const modules = [...featured, ...archetype.modules.filter((m) => !featured.includes(m))]

  const rows: { term: string; value: string }[] = [
    ...(draft.priorities.length ? [{ term: 'Foco', value: draft.priorities.map((p) => PRIORITIES[p].label).join(' + ') }] : []),
    { term: 'Atende', value: modes.map((m) => OPERATION_MODES[m].label).join(' + ') },
    { term: 'Módulos', value: modules.map((m) => MODULES[m].label).join(', ') },
    { term: 'Cor', value: brand ? 'Sua marca' : `Design system ${system?.label ?? 'SeuMei'}` },
    ...(archetype.modules.includes('store') && template ? [{ term: 'Loja', value: template.label }] : []),
  ]

  return (
    <section aria-labelledby="auto-build-title" className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 id="auto-build-title" className="flex items-center gap-2 font-display text-xl font-bold leading-tight">
          <Wand2 className="size-5" aria-hidden="true" />
          Montado para você
        </h2>
        <button type="button" onClick={onEditAnswers} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium underline-offset-4 hover:underline">
          <Pencil className="size-3.5" aria-hidden="true" />
          Mudar respostas
        </button>
      </div>

      <dl className="grid gap-x-4 gap-y-2.5 rounded-2xl bg-muted p-4 text-sm grid-cols-[auto_1fr]">
        {rows.map((r, i) => (
          <motion.div
            key={r.term}
            className="contents"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.06 * i + 0.1, duration: 0.35, ease: EASE }}
          >
            <dt className="font-medium text-muted-foreground">{r.term}</dt>
            <dd className="flex items-center gap-2 font-semibold">
              {r.term === 'Cor' && accent && <span className="size-3 shrink-0 rounded-full border border-foreground/30" style={{ background: accent }} aria-hidden="true" />}
              {r.value}
            </dd>
          </motion.div>
        ))}
      </dl>

      <button
        type="button"
        onClick={onBuild}
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 self-start min-h-11 rounded-full border border-border bg-background px-5 py-2.5 font-display font-semibold text-foreground transition-[transform,background-color] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:opacity-70 motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Wand2 className="size-4" aria-hidden="true" />}
        Montar tudo e revisar
      </button>
    </section>
  )
}
