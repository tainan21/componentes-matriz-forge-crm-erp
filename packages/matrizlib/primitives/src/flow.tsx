'use client'

import { Check, ChevronsUpDown, type LucideIcon, Undo2, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { useVoice } from '@matriz/themes'

/* ---------- Stepper ---------- */
export function Stepper({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn('flex items-center gap-2', className)} aria-label="Progresso">
      {steps.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums transition-colors',
                state === 'done' && 'border-primary bg-primary text-primary-foreground',
                state === 'current' && 'mz-glow border-transparent bg-card text-foreground',
                state === 'todo' && 'border-border bg-card text-muted-foreground',
              )}
              data-glow={state === 'current' ? 'line' : undefined}
            >
              {state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn('hidden truncate text-sm sm:block', state === 'todo' ? 'text-muted-foreground' : 'font-medium')}>{label}</span>
            {i < steps.length - 1 && <span className={cn('h-px flex-1', i < current ? 'bg-primary' : 'bg-border')} aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Timeline ---------- */
export interface TimelineItem {
  title: string
  time: string
  body?: string
  icon?: LucideIcon
  live?: boolean
}
export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {items.map((it, i) => {
        const Icon = it.icon
        return (
          <li key={`${it.title}-${i}`} className="flex gap-3">
            <span className="flex flex-col items-center">
              <span
                className={cn('grid size-8 shrink-0 place-items-center rounded-full border bg-card', it.live ? 'mz-glow border-transparent' : 'border-border')}
                data-glow={it.live ? 'trace' : undefined}
              >
                {Icon ? <Icon className="size-4 text-muted-foreground" aria-hidden="true" /> : <span className="size-2 rounded-full bg-primary" />}
              </span>
              {i < items.length - 1 && <span className="w-px flex-1 bg-border" aria-hidden="true" />}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5 pb-5">
              <span className="flex items-baseline gap-2">
                <span className="text-sm font-semibold">{it.title}</span>
                <time className="text-xs tabular-nums text-muted-foreground">{it.time}</time>
              </span>
              {it.body && <span className="text-sm leading-relaxed text-muted-foreground">{it.body}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon: Icon, title, description, action, className }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div data-slot="empty" className={cn('flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center', className)}>
      <span className="grid size-11 place-items-center rounded-xl bg-muted">
        <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-display text-base font-semibold text-balance">{title}</span>
        {description && <span className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</span>}
      </span>
      {action}
    </div>
  )
}

/* ---------- UndoToast ---------- */
/** Inline toast with "Desfazer". Parent owns visibility; `onUndo` restores, `onClose` dismisses. */
export function UndoToast({ message, onUndo, onClose, className }: { message: string; onUndo: () => void; onClose: () => void; className?: string }) {
  const voice = useVoice()
  return (
    <div role="status" className={cn('flex items-center gap-3 rounded-xl border border-border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-elev-2', className)}>
      <span className="flex-1">{message}</span>
      <button type="button" onClick={onUndo} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-primary transition-colors hover:bg-primary/10">
        <Undo2 className="size-4" aria-hidden="true" />
        {voice.undo}
      </button>
      <button type="button" onClick={onClose} aria-label={voice.dismiss} className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

/* ---------- Combobox ---------- */
export interface ComboboxProps {
  label: string
  options: string[]
  value: string | null
  onValueChange: (v: string | null) => void
  placeholder?: string
  className?: string
}
export function Combobox({ label, options, value, onValueChange, placeholder = 'Buscar…', className }: ComboboxProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const filtered = options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()))

  function choose(o: string) {
    onValueChange(o)
    setQuery('')
    setOpen(false)
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && filtered[active]) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return
      e.preventDefault()
      choose(filtered[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className={cn('relative flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && filtered[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          value={open ? query : (value ?? '')}
          placeholder={value ?? placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={onKey}
          className="h-10 w-full rounded-xl border border-input bg-card pl-3 pr-9 text-sm shadow-elev-1 outline-none focus-visible:ring-3 focus-visible:ring-primary/45"
        />
        <ChevronsUpDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-elev-2">
          {filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Nada encontrado</li>}
          {filtered.map((o, i) => (
            <li
              key={o}
              id={`${id}-${i}`}
              role="option"
              aria-selected={o === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o)}
              onMouseEnter={() => setActive(i)}
              className={cn('flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm', i === active && 'bg-muted')}
            >
              {o}
              {o === value && <Check className="size-4 text-primary" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
