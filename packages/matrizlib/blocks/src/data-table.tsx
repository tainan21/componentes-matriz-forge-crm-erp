'use client'

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Button, Checkbox, Skeleton } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'

export interface DataColumn<T> {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Enables sorting on this column. */
  sortValue?: (row: T) => string | number | null
  align?: 'left' | 'right' | 'center'
  className?: string
  headerClassName?: string
  /** Hide on narrow desktop widths (mobile always uses the card layout). */
  hideBelow?: 'lg' | 'xl'
  width?: string
}

export type SortState = { id: string; dir: 'asc' | 'desc' } | null

export interface DataTableProps<T> {
  rows: T[]
  columns: DataColumn<T>[]
  getRowId: (row: T) => string
  caption: string
  /** Makes the whole row a link (stretched link on the first column). */
  rowHref?: (row: T) => string
  onRowClick?: (row: T) => void
  /** Mobile (< md) card renderer. Without it, the first 3 columns are stacked. */
  mobileCard?: (row: T) => ReactNode
  selectable?: boolean
  selected?: Set<string>
  onSelectedChange?: (ids: Set<string>) => void
  defaultSort?: SortState
  pageSize?: number
  empty?: ReactNode
  loading?: boolean
  footer?: ReactNode
  rowClassName?: (row: T) => string | undefined
  className?: string
  /** Visually mark rows (e.g. simulated orders) with a hatch + label. */
  rowBadge?: (row: T) => ReactNode
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  caption,
  rowHref,
  onRowClick,
  mobileCard,
  selectable,
  selected,
  onSelectedChange,
  defaultSort = null,
  pageSize = 12,
  empty,
  loading,
  footer,
  rowClassName,
  className,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<SortState>(defaultSort)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.id === sort.id)
    if (!col?.sortValue) return rows
    const get = col.sortValue
    return rows.toSorted((a, b) => {
      const va = get(a)
      const vb = get(b)
      if (va === vb) return 0
      if (va === null) return 1
      if (vb === null) return -1
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR')
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, sort, columns])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pageCount - 1)
  const visible = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)
  const sel = selected ?? new Set<string>()
  const visibleIds = visible.map(getRowId)
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => sel.has(id))
  const someVisibleSelected = visibleIds.some((id) => sel.has(id))

  const toggleAll = () => {
    const next = new Set(sel)
    if (allVisibleSelected) for (const id of visibleIds) next.delete(id)
    else for (const id of visibleIds) next.add(id)
    onSelectedChange?.(next)
  }
  const toggle = (id: string) => {
    const next = new Set(sel)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onSelectedChange?.(next)
  }
  const cycleSort = (id: string) => {
    setPage(0)
    setSort((s) => (!s || s.id !== id ? { id, dir: 'asc' } : s.dir === 'asc' ? { id, dir: 'desc' } : null))
  }

  const hideCls = (c: DataColumn<T>) => (c.hideBelow === 'lg' ? 'hidden lg:table-cell' : c.hideBelow === 'xl' ? 'hidden xl:table-cell' : '')
  const alignCls = (c: DataColumn<T>) => (c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left')

  if (!loading && rows.length === 0) return <div className={className}>{empty}</div>

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block scrollbar-thin">
        <table data-slot="table" className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className="sticky top-0 w-10 border-b border-border bg-card px-3 py-(--head-py)">
                  <Checkbox checked={allVisibleSelected} indeterminate={!allVisibleSelected && someVisibleSelected} onCheckedChange={toggleAll} aria-label="Selecionar todos desta página" />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.id === c.id
                return (
                  <th
                    key={c.id}
                    scope="col"
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn('sticky top-0 whitespace-nowrap border-b border-border bg-(--table-head-bg) px-3 py-(--head-py) text-xs font-medium text-muted-foreground', alignCls(c), hideCls(c), c.headerClassName)}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => cycleSort(c.id)}
                        className={cn('-mx-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-accent hover:text-foreground', active && 'text-foreground', c.align === 'right' && 'flex-row-reverse')}
                      >
                        {c.header}
                        {active ? (
                          sort.dir === 'asc' ? <ArrowUp className="size-3.5" aria-hidden="true" /> : <ArrowDown className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-40" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    {selectable && <td className="border-b border-border px-3 py-3" />}
                    {columns.map((c) => (
                      <td key={c.id} className={cn('border-b border-border px-3 py-3', hideCls(c))}>
                        <Skeleton className="h-4 w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))
              : visible.map((row) => {
                  const id = getRowId(row)
                  const href = rowHref?.(row)
                  const isSel = sel.has(id)
                  return (
                    <tr
                      key={id}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'group relative transition-colors hover:bg-accent/60',
                        (href || onRowClick) && 'cursor-pointer',
                        isSel && 'bg-primary/10 hover:bg-primary/15',
                        rowClassName?.(row),
                      )}
                    >
                      {selectable && (
                        <td className="relative z-10 border-b border-border px-3 py-(--cell-py)" onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={isSel} onCheckedChange={() => toggle(id)} aria-label="Selecionar linha" />
                        </td>
                      )}
                      {columns.map((c, ci) => (
                        <td key={c.id} className={cn('border-b border-border px-3 py-(--cell-py) align-middle', alignCls(c), hideCls(c), c.className)}>
                          {ci === 0 && href ? (
                            <MzLink href={href} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ring">
                              {c.cell(row)}
                            </MzLink>
                          ) : (
                            c.cell(row)
                          )}
                        </td>
                      ))}
                    </tr>
                  )
                })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="flex flex-col divide-y divide-border md:hidden" aria-label={caption}>
        {loading
          ? Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="flex flex-col gap-2 px-4 py-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </li>
            ))
          : visible.map((row) => {
              const id = getRowId(row)
              const href = rowHref?.(row)
              const body = mobileCard ? (
                mobileCard(row)
              ) : (
                <div className="flex flex-col gap-2">
                  {columns[0] && <div className="min-w-0 font-medium">{columns[0].cell(row)}</div>}
                  {/* Without headers, bare values like "8" lose their meaning on cards. */}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {columns
                      .slice(1)
                      .filter((c) => c.header)
                      .slice(0, 4)
                      .map((c) => (
                        <div key={c.id} className="min-w-0">
                          <dt className="text-xs text-muted-foreground">{c.header}</dt>
                          <dd className="mt-0.5 min-w-0 text-sm">{c.cell(row)}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              )
              return (
                <li key={id} className={cn('relative flex items-start gap-3 px-4 py-3', sel.has(id) && 'bg-primary/10', rowClassName?.(row))}>
                  {selectable && (
                    <span className="relative z-10 pt-0.5">
                      <Checkbox checked={sel.has(id)} onCheckedChange={() => toggle(id)} aria-label="Selecionar" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    {href ? (
                      <MzLink href={href} className="block after:absolute after:inset-0 after:content-['']">
                        {body}
                      </MzLink>
                    ) : onRowClick ? (
                      <button type="button" className="block w-full text-left" onClick={() => onRowClick(row)}>
                        {body}
                      </button>
                    ) : (
                      body
                    )}
                  </div>
                </li>
              )
            })}
      </ul>

      {(pageCount > 1 || footer) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-sm">
          <div className="text-muted-foreground">{footer}</div>
          {pageCount > 1 && (
            <div className="flex items-center gap-2">
              <span className="tabular text-muted-foreground">
                {safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)} de {sorted.length}
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setPage(safePage - 1)} disabled={safePage === 0} aria-label="Página anterior">
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setPage(safePage + 1)} disabled={safePage >= pageCount - 1} aria-label="Próxima página">
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Floating action bar for bulk operations on a selection. */
export function BulkActionBar({ count, onClear, children, noun = 'selecionado' }: { count: number; onClear: () => void; children: ReactNode; noun?: string }) {
  if (count === 0) return null
  return (
    <div role="region" aria-label="Ações em lote" className="animate-fade-up fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border-2 border-border-strong bg-popover p-2 pl-4 shadow-hard-lg md:bottom-6">
      <span className="tabular text-sm font-semibold" aria-live="polite">
        {count} {count === 1 ? noun : `${noun}s`}
      </span>
      <div className="ml-auto flex flex-wrap items-center gap-1.5">{children}</div>
      <Button variant="ghost" size="icon-sm" onClick={onClear} aria-label="Limpar seleção">
        <X aria-hidden="true" />
      </Button>
    </div>
  )
}
