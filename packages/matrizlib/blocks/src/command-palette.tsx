'use client'

import { CornerDownLeft, Search } from 'lucide-react'
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { matchesSearch } from './collection-toolbar'

export interface CommandItem {
  id: string
  label: string
  group: string
  hint?: string
  keywords?: string
  icon?: ReactNode
  shortcut?: string
  onRun: () => void
}

/**
 * ⌘K palette. Pages, actions and records in one list; arrows + Enter, Escape closes.
 * Built on <dialog> for focus containment; results are announced with aria-activedescendant.
 */
export function CommandPalette({
  open,
  onOpenChange,
  items,
  placeholder = 'Buscar páginas, ações, pedidos, produtos…',
  emptyHint,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: CommandItem[]
  placeholder?: string
  emptyHint?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      el.showModal()
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (!open && el.open) el.close()
  }, [open])

  const results = useMemo(() => {
    const filtered = items.filter((i) => matchesSearch(query, i.label, i.hint, i.keywords, i.group))
    return query ? filtered.slice(0, 40) : filtered.filter((i) => i.group !== 'Registros').slice(0, 24)
  }, [items, query])

  const groups = useMemo(() => {
    const map = new Map<string, CommandItem[]>()
    for (const r of results) map.set(r.group, [...(map.get(r.group) ?? []), r])
    return [...map.entries()]
  }, [results])

  const run = (item: CommandItem | undefined) => {
    if (!item) return
    onOpenChange(false)
    item.onRun()
  }

  let flatIndex = -1

  return (
    <dialog
      ref={ref}
      aria-label="Paleta de comandos"
      onCancel={(e) => {
        e.preventDefault()
        onOpenChange(false)
      }}
      onClick={(e) => e.target === e.currentTarget && onOpenChange(false)}
      className="mx-auto mt-[12vh] w-[min(94vw,40rem)] overflow-hidden rounded-2xl border-2 border-border-strong bg-popover p-0 text-popover-foreground opacity-0 shadow-hard-lg transition-[opacity,overlay,display] duration-(--motion-fast) transition-discrete open:opacity-100 starting:open:opacity-0 backdrop:bg-foreground/35 backdrop:backdrop-blur-[2px]"
    >
      {open && (
        <div className="flex max-h-[70vh] flex-col">
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActive((a) => Math.min(results.length - 1, a + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((a) => Math.max(0, a - 1))
                } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault()
                  run(results[active])
                }
              }}
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
              placeholder={placeholder}
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">Esc</kbd>
          </div>
          <div id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2 scrollbar-thin">
            {results.length === 0 && <div className="px-3 py-10 text-center text-sm text-muted-foreground">{emptyHint ?? 'Nada encontrado.'}</div>}
            {groups.map(([group, list]) => (
              <div key={group} role="group" aria-label={group} className="mb-1">
                <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{group}</div>
                {list.map((item) => {
                  flatIndex++
                  const idx = flatIndex
                  const selected = idx === active
                  return (
                    <div
                      key={item.id}
                      id={`${listId}-${item.id}`}
                      role="option"
                      aria-selected={selected}
                      onMouseMove={() => setActive(idx)}
                      onClick={() => run(item)}
                      className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm [&_svg]:size-4', selected ? 'bg-primary/20 text-foreground' : 'text-foreground/90')}
                    >
                      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{item.icon}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{item.label}</span>
                        {item.hint && <span className="truncate text-xs text-muted-foreground">{item.hint}</span>}
                      </span>
                      {item.shortcut && <kbd className="rounded-md border border-border bg-muted px-1.5 text-[11px] text-muted-foreground">{item.shortcut}</kbd>}
                      {selected && <CornerDownLeft className="text-muted-foreground" aria-hidden="true" />}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 border-t border-border bg-sunken/50 px-4 py-2 text-xs text-muted-foreground">
            <span>
              <kbd className="font-sans">↑↓</kbd> navegar
            </span>
            <span>
              <kbd className="font-sans">Enter</kbd> abrir
            </span>
            <span className="ml-auto tabular">{results.length} itens</span>
          </div>
        </div>
      )}
    </dialog>
  )
}
