'use client'

import { type ReactNode, useState } from 'react'
import { Button } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'

/**
 * Record building blocks: `RecordDetail` (main column + side column that stacks on phones) and
 * `ActivityTimeline` (one history fed by many sources, filterable by source).
 */

export function RecordDetail({ children, aside, asideLabel = 'Detalhes', className }: { children: ReactNode; aside?: ReactNode; asideLabel?: string; className?: string }) {
  return (
    <div className={cn('grid gap-6', aside && 'lg:grid-cols-[minmax(0,1fr)_22rem]', className)}>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      {aside && (
        <aside aria-label={asideLabel} className="flex min-w-0 flex-col gap-6">
          {aside}
        </aside>
      )}
    </div>
  )
}

/* ---------- Activity timeline ---------- */

export interface ActivityItem {
  id: string
  /** ISO date: used to sort (newest first). */
  at: string
  /** Already formatted for display. */
  time: string
  source: string
  title: ReactNode
  body?: ReactNode
  icon?: ReactNode
  href?: string
}

export interface ActivitySource {
  id: string
  label: string
}

/** Newest first, optionally only the given sources. Pure (tested). */
export function filterActivity<T extends Pick<ActivityItem, 'at' | 'source'>>(items: readonly T[], sources: ReadonlySet<string> | null): T[] {
  return items.filter((i) => !sources || sources.size === 0 || sources.has(i.source)).sort((a, b) => b.at.localeCompare(a.at))
}

export interface ActivityTimelineProps {
  items: readonly ActivityItem[]
  sources: readonly ActivitySource[]
  label?: string
  empty?: ReactNode
  /** Rows shown before "Mostrar mais". */
  pageSize?: number
}

export function ActivityTimeline({ items, sources, label = 'Histórico', empty, pageSize = 12 }: ActivityTimelineProps) {
  const [active, setActive] = useState<Set<string>>(new Set())
  const [limit, setLimit] = useState(pageSize)
  const rows = filterActivity(items, active)
  const countOf = (id: string) => items.filter((i) => i.source === id).length
  const toggle = (id: string) =>
    setActive((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const labelOf = (id: string) => sources.find((s) => s.id === id)?.label ?? id

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Filtrar ${label.toLowerCase()} por origem`}>
        <button
          type="button"
          aria-pressed={active.size === 0}
          onClick={() => setActive(new Set())}
          className={cn('inline-flex h-7 items-center rounded-full px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring', active.size === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
        >
          {`Tudo ${items.length}`}
        </button>
        {sources.map((s) => {
          const on = active.has(s.id)
          const n = countOf(s.id)
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              disabled={n === 0}
              onClick={() => toggle(s.id)}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
              <span className="tabular-nums opacity-80">{n}</span>
            </button>
          )
        })}
      </div>
      {rows.length === 0 ? (
        (empty ?? <p className="text-sm text-muted-foreground">Nada registrado ainda.</p>)
      ) : (
        <ol className="flex flex-col" aria-label={label}>
          {rows.slice(0, limit).map((i, idx) => (
            <li key={i.id} className="relative flex gap-3 pb-4 last:pb-0">
              {idx < Math.min(limit, rows.length) - 1 && <span className="absolute bottom-0 left-4 top-9 w-px bg-border" aria-hidden="true" />}
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground [&_svg]:size-4" aria-hidden="true">
                {i.icon}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{labelOf(i.source)}</span>
                  <time dateTime={i.at}>{i.time}</time>
                </p>
                <div className="text-sm">{i.href ? <MzLink href={i.href} className="font-medium underline-offset-4 hover:underline">{i.title}</MzLink> : i.title}</div>
                {i.body && <div className="text-pretty text-sm leading-relaxed text-muted-foreground">{i.body}</div>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {rows.length > limit && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setLimit((l) => l + pageSize)}>
          {`Mostrar mais (${rows.length - limit})`}
        </Button>
      )}
    </div>
  )
}
