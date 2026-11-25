'use client'

import { Accessibility, Check, Sparkles } from 'lucide-react'
import { useId, useState } from 'react'
import { Badge, SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { type ThemeCollectionId, type ThemeDefinition, type ThemeTraits, ThemeScope, swatchFor, themesByCollection } from '@matriz/themes'
import { BrandThemePicker } from './brand-theme-picker'

const TRAIT_LABEL: { [K in keyof ThemeTraits]: Record<ThemeTraits[K], string> } = {
  type: { grotesca: 'Grotesca', sans: 'Sem serifa', serifa: 'Serifa', mono: 'Mono' },
  shape: { reto: 'Cantos retos', equilibrado: 'Cantos médios', macio: 'Cantos macios' },
  depth: { carimbo: 'Carimbo', suave: 'Sombra suave', contorno: 'Contorno' },
  motion: { ágil: 'Ágil', equilibrado: 'Equilibrado', calmo: 'Calmo' },
}

export function traitsLabel(t: ThemeDefinition): string {
  if (!t.traits) return ''
  return [TRAIT_LABEL.type[t.traits.type], TRAIT_LABEL.shape[t.traits.shape], TRAIT_LABEL.depth[t.traits.depth]].join(' · ')
}

/** The theme rendered by its own tokens: typography, geometry, depth and palette — not just a swatch. */
const BARS = [38, 62, 46, 80, 58, 92]

/** A miniature of the real app in the theme's own tokens: menu, title type, KPI card, chart and primary action. */
function ThemeSpecimen({ theme, mode }: { theme: ThemeDefinition; mode: 'light' | 'dark' }) {
  return (
    <ThemeScope theme={theme.id} mode={mode} inert className="flex h-36 overflow-hidden rounded-xl border border-border">
      <span className="flex w-7 shrink-0 flex-col items-center gap-1.5 border-r border-sidebar-border bg-sidebar py-2.5" aria-hidden="true">
        <span className="size-3.5 rounded-md bg-primary" />
        <span className="mt-1 h-1 w-3 rounded-full bg-foreground/60" />
        <span className="h-1 w-3 rounded-full bg-foreground/25" />
        <span className="h-1 w-3 rounded-full bg-foreground/25" />
        <span className="h-1 w-3 rounded-full bg-foreground/25" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-display text-xl font-bold leading-none">Aa</span>
          <span className="rounded-md border-2 border-border-strong bg-primary px-2 py-0.5 text-[9px] font-semibold text-primary-foreground shadow-hard">Vender</span>
        </span>
        <span className="flex gap-1.5">
          <span className="flex flex-1 flex-col gap-0.5 rounded-lg border border-border bg-card px-1.5 py-1 shadow-elev-1">
            <span className="h-1 w-6 rounded-full bg-muted-foreground/50" />
            <span className="tabular font-display text-[11px] font-bold leading-tight">R$ 576</span>
          </span>
          <span className="flex flex-1 flex-col gap-0.5 rounded-lg border border-border bg-card px-1.5 py-1 shadow-elev-1">
            <span className="h-1 w-5 rounded-full bg-muted-foreground/50" />
            <span className="flex items-center gap-1 text-[11px] font-bold leading-tight">
              <span className="size-1.5 rounded-full bg-success" />
              18
            </span>
          </span>
        </span>
        <span className="mt-auto flex h-9 items-end gap-1 rounded-lg border border-border bg-card px-1.5 pb-1 pt-1.5" aria-hidden="true">
          {BARS.map((h, i) => (
            <span key={i} className="flex-1 rounded-t-sm" style={{ height: `${h}%`, background: i === BARS.length - 1 ? 'var(--primary)' : `var(--chart-${(i % 4) + 1})`, opacity: i === BARS.length - 1 ? 1 : 0.75 }} />
          ))}
        </span>
      </span>
    </ThemeScope>
  )
}

function ModeStrip({ theme }: { theme: ThemeDefinition }) {
  return (
    <span className="flex h-2 overflow-hidden rounded-full" aria-hidden="true">
      {(['light', 'dark'] as const).map((sc) => {
        const sw = swatchFor(theme.id, sc)
        return (
          <span key={sc} className="flex flex-1">
            <span className="flex-1" style={{ background: sw.background }} />
            <span className="flex-1" style={{ background: sw.accent }} />
          </span>
        )
      })}
    </span>
  )
}

interface CardBadges {
  current?: string
  company?: string
  suggested?: Set<string>
}

function CardBody({ theme, mode, on, badges }: { theme: ThemeDefinition; mode: 'light' | 'dark'; on: boolean; badges: CardBadges }) {
  return (
    <>
      <ThemeSpecimen theme={theme} mode={mode} />
      <span className="flex flex-col gap-1 px-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold">{theme.label}</span>
          {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
        </span>
        {theme.personality && <span className="text-xs text-muted-foreground">{theme.personality}</span>}
        <ModeStrip theme={theme} />
        <span className="flex flex-wrap gap-1 pt-1">
          {badges.current === theme.id && <Badge tone="success">Em uso</Badge>}
          {badges.company === theme.id && <Badge tone="info">Padrão da empresa</Badge>}
          {badges.suggested?.has(theme.id) && (
            <Badge tone="brand" icon={<Sparkles aria-hidden="true" />}>
              Sugerido
            </Badge>
          )}
          {theme.accessibility && (
            <Badge tone="neutral" icon={<Accessibility aria-hidden="true" />}>
              Acessibilidade
            </Badge>
          )}
        </span>
      </span>
    </>
  )
}

type Filter = 'all' | ThemeCollectionId

function useShelves(allowed?: string[]) {
  const [filter, setFilter] = useState<Filter>('all')
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const shelves = themesByCollection()
    .map((g) => ({ ...g, themes: allowed ? g.themes.filter((t) => allowed.includes(t.id)) : g.themes }))
    .filter((g) => g.themes.length > 0)
  const shown = filter === 'all' ? shelves : shelves.filter((g) => g.collection.id === filter)
  const controls = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por coleção">
        {[{ id: 'all' as const, label: 'Todos' }, ...shelves.map((s) => ({ id: s.collection.id, label: s.collection.label }))].map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn('rounded-full border px-3 py-1 text-sm transition-colors', filter === f.id ? 'border-border-strong bg-foreground text-background' : 'border-border hover:border-foreground/40')}
          >
            {f.label}
          </button>
        ))}
      </div>
      <SegmentedControl
        size="sm"
        label="Ver amostras no modo"
        value={mode}
        onValueChange={setMode}
        options={[
          { value: 'light', label: 'Claro' },
          { value: 'dark', label: 'Escuro' },
        ]}
      />
    </div>
  )
  return { shown, mode, controls }
}

/** Single choice. Native radios: arrow keys, focus and screen readers work without custom code. */
export function ThemeGallery({
  value,
  onChange,
  allowed,
  badges = {},
  legend,
  brand,
}: {
  value: string
  onChange: (id: string) => void
  allowed?: string[]
  badges?: CardBadges
  legend: string
  /** Shows the "Sua marca" generator above the shelves. */
  brand?: { logoUrl?: string | null; seeds?: string[] }
}) {
  const name = useId()
  const { shown, mode, controls } = useShelves(allowed)
  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="sr-only">{legend}</legend>
      {brand && <BrandThemePicker value={value} onChange={onChange} logoUrl={brand.logoUrl} seeds={brand.seeds} />}
      {controls}
      {shown.map(({ collection, themes }) => (
        <div key={collection.id} className="flex flex-col gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold">{collection.label}</span>
            <span className="text-muted-foreground">{collection.description}</span>
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
            {themes.map((t) => {
              const on = value === t.id
              return (
                <label key={t.id} className="group relative cursor-pointer">
                  <input type="radio" name={name} value={t.id} checked={on} onChange={() => onChange(t.id)} className="peer sr-only" aria-describedby={`${name}-${t.id}-d`} />
                  <span
                    className={cn(
                      'flex h-full flex-col gap-2.5 rounded-2xl border bg-card p-2.5 transition-[transform,border-color,box-shadow] duration-200 motion-reduce:transition-none',
                      'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring',
                      on ? 'border-2 border-border-strong shadow-hard' : 'border-border group-hover:-translate-y-0.5 group-hover:border-foreground/30',
                    )}
                  >
                    <CardBody theme={t} mode={mode} on={on} badges={badges} />
                  </span>
                  <span id={`${name}-${t.id}-d`} className="sr-only">
                    {t.description} {t.usage}
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      ))}
    </fieldset>
  )
}

/** Multiple choice for the admin policy. The company default stays locked on. */
export function ThemeAllowList({ value, onChange, locked }: { value: string[]; onChange: (ids: string[]) => void; locked: string }) {
  const { shown, mode, controls } = useShelves()
  const toggle = (id: string, on: boolean) => onChange(on ? [...new Set([...value, id])] : value.filter((v) => v !== id))
  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="sr-only">Temas que os membros podem escolher</legend>
      {controls}
      {shown.map(({ collection, themes }) => {
        const all = themes.every((t) => value.includes(t.id))
        return (
          <div key={collection.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{collection.label}</p>
              <button type="button" className="text-sm underline-offset-4 hover:underline" onClick={() => onChange(all ? value.filter((v) => v === locked || !themes.some((t) => t.id === v)) : [...new Set([...value, ...themes.map((t) => t.id)])])}>
                {all ? 'Desmarcar coleção' : 'Marcar coleção'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
              {themes.map((t) => {
                const on = value.includes(t.id)
                const isLocked = t.id === locked
                return (
                  <label key={t.id} className={cn('group relative', isLocked ? 'cursor-not-allowed' : 'cursor-pointer')}>
                    <input type="checkbox" checked={on} disabled={isLocked} onChange={(e) => toggle(t.id, e.target.checked)} className="peer sr-only" />
                    <span className={cn('flex h-full flex-col gap-2.5 rounded-2xl border bg-card p-2.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring', on ? 'border-2 border-border-strong' : 'border-dashed border-border opacity-60')}>
                      <CardBody theme={t} mode={mode} on={on} badges={{ company: locked }} />
                      {isLocked && <span className="px-0.5 text-xs text-muted-foreground">O padrão da empresa fica sempre disponível.</span>}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        )
      })}
    </fieldset>
  )
}
