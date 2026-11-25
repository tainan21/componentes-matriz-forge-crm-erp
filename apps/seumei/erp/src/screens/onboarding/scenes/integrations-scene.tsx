'use client'

import { Check, Layers, Plus, Search, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import {
  INTEGRATION_CATEGORIES,
  INTEGRATIONS,
  type Integration,
  type IntegrationCategory,
  type IntegrationSignals,
  suggestedIntegrations,
} from '@/domain/onboarding/integrations'
import { EASE } from '@matriz/tokens'
import { cn } from '@matriz/react-utils'
import type { SceneProps } from './types'

function readableOn(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.62 ? '#1a1a1a' : '#ffffff'
}

/** Brand logo when we have it (theSVG.org), initials over the brand color otherwise. */
export function IntegrationMark({ item, size = 'md' }: { item: Integration; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'size-12' : size === 'md' ? 'size-10' : 'size-8'
  if (item.logo) {
    return (
      <span aria-hidden="true" className={cn('grid shrink-0 place-items-center', box)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG, no optimization needed */}
        <img src={item.logo} alt="" className="size-full object-contain" loading="lazy" decoding="async" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center rounded-xl font-display font-bold tracking-tight', box, size === 'sm' ? 'text-[11px]' : 'text-sm')}
      style={{ background: item.color, color: readableOn(item.color) }}
    >
      {item.mark}
    </span>
  )
}

function CheckBox({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid size-5 shrink-0 place-items-center rounded-md border transition-colors', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}
    >
      {on && <Check className="size-3" strokeWidth={3.5} />}
    </span>
  )
}

const cardBase =
  'relative flex cursor-pointer rounded-2xl border bg-card shadow-xs transition-[border-color,background-color,box-shadow] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary'
const cardState = (on: boolean) => (on ? 'mz-glow border-transparent bg-primary/[0.06] shadow-none' : 'border-border hover:border-primary/40 hover:shadow-sm')

function SuggestionCard({ item, on, onToggle, recommended }: { item: Integration; on: boolean; onToggle: () => void; recommended?: boolean }) {
  return (
    <label data-glow={on ? 'line' : undefined} className={cn(cardBase, cardState(on), 'h-full flex-col gap-3 p-4')}>
      <input type="checkbox" className="sr-only" checked={on} onChange={onToggle} />
      <span className="flex items-start justify-between gap-2">
        <IntegrationMark item={item} size="lg" />
  <span className="flex shrink-0 items-center gap-1.5">
  {recommended && <span className="hidden rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold leading-4 text-primary sm:inline-block">Recomendado</span>}
          <CheckBox on={on} />
        </span>
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="font-display text-base font-semibold leading-tight">{item.name}</span>
        <span className="text-sm leading-snug text-muted-foreground">{item.description}</span>
      </span>
    </label>
  )
}

function TileCard({ item, on, onToggle }: { item: Integration; on: boolean; onToggle: () => void }) {
  return (
    <label data-glow={on ? 'line' : undefined} className={cn(cardBase, cardState(on), 'h-full flex-col items-center justify-center gap-2 px-2 py-3 text-center')} title={item.description}>
      <input type="checkbox" className="sr-only" checked={on} onChange={onToggle} />
      {on && (
        <span className="absolute right-2 top-2">
          <CheckBox on />
        </span>
      )}
      <IntegrationMark item={item} size="md" />
      <span className="text-xs font-semibold leading-tight">{item.name}</span>
      <span className="sr-only">{item.description}</span>
    </label>
  )
}

/**
 * Integrations as a pick list: 4 suggestions for the segment (two recommended), a row of other
 * popular ones and the full catalog behind "Ver +". Shared by the intake and the onboarding scene.
 */
export function IntegrationPicker({ signals, value, onChange }: { signals: IntegrationSignals; value: string[]; onChange: (ids: string[]) => void }) {
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const selected = new Set(value)
  const toggle = (id: string) => onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id])

  const suggestions = suggestedIntegrations(signals)
  const suggestedIds = new Set(suggestions.map((s) => s.id))
  const others = INTEGRATIONS.filter((i) => !suggestedIds.has(i.id))

  const q = query.trim().toLowerCase()
  const filtered = INTEGRATIONS.filter((i) => !q || `${i.name} ${i.description} ${INTEGRATION_CATEGORIES[i.category]}`.toLowerCase().includes(q))
  const groups = (Object.keys(INTEGRATION_CATEGORIES) as IntegrationCategory[])
    .map((c) => ({ c, items: filtered.filter((i) => i.category === c) }))
    .filter((g) => g.items.length)

  return (
    <div className="flex flex-col gap-7">
      <fieldset className="flex flex-col">
        <legend className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
          <Sparkles className="size-5 text-primary" aria-hidden="true" />
          Sugestões para você
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {suggestions.map((item, i) => (
            <SuggestionCard key={item.id} item={item} on={selected.has(item.id)} onToggle={() => toggle(item.id)} recommended={i < 2} />
          ))}
        </div>
      </fieldset>

      <AnimatePresence initial={false} mode="wait">
        {!showAll ? (
          <motion.fieldset key="row" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-col">
            <legend className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
              <Layers className="size-5 text-primary" aria-hidden="true" />
              Outras integrações
            </legend>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {others.slice(0, 6).map((item) => (
                <TileCard key={item.id} item={item} on={selected.has(item.id)} onToggle={() => toggle(item.id)} />
              ))}
              <button
                type="button"
                onClick={() => setShowAll(true)}
                aria-expanded={false}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-primary/30 bg-primary/[0.07] px-2 py-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Plus className="size-5" aria-hidden="true" />
                Ver +<span className="sr-only">{` todas as ${INTEGRATIONS.length} integrações`}</span>
              </button>
            </div>
          </motion.fieldset>
        ) : (
          <motion.section
            key="all"
            aria-label="Todas as integrações"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center gap-2">
              <label className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                <Search className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">Buscar integração</span>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar integração" className="w-full bg-transparent text-sm outline-none" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowAll(false)
                  setQuery('')
                }}
                aria-label="Fechar lista completa"
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-card transition-colors hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            {groups.map((g) => (
              <fieldset key={g.c} className="flex flex-col">
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{INTEGRATION_CATEGORIES[g.c]}</legend>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                  {g.items.map((item) => (
                    <TileCard key={item.id} item={item} on={selected.has(item.id)} onToggle={() => toggle(item.id)} />
                  ))}
                </div>
              </fieldset>
            ))}
            {groups.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma integração encontrada.</p>}
          </motion.section>
        )}
      </AnimatePresence>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {selected.size ? `${selected.size} selecionada${selected.size > 1 ? 's' : ''}. ` : ''}Você conecta de verdade depois, em Integrações.
      </p>
    </div>
  )
}

export function IntegrationsScene({ draft, onChange }: SceneProps) {
  return <IntegrationPicker signals={draft} value={draft.integrations} onChange={(integrations) => onChange({ integrations })} />
}
