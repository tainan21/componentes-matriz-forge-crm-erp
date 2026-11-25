'use client'

import { Bookmark, Check, ListFilter, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, SearchInput } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { Popover } from './menu'

export interface FilterDef {
  id: string
  label: string
  options: { value: string; label: string; count?: number }[]
  /** Multi-select (chips) vs single choice. */
  multiple?: boolean
}

export type FilterValues = Record<string, string[]>

export interface SavedView {
  id: string
  label: string
  count?: number
}

export interface CollectionToolbarProps {
  search: string
  onSearchChange: (v: string) => void
  searchPlaceholder?: string
  filters?: FilterDef[]
  values?: FilterValues
  onValuesChange?: (v: FilterValues) => void
  views?: SavedView[]
  activeView?: string
  onViewChange?: (id: string) => void
  /** Right side: sort select, layout toggle, export… */
  trailing?: ReactNode
  resultCount?: number
  className?: string
}

/**
 * Search + saved views + filter popover + removable chips.
 * State is owned by the consumer so it can live in the URL.
 */
export function CollectionToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Buscar',
  filters = [],
  values = {},
  onValuesChange,
  views,
  activeView,
  onViewChange,
  trailing,
  resultCount,
  className,
}: CollectionToolbarProps) {
  const activeChips = filters.flatMap((f) => (values[f.id] ?? []).map((v) => ({ filter: f, value: v, label: f.options.find((o) => o.value === v)?.label ?? v })))
  const activeCount = activeChips.length

  const toggleValue = (f: FilterDef, v: string) => {
    const cur = values[f.id] ?? []
    const next = f.multiple ? (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]) : cur.includes(v) ? [] : [v]
    onValuesChange?.({ ...values, [f.id]: next })
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {views && views.length > 0 && (
        <div role="tablist" aria-label="Visões salvas" className="flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar">
          <Bookmark className="mr-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {views.map((v) => {
            const selected = v.id === activeView
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onViewChange?.(v.id)}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
                  selected ? 'border-border-strong bg-foreground text-background' : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {v.label}
                {v.count !== undefined && <span className={cn('tabular text-xs', selected ? 'text-background/70' : 'text-muted-foreground')}>{v.count}</span>}
              </button>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onValueChange={onSearchChange} placeholder={searchPlaceholder} className="w-full sm:w-72" />
        {filters.length > 0 && (
          <Popover
            label="Filtros"
            align="start"
            panelClassName="w-[min(92vw,22rem)] p-1"
            trigger={(p) => (
              <Button variant="secondary" size="sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} icon={<ListFilter aria-hidden="true" />}>
                Filtros
                {activeCount > 0 && <span className="tabular rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{activeCount}</span>}
              </Button>
            )}
          >
            {(close) => (
              <div className="flex max-h-[60vh] flex-col overflow-y-auto scrollbar-thin">
                {filters.map((f) => (
                  <fieldset key={f.id} className="flex flex-col gap-0.5 border-b border-border p-2 last:border-0">
                    <legend className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{f.label}</legend>
                    {f.options.map((o) => {
                      const on = (values[f.id] ?? []).includes(o.value)
                      return (
                        <button
                          key={o.value}
                          type="button"
                          role={f.multiple ? 'menuitemcheckbox' : 'menuitemradio'}
                          aria-checked={on}
                          onClick={() => toggleValue(f, o.value)}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-accent"
                        >
                          <span className={cn('flex size-4 items-center justify-center rounded border', on ? 'border-border-strong bg-foreground text-background' : 'border-input')}>
                            {on && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                          </span>
                          <span className="flex-1">{o.label}</span>
                          {o.count !== undefined && <span className="tabular text-xs text-muted-foreground">{o.count}</span>}
                        </button>
                      )
                    })}
                  </fieldset>
                ))}
                <div className="flex justify-between gap-2 p-2">
                  <Button variant="ghost" size="sm" onClick={() => onValuesChange?.({})} disabled={activeCount === 0}>
                    Limpar
                  </Button>
                  <Button variant="ink" size="sm" onClick={close}>
                    Ver resultados
                  </Button>
                </div>
              </div>
            )}
          </Popover>
        )}
        {resultCount !== undefined && (
          <span className="tabular text-sm text-muted-foreground" aria-live="polite">
            {resultCount} {resultCount === 1 ? 'resultado' : 'resultados'}
          </span>
        )}
        {trailing && <div className="ml-auto flex flex-wrap items-center gap-2">{trailing}</div>}
      </div>
      {activeCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((c) => (
            <button
              key={`${c.filter.id}:${c.value}`}
              type="button"
              onClick={() => toggleValue(c.filter, c.value)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-card pl-2.5 pr-1.5 text-xs font-medium hover:border-foreground/40"
              aria-label={`Remover filtro ${c.filter.label}: ${c.label}`}
            >
              <span className="text-muted-foreground">{c.filter.label}:</span> {c.label}
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ))}
          <Button variant="link" size="xs" onClick={() => onValuesChange?.({})}>
            Limpar tudo
          </Button>
        </div>
      )}
    </div>
  )
}

/** Applies FilterValues to rows with a per-filter accessor. Empty filters pass everything. */
export function applyFilters<T>(rows: T[], values: FilterValues, accessors: Record<string, (row: T) => string | string[] | null | undefined>): T[] {
  const active = Object.entries(values).filter(([, v]) => v.length > 0)
  if (active.length === 0) return rows
  return rows.filter((r) =>
    active.every(([id, vals]) => {
      const get = accessors[id]
      if (!get) return true
      const v = get(r)
      if (v === null || v === undefined) return false
      return Array.isArray(v) ? v.some((x) => vals.includes(x)) : vals.includes(v)
    }),
  )
}

/** Accent/case-insensitive match across several fields. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = normalize(query.trim())
  if (!q) return true
  return fields.some((f) => f && normalize(f).includes(q))
}

function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
