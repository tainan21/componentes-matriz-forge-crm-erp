'use client'

import { ChevronDown, ChevronRight, House, Info } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'
import { cn, MzLink, useClickOutside } from '@matriz/react-utils'
import { Menu } from './menu'

/* ---------- Page ---------- */

export function PageLayout({ children, width = 'default', className }: { children: ReactNode; width?: 'default' | 'wide' | 'narrow' | 'full'; className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-6 px-4 pb-24 pt-5 md:px-8 md:pb-12 md:pt-7',
        width === 'default' && 'max-w-7xl',
        width === 'wide' && 'max-w-[96rem]',
        width === 'narrow' && 'max-w-3xl',
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface Crumb {
  label: string
  href?: string
  /** Sibling destinations: the crumb becomes a dropdown to jump sideways (e.g. Abastecer → Compras). */
  siblings?: { label: string; href: string; active?: boolean }[]
}

/**
 * Breadcrumbs — home icon + trail. Ancestors are links; a crumb with `siblings` opens a menu of
 * its section so the trail also navigates sideways. On phones only the home icon and the current
 * page stay visible.
 */
export function Breadcrumbs({ items, home, className }: { items: Crumb[]; home?: { href: string; label: string }; className?: string }) {
  if (items.length === 0 && !home) return null
  const crumbCls = 'flex min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-1 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
  return (
    <nav aria-label="Trilha" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-0.5 text-sm text-muted-foreground">
        {home && (
          <li className="flex shrink-0 items-center gap-0.5">
            <MzLink href={home.href} aria-label={home.label} title={home.label} className={cn(crumbCls, 'px-1.5')}>
              <House className="size-4" aria-hidden="true" />
            </MzLink>
            {items.length > 0 && <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
          </li>
        )}
        {items.map((c, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${c.label}-${i}`} className={cn('flex min-w-0 items-center gap-0.5', !last && 'hidden sm:flex')}>
              {c.siblings && c.siblings.length > 1 ? (
                <Menu
                  label={`Páginas de ${c.label}`}
                  align="start"
                  width="w-60"
                  trigger={(p) => (
                    <button
                      type="button"
                      onClick={p.toggle}
                      id={p.id}
                      aria-expanded={p['aria-expanded']}
                      aria-haspopup={p['aria-haspopup']}
                      aria-controls={p['aria-controls']}
                      aria-current={last ? 'page' : undefined}
                      className={cn(crumbCls, last && 'font-medium text-foreground')}
                    >
                      <span className="truncate">{c.label}</span>
                      <ChevronDown className={cn('size-3.5 shrink-0 transition-transform', p.open && 'rotate-180')} aria-hidden="true" />
                    </button>
                  )}
                  items={c.siblings.map((s) => ({ label: s.label, href: s.href, checked: Boolean(s.active) }))}
                />
              ) : c.href && !last ? (
                <MzLink href={c.href} className={crumbCls}>
                  <span className="truncate">{c.label}</span>
                </MzLink>
              ) : (
                <span className={cn('truncate px-1.5', last && 'font-medium text-foreground')} aria-current={last ? 'page' : undefined}>
                  {c.label}
                </span>
              )}
              {!last && <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  eyebrow?: ReactNode
  /** Primary + secondary actions, right aligned on desktop, wrapped on mobile. */
  actions?: ReactNode
  /** Meta row under the title (badges, last update, provenance). */
  meta?: ReactNode
  /** Section tabs rendered under the header. */
  tabs?: ReactNode
  /** Leading visual (icon tile, product image, avatar). */
  leading?: ReactNode
  className?: string
}

/**
 * InfoHint — the (i) next to a title. Long explanations live here instead of on the page:
 * hover or focus previews it, click/tap pins it open (links inside stay clickable), Escape closes.
 */
export function InfoHint({ children, label = 'Mais informações', size = 'md', className }: { children: ReactNode; label?: string; size?: 'sm' | 'md'; className?: string }) {
  const [pinned, setPinned] = useState(false)
  const [hover, setHover] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const id = useId()
  const open = pinned || hover
  useClickOutside(ref, () => setPinned(false), pinned)
  return (
    <span
      ref={ref}
      className={cn('relative inline-flex shrink-0 align-middle', className)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setPinned(false)
          setHover(false)
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setPinned((p) => !p)}
        onFocus={() => setHover(true)}
        onBlur={(e) => {
          if (!ref.current?.contains(e.relatedTarget as Node)) setHover(false)
        }}
        className={cn(
          'flex items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          open && 'bg-accent text-foreground',
          size === 'md' ? 'size-7 [&_svg]:size-[18px]' : 'size-6 [&_svg]:size-4',
        )}
      >
        <Info aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="note"
          className="animate-fade-up absolute left-0 top-full z-50 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-3 text-left font-sans text-sm font-normal normal-case leading-relaxed tracking-normal text-popover-foreground shadow-elev-3"
        >
          {children}
        </span>
      )}
    </span>
  )
}

export function PageHeader({ title, description, eyebrow, actions, meta, tabs, leading, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4', className)}>
      <div className="flex min-w-0 items-start gap-4">
        {leading}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>}
          {/* Title and primary actions share one row, so the action sits at the title's eye line. */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 data-slot="page-title" className="text-balance font-display text-[length:var(--title-size)] leading-[1.05] md:text-[length:var(--title-size-md)]">{title}</h1>
              {description && <InfoHint label="Sobre esta página">{description}</InfoHint>}
            </div>
            {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {meta && <div className="mt-1 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
      </div>
      {tabs}
    </header>
  )
}

/* ---------- Panel ---------- */

export interface PanelProps {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  footer?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
  /** Remove body padding (tables, lists). */
  flush?: boolean
  id?: string
  as?: 'section' | 'div' | 'article'
  'data-tour'?: string
}

export function Panel({ title, description, actions, footer, children, className, bodyClassName, flush, id, as: Tag = 'section', ...rest }: PanelProps) {
  const headingId = useId()
  return (
    <Tag
      id={id}
      data-tour={rest['data-tour']}
      data-surface="panel"
      aria-labelledby={title ? headingId : undefined}
      className={cn('flex min-w-0 flex-col rounded-(--panel-radius) border-(length:--panel-border-width) border-(--panel-border) border-t-(length:--panel-rule-width) border-t-(--panel-rule) bg-(--panel-bg) text-card-foreground shadow-(--panel-shadow)', className)}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-1 pt-4">
          <div className="flex min-w-0 items-center gap-1">
            {title && (
              <h2 id={headingId} className="font-display text-base font-semibold tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <InfoHint size="sm" label={typeof title === 'string' ? `Sobre ${title}` : 'Mais informações'}>
                {description}
              </InfoHint>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </div>
      )}
      <div className={cn('min-w-0 flex-1', !flush && 'px-5 pb-5 pt-3', flush && (title || actions) && 'pt-2', bodyClassName)}>{children}</div>
      {footer && <div className="border-t border-border px-5 py-3">{footer}</div>}
    </Tag>
  )
}

export function DescriptionList({
  items,
  columns = 1,
  className,
}: {
  items: { label: ReactNode; value: ReactNode; hint?: ReactNode }[]
  columns?: 1 | 2 | 3
  className?: string
}) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-3', className)}>
      {items.map((it, i) => (
        <div key={i} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">{it.label}</dt>
          <dd className="min-w-0 text-sm font-medium text-foreground">{it.value}</dd>
          {it.hint && <dd className="text-xs text-muted-foreground">{it.hint}</dd>}
        </div>
      ))}
    </dl>
  )
}

/* ---------- Tabs ---------- */

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  count?: number
  icon?: ReactNode
}

/** State tabs (ARIA tablist) with roving arrows. Panels are rendered by the consumer. */
export function Tabs<T extends string>({
  value,
  onValueChange,
  items,
  label,
  className,
}: {
  value: T
  onValueChange: (v: T) => void
  items: TabItem<T>[]
  label: string
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const idx = items.findIndex((i) => i.value === value)
    const next = items[(idx + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length]
    onValueChange(next.value)
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
  }
  return (
    <div ref={ref} role="tablist" data-slot="tabs" aria-label={label} onKeyDown={onKey} className={cn('flex max-w-full gap-1 overflow-x-auto border-b border-border no-scrollbar', className)}>
      {items.map((it) => {
        const selected = it.value === value
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(it.value)}
            className={cn(
              'relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors [&_svg]:size-4',
              selected ? 'border-border-strong text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {it.icon}
            {it.label}
            {it.count !== undefined && <span className={cn('tabular rounded-full px-1.5 text-[11px]', selected ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{it.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Route tabs for sibling pages of a section (Estoque · Contagens · Histórico · Inteligência). */
export function SectionTabs({ items, active, label }: { items: { href: string; label: ReactNode; count?: number }[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="flex max-w-full gap-1 overflow-x-auto border-b border-border no-scrollbar">
      {items.map((it) => {
        const selected = it.href === active
        return (
          <MzLink
            key={it.href}
            href={it.href}
            aria-current={selected ? 'page' : undefined}
            className={cn(
              '-mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors',
              selected ? 'border-border-strong text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {it.label}
            {it.count !== undefined && <span className="tabular rounded-full bg-muted px-1.5 text-[11px]">{it.count}</span>}
          </MzLink>
        )
      })}
    </nav>
  )
}

/* ---------- Stepper ---------- */

export function Stepper({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn('flex w-full items-center gap-2', className)} aria-label="Etapas">
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-semibold tabular',
                state === 'done' && 'border-border-strong bg-foreground text-background',
                state === 'current' && 'border-border-strong bg-primary text-primary-foreground',
                state === 'todo' && 'border-input text-muted-foreground',
              )}
            >
              {i + 1}
            </span>
            <span className={cn('hidden truncate text-sm sm:inline', state === 'todo' ? 'text-muted-foreground' : 'font-medium')}>{s}</span>
            {i < steps.length - 1 && <span className={cn('h-px min-w-4 flex-1', i < current ? 'bg-foreground' : 'bg-border')} aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Inline callout ---------- */

export function Callout({
  tone = 'info',
  title,
  children,
  icon,
  action,
  className,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success' | 'simulation' | 'neutral'
  title?: ReactNode
  children?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const toneCls = {
    info: 'border-info/30 bg-info/8 [&>svg]:text-info',
    warning: 'border-warning/35 bg-warning/10 [&>svg]:text-warning',
    danger: 'border-destructive/35 bg-destructive/8 [&>svg]:text-destructive',
    success: 'border-success/30 bg-success/8 [&>svg]:text-success',
    simulation: 'border-simulation/30 bg-simulation/8 bg-hatch [&>svg]:text-simulation',
    neutral: 'border-border bg-muted/60',
  }[tone]
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'note'}
      className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0', toneCls, className)}
    >
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-relaxed text-foreground/85">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
