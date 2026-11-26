'use client'

import { ChevronDown, PanelLeftOpen, Pin, PinOff, Search, X } from 'lucide-react'
import { motion } from 'motion/react'
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Tooltip } from '@matriz/primitives'
import { cn, MzLink, useHotkey } from '@matriz/react-utils'
import { PinHoldButton } from './pin-hold-button'
import { useSidebarDock } from './sidebar-dock'

export interface SidebarNavItem {
  id: string
  label: string
  href: string
  icon: ReactNode
  badge?: number | string
  badgeTone?: 'brand' | 'danger' | 'neutral' | 'success'
  /** What the number counts ("aguardando", "abaixo do mínimo"). Read aloud and shown in the rail tooltip. */
  badgeLabel?: string
  keywords?: string
  /** Exact match only (e.g. the app root). */
  exact?: boolean
  'data-tour'?: string
}

export interface SidebarNavGroup {
  id: string
  label: string
  items: SidebarNavItem[]
  'data-tour'?: string
}

export interface SmartSidebarProps {
  header: ReactNode
  groups: SidebarNavGroup[]
  pathname: string
  collapsed: boolean
  onCollapsedChange: (c: boolean) => void
  pinned: string[]
  onTogglePin: (id: string) => void
  collapsedGroups: string[]
  onToggleGroup: (id: string) => void
  footer?: ReactNode
  /** Called after navigating (closes the mobile sheet). */
  onNavigate?: () => void
  /** Rail mode is desktop only; the mobile sheet always renders expanded. */
  variant?: 'desktop' | 'sheet'
  className?: string
}

/** Longest-prefix match so /erp/orders/new does not also light up /erp/orders. */
export function resolveActiveNavId(groups: SidebarNavGroup[], pathname: string): string | null {
  let best: SidebarNavItem | null = null
  for (const g of groups)
    for (const it of g.items) {
      const match = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(`${it.href}/`)
      if (match && (!best || it.href.length > best.href.length)) best = it
    }
  return best?.id ?? null
}

type Overflow = 'none' | 'top' | 'bottom' | 'both'

/** Which edges of a scroller still hide content; drives the `scroll-fade-y` hint. */
function useScrollOverflow(ref: RefObject<HTMLElement | null>, deps: unknown[]): Overflow {
  const [overflow, setOverflow] = useState<Overflow>('none')
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const top = el.scrollTop > 2
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2
      setOverflow(top && bottom ? 'both' : top ? 'top' : bottom ? 'bottom' : 'none')
    }
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', measure)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure when the list changes
  }, deps)
  return overflow
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * SmartSidebar — grouped navigation with:
 *  · Fixados: pin any destination to the top (persisted by the consumer)
 *  · Quick filter: type to narrow every group ("/" focuses it)
 *  · Collapsible groups and an icon rail mode ("[" toggles)
 *  · Live badges (queue sizes, alerts) and longest-prefix active state
 */
export function SmartSidebar({
  header,
  groups,
  pathname,
  collapsed,
  onCollapsedChange,
  pinned,
  onTogglePin,
  collapsedGroups,
  onToggleGroup,
  footer,
  onNavigate,
  variant = 'desktop',
  className,
}: SmartSidebarProps) {
  // Inside a desktop SidebarDock the dock owns expanded / rail / hidden; elsewhere `collapsed` does.
  const dock = useSidebarDock()
  const [query, setQuery] = useState('')
  const filterRef = useRef<HTMLInputElement>(null)
  const rail = variant === 'desktop' && (dock ? dock.rail : collapsed)
  const layoutId = useId()

  useHotkey('[', () => (dock ? dock.togglePin() : onCollapsedChange(!collapsed)), { enabled: variant === 'desktop' })
  useHotkey(
    '/',
    () => {
      if (rail) {
        if (dock) dock.expand()
        else onCollapsedChange(false)
      }
      // Wait for the expanded layout (and the filter input) to mount.
      window.setTimeout(() => filterRef.current?.focus(), 30)
    },
    { enabled: variant === 'desktop' },
  )

  const activeId = useMemo(() => resolveActiveNavId(groups, pathname), [groups, pathname])
  const all = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const pinnedItems = pinned.map((id) => all.find((i) => i.id === id)).filter((i): i is SidebarNavItem => Boolean(i))
  const q = norm(query.trim())
  const filtered = q
    ? groups.map((g) => ({ ...g, items: g.items.filter((i) => norm(`${i.label} ${i.keywords ?? ''} ${g.label}`).includes(q)) })).filter((g) => g.items.length > 0)
    : groups
  const navRef = useRef<HTMLElement>(null)
  const overflow = useScrollOverflow(navRef, [rail, filtered.length, pinned.length, collapsedGroups.length])
  const groupOf = useMemo(() => new Map(groups.flatMap((g) => g.items.map((it) => [it.id, g.label] as const))), [groups])

  let order = 0
  const renderItem = (it: SidebarNavItem, scope: string) => {
    const i = order++
    const active = it.id === activeId && scope !== 'pinned'
    const isPinned = pinned.includes(it.id)
    const hasBadge = it.badge !== undefined && it.badge !== 0
    const badgeText = `${it.badge} ${it.badgeLabel ?? 'pendentes'}`
    const link = (
      <MzLink
        href={it.href}
        aria-current={active ? 'page' : undefined}
        data-slot="nav-item"
        data-tour={scope === 'pinned' ? undefined : it['data-tour']}
        onClick={() => {
          setQuery('')
          onNavigate?.()
        }}
        className={cn(
          'relative isolate flex h-(--nav-item-h) items-center gap-2.5 rounded-xl text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px] [&_svg]:shrink-0',
          rail ? 'w-(--nav-item-h) justify-center' : 'px-2.5',
          active ? 'text-primary-foreground' : 'text-foreground/75 hover:bg-foreground/[0.06] hover:text-foreground',
        )}
      >
        {active && (
          <motion.span
            layoutId={`${layoutId}-pill`}
            className="absolute inset-0 -z-10 rounded-xl border-[1.5px] border-border-strong bg-primary shadow-(--hard-shadow-sm)"
            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
          />
        )}
        {it.icon}
        {!rail && (
          <span data-dock-reveal style={{ '--i': Math.min(i, 14) } as CSSProperties} className="min-w-0 flex-1 truncate">
            {it.label}
          </span>
        )}
        {hasBadge && (
          <span
            className={cn(
              'tabular flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold',
              rail && 'absolute -right-1.5 -top-1.5 h-4 min-w-4 text-[9px] ring-2 ring-sidebar',
              it.badgeTone === 'danger' ? 'bg-destructive text-background' : active ? 'bg-primary-foreground text-primary' : it.badgeTone === 'brand' ? 'bg-primary text-primary-foreground' : 'bg-foreground/10 text-foreground',
              rail && !active && it.badgeTone !== 'danger' && it.badgeTone !== 'brand' && 'bg-foreground text-background',
            )}
          >
            <span aria-hidden="true">{it.badge}</span>
            <span className="sr-only">, {badgeText}</span>
          </span>
        )}
      </MzLink>
    )
    return (
      <li key={`${scope}-${it.id}`} className="group/item relative">
        {rail ? (
          <Tooltip
            side="right"
            content={
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">{it.label}</span>
                <span className="text-xs opacity-80">
                  {scope === 'pinned' ? 'Fixado' : groupOf.get(it.id)}
                  {hasBadge && ` · ${badgeText}`}
                </span>
              </span>
            }
          >
            {link}
          </Tooltip>
        ) : (
          link
        )}
        {!rail && (
          <button
            type="button"
            onClick={() => onTogglePin(it.id)}
            aria-label={isPinned ? `Desafixar ${it.label}` : `Fixar ${it.label}`}
            aria-pressed={isPinned}
            className={cn(
              'absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 group-hover/item:opacity-100',
              it.badge !== undefined && it.badge !== 0 && 'group-hover/item:bg-sidebar',
              active && 'text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground',
            )}
          >
            {isPinned ? <PinOff className="size-3.5" aria-hidden="true" /> : <Pin className="size-3.5" aria-hidden="true" />}
          </button>
        )}
      </li>
    )
  }

  const controls =
    dock &&
    (dock.allowPin ? (
      <PinHoldButton subject="menu" pinned={dock.pinned} onToggle={dock.togglePin} onClose={dock.close} tooltipSide="right" />
    ) : rail ? (
      <button
        type="button"
        onClick={dock.expand}
        aria-label="Abrir menu completo"
        title="Abrir menu completo"
        className="flex size-9 items-center justify-center rounded-xl text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PanelLeftOpen className="size-4" aria-hidden="true" />
      </button>
    ) : null)

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground', className)}>
      {variant === 'desktop' && !rail && (
        <div className="flex shrink-0 items-center justify-between gap-2 pl-5 pr-2 pt-2">
          <span data-dock-reveal className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {dock?.presentation === 'overlay' ? 'Menu sobreposto' : dock?.presentation === 'compact' ? 'Menu compacto' : dock?.pinned ? 'Menu fixo' : 'Menu automático'}
          </span>
          {controls}
        </div>
      )}
      <div className={cn('flex shrink-0 items-center gap-2 px-3 pb-2', variant === 'desktop' && !rail ? 'pt-1' : 'pt-3', rail && 'flex-col px-2')}>
        <div className={cn('min-w-0', !rail && 'flex-1')}>{header}</div>
        {variant === 'desktop' && rail && controls}
      </div>

      {!rail && (
        <div data-dock-reveal className="relative mx-3 mb-2 shrink-0" data-tour={variant === 'desktop' ? 'nav-filter' : undefined}>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            ref={filterRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setQuery('')
                e.currentTarget.blur()
              }
              if (e.key === 'Enter' && filtered[0]?.items[0] && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                ;(e.currentTarget.closest('[data-sidebar]')?.querySelector('[data-nav-list] a') as HTMLAnchorElement | null)?.click()
              }
            }}
            placeholder="Ir para…"
            aria-label="Filtrar menu"
            className="h-8 w-full rounded-lg border border-transparent bg-foreground/[0.05] pl-8 pr-8 text-sm outline-none placeholder:text-muted-foreground focus:border-input focus:bg-card"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} className="absolute right-1.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground" aria-label="Limpar filtro">
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : (
            variant === 'desktop' && <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border px-1 text-[10px] text-muted-foreground">/</kbd>
          )}
        </div>
      )}

      {/* Rail: no visible bar (it would eat a third of the width); wheel, touch and Tab still scroll, and edge fades show there is more. */}
      <nav
        ref={navRef}
        data-sidebar
        data-overflow={overflow}
        aria-label="Navegação principal"
        className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 pt-1', rail ? 'no-scrollbar scroll-fade-y px-2' : 'scrollbar-thin scroll-fade-y px-3')}
      >
        <div data-nav-list className="flex flex-col gap-4">
          {!q && pinnedItems.length > 0 && (
            <section aria-label="Fixados">
              {!rail && <p className="mb-1 flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Fixados</p>}
              <ul className="flex flex-col gap-0.5">{pinnedItems.map((it) => renderItem(it, 'pinned'))}</ul>
              {rail && <div className="mx-auto mt-3 h-px w-6 bg-border" aria-hidden="true" />}
            </section>
          )}
          {filtered.map((g) => {
            const isCollapsed = !q && !rail && collapsedGroups.includes(g.id)
            const containsActive = g.items.some((i) => i.id === activeId)
            return (
              <section key={g.id} aria-label={g.label} data-tour={g['data-tour']}>
                {!rail && (
                  <button
                    type="button"
                    onClick={() => onToggleGroup(g.id)}
                    aria-expanded={!isCollapsed}
                    className="group/gh mb-1 flex w-full items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
                  >
                    <span data-dock-reveal className="flex-1 text-left">
                      {g.label}
                    </span>
                    {isCollapsed && containsActive && <span className="size-1.5 rounded-full bg-primary ring-1 ring-border-strong" aria-hidden="true" />}
                    <ChevronDown className={cn('size-3.5 transition-transform', isCollapsed && '-rotate-90')} aria-hidden="true" />
                  </button>
                )}
                {!isCollapsed && <ul className={cn('flex flex-col gap-0.5', rail && 'items-center')}>{g.items.map((it) => renderItem(it, g.id))}</ul>}
                {rail && <div className="mx-auto mt-3 h-px w-6 bg-border" aria-hidden="true" />}
              </section>
            )
          })}
          {q && filtered.length === 0 && <p className="px-2.5 py-6 text-center text-sm text-muted-foreground">Nada com “{query}”. Tente ⌘K para buscar registros.</p>}
        </div>
      </nav>

      {footer && <div className={cn('shrink-0 border-t border-sidebar-border p-3', rail && 'px-2')}>{footer}</div>}
    </div>
  )
}


