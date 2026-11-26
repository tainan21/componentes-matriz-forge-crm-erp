'use client'

import { Check } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useCallback, useId, useRef, useState, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { cn, MzLink, useClickOutside } from '@matriz/react-utils'

export type MenuItem =
  | {
      type?: 'item'
      label: ReactNode
      icon?: ReactNode
      onSelect?: () => void
      href?: string
      shortcut?: string
      tone?: 'default' | 'danger'
      disabled?: boolean
      /** Why it is disabled — shown instead of hiding the action. */
      disabledReason?: string
      checked?: boolean
    }
  | { type: 'separator' }
  | { type: 'label'; label: ReactNode }

export interface MenuProps {
  trigger: (props: { open: boolean; toggle: () => void; id: string; 'aria-expanded': boolean; 'aria-haspopup': 'menu'; 'aria-controls': string }) => ReactNode
  items: MenuItem[]
  align?: 'start' | 'end'
  side?: 'bottom' | 'top'
  label: string
  className?: string
  width?: string
}

/** Dropdown menu with roving focus (↑/↓/Home/End), Escape and click-outside. */
export function Menu({ trigger, items, align = 'end', side = 'bottom', label, className, width = 'w-56' }: MenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const id = useId()
  useClickOutside(ref, () => setOpen(false), open)
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]),[role="menuitemcheckbox"]')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  const focusItem = (dir: 1 | -1 | 'first' | 'last') => {
    const nodes = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]),[role="menuitemcheckbox"]') ?? [])
    if (!nodes.length) return
    const idx = nodes.indexOf(document.activeElement as HTMLElement)
    const next = dir === 'first' ? 0 : dir === 'last' ? nodes.length - 1 : (idx + dir + nodes.length) % nodes.length
    nodes[next]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false)
      ;(ref.current?.querySelector('[aria-haspopup]') as HTMLElement | null)?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      focusItem(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      focusItem(-1)
    } else if (e.key === 'Home') focusItem('first')
    else if (e.key === 'End') focusItem('last')
  }

  return (
    <div ref={ref} className={cn('relative inline-flex', className)} onKeyDown={onKeyDown}>
      {trigger({
        open,
        toggle: () => setOpen((o) => !o),
        id: `${id}-trigger`,
        'aria-expanded': open,
        'aria-haspopup': 'menu',
        'aria-controls': `${id}-menu`,
      })}
      {open && (
        <div
          ref={listRef}
          id={`${id}-menu`}
          role="menu"
          aria-label={label}
          className={cn(
            'animate-fade-up absolute z-50 flex flex-col gap-0.5 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-elev-3',
            width,
            align === 'end' ? 'right-0' : 'left-0',
            side === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
          )}
        >
          {items.map((item, i) => {
            if (item.type === 'separator') return <div key={i} role="separator" className="my-1 h-px bg-border" />
            if (item.type === 'label')
              return (
                <div key={i} className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {item.label}
                </div>
              )
            const cls = cn(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition-colors focus:bg-accent hover:bg-accent [&_svg]:size-4 [&_svg]:shrink-0',
              item.tone === 'danger' ? 'text-destructive' : 'text-foreground',
              item.disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent',
            )
            const content = (
              <>
                {item.icon ?? (item.checked !== undefined ? <Check className={cn(!item.checked && 'invisible')} aria-hidden="true" /> : null)}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{item.label}</span>
                  {item.disabled && item.disabledReason && <span className="text-xs text-muted-foreground">{item.disabledReason}</span>}
                </span>
                {item.shortcut && <span className="text-xs text-muted-foreground">{item.shortcut}</span>}
              </>
            )
            const role = item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'
            if (item.href && !item.disabled)
              return (
                <MzLink key={i} href={item.href} role={role} tabIndex={-1} className={cls} onClick={() => setOpen(false)}>
                  {content}
                </MzLink>
              )
            return (
              <button
                key={i}
                type="button"
                role={role}
                aria-checked={item.checked}
                aria-disabled={item.disabled || undefined}
                tabIndex={-1}
                className={cls}
                onClick={() => {
                  if (item.disabled) return
                  item.onSelect?.()
                  setOpen(false)
                }}
              >
                {content}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Non-menu floating panel (filters, notifications preview, pickers). */
export function Popover({
  trigger,
  children,
  align = 'end',
  label,
  className,
  panelClassName,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger: (props: { open: boolean; toggle: () => void; 'aria-expanded': boolean; 'aria-controls': string }) => ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  align?: 'start' | 'end'
  label: string
  className?: string
  panelClassName?: string
  open?: boolean
  onOpenChange?: (o: boolean) => void
}) {
  const [uncontrolled, setUncontrolled] = useState(false)
  const open = controlledOpen ?? uncontrolled
  const setOpen = useCallback((o: boolean) => (onOpenChange ? onOpenChange(o) : setUncontrolled(o)), [onOpenChange])
  const ref = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const [position, setPosition] = useState({ top: 0, left: 0 })
  useLayoutEffect(() => {
    if (!open) return
    const updatePosition = () => {
      const triggerEl = ref.current
      const panelEl = panelRef.current
      if (!triggerEl || !panelEl) return
      const anchor = triggerEl.getBoundingClientRect()
      const panel = panelEl.getBoundingClientRect()
      const margin = 8
      const left = Math.min(
        Math.max(margin, align === 'end' ? anchor.right - panel.width : anchor.left),
        Math.max(margin, window.innerWidth - panel.width - margin),
      )
      const below = anchor.bottom + margin
      const top = below + panel.height <= window.innerHeight - margin
        ? below
        : Math.max(margin, anchor.top - panel.height - margin)
      const dialog = triggerEl.closest('dialog[open]')
      const dialogRect = dialog?.getBoundingClientRect()
      setPosition({ top: top - (dialogRect?.top ?? 0), left: left - (dialogRect?.left ?? 0) })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, align, panelClassName])

  useEffect(() => {
    if (!open) return
    const onOutside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!ref.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onOutside)
    return () => document.removeEventListener('pointerdown', onOutside)
  }, [open, setOpen])

  // The host element lives in state (not only in a ref) so the portal target can be derived during render.
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const hostRef = useCallback((el: HTMLDivElement | null) => {
    ref.current = el
    setHost(el)
  }, [])
  const portalTarget = host ? (host.closest('dialog[open]') ?? host.ownerDocument.body) : null

  return (
    <div
      ref={hostRef}
      className={cn('relative inline-flex', className)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(false)
        }
      }}
    >
      {trigger({ open, toggle: () => setOpen(!open), 'aria-expanded': open, 'aria-controls': id })}
      {open && portalTarget && createPortal(
        <div
          ref={panelRef}
          id={id}
          role="dialog"
          aria-label={label}
          style={{ position: 'fixed', top: position.top, left: position.left, maxHeight: 'calc(100dvh - 1rem)' }}
          className={cn('animate-fade-up z-[100] overflow-y-auto rounded-2xl border border-border bg-popover text-popover-foreground shadow-elev-3', panelClassName)}
        >
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>,
        portalTarget,
      )}
    </div>
  )
}
