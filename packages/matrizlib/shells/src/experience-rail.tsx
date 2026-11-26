'use client'

import { MoreHorizontal } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { cn, MzLink } from '@matriz/react-utils'

export const EXPERIENCE_RAIL_WIDTH = 76

export interface ExperienceRailItem {
  id: string
  label: string
  href: string
  icon: ReactNode
  active?: boolean
  /** Count shown on the icon. 0/undefined hides it. */
  badge?: number
  /** What the count means, read aloud ("não lidas", "atrasadas"). */
  badgeLabel?: string
}

export interface ExperienceRailProps {
  /** Accessible name of the navigation landmark. */
  label: string
  items: ExperienceRailItem[]
  /** Secondary destinations, opened from the "Mais" button. Empty hides the button. */
  more?: ExperienceRailItem[]
  moreLabel?: string
  header?: ReactNode
  footer?: ReactNode
  className?: string
}

/**
 * ExperienceRail — compact conversation-first navigation (the CRM "WhatsApp" experience):
 * icon + short label per destination, a "Mais" flyout for the rest. Same destinations as the full
 * menu, only presented differently. Keyboard: Tab through items, ArrowUp/ArrowDown move between
 * them, Escape closes "Mais" and returns focus to its button.
 */
export function ExperienceRail({ label, items, more = [], moreLabel = 'Mais', header, footer, className }: ExperienceRailProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const moreRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const moreActive = more.some((i) => i.active)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
      moreRef.current?.focus()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const focusables = [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-rail-item]') ?? [])]
    const index = focusables.indexOf(document.activeElement as HTMLElement)
    if (index < 0) return
    e.preventDefault()
    const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + focusables.length) % focusables.length
    focusables[next]?.focus()
  }

  return (
    <nav
      ref={rootRef}
      aria-label={label}
      data-shell="experience-rail"
      onKeyDown={onKeyDown}
      style={{ width: EXPERIENCE_RAIL_WIDTH }}
      className={cn('relative flex h-full flex-col items-center gap-2 border-r border-sidebar-border bg-sidebar py-3 text-sidebar-foreground', className)}
    >
      {header && <div className="flex shrink-0 flex-col items-center">{header}</div>}
      <ul className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-1.5 scrollbar-thin">
        {items.map((item) => (
          <li key={item.id} className="w-full">
            <RailLink item={item} onNavigate={() => setOpen(false)} />
          </li>
        ))}
        {more.length > 0 && (
          <li className="w-full">
            <button
              ref={moreRef}
              type="button"
              data-rail-item=""
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((o) => !o)}
              className={cn(railItemClass, (open || moreActive) && 'text-foreground')}
            >
              <span className={cn(railIconClass, (open || moreActive) && 'bg-sidebar-active')}>
                <MoreHorizontal aria-hidden="true" />
              </span>
              <span className="w-full truncate text-center">{moreLabel}</span>
            </button>
          </li>
        )}
      </ul>
      {footer && <div className="flex shrink-0 flex-col items-center gap-2">{footer}</div>}
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={moreLabel}
          className="absolute bottom-3 left-full z-50 ml-2 flex w-60 flex-col gap-0.5 rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-elev-3"
        >
          {more.map((item) => (
            <MzLink
              key={item.id}
              href={item.href}
              data-rail-item=""
              aria-current={item.active ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                'flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0',
                item.active && 'bg-accent font-semibold',
              )}
            >
              {item.icon}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.badge ? <span className="tabular-nums text-xs font-semibold text-muted-foreground">{item.badge}</span> : null}
            </MzLink>
          ))}
        </div>
      )}
    </nav>
  )
}

const railItemClass =
  'group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium leading-tight text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
const railIconClass =
  'relative grid h-8 w-12 place-items-center rounded-full transition-colors group-hover:bg-accent [&_svg]:size-5'

function RailLink({ item, onNavigate }: { item: ExperienceRailItem; onNavigate: () => void }) {
  const count = item.badge ?? 0
  return (
    <MzLink
      href={item.href}
      data-rail-item=""
      aria-current={item.active ? 'page' : undefined}
      aria-label={count ? `${item.label}, ${count} ${item.badgeLabel ?? 'pendentes'}` : undefined}
      onClick={onNavigate}
      className={cn(railItemClass, item.active && 'text-foreground')}
    >
      <span className={cn(railIconClass, item.active && 'bg-primary/15 text-foreground')}>
        {item.icon}
        {count > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-primary-foreground">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </span>
      <span className="w-full truncate text-center">{item.label}</span>
    </MzLink>
  )
}
