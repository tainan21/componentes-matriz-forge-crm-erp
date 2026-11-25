'use client'

import { createContext, type CSSProperties, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'

export type EdgeSide = 'left' | 'right'
export type EdgeMode = 'pinned' | 'smart'
/** Where an edge panel can live: the side columns or a floating dock on the bottom edge. */
export type DockSide = EdgeSide | 'bottom'

interface SmartEdgeContext {
  /** True when the panel auto-hides (not pinned). */
  smart: boolean
  open: boolean
  side: DockSide
  show: () => void
  hide: () => void
}

const EdgeCtx = createContext<SmartEdgeContext>({ smart: false, open: true, side: 'left', show: () => {}, hide: () => {} })

/** Lets anything inside a SmartEdge / SmartDock (e.g. a "close" button) hide the panel it lives in. */
export const useSmartEdge = () => useContext(EdgeCtx)

/** Grace period before a smart panel slides away, so diagonal mouse paths do not close it. */
const HIDE_DELAY = 320

/** Shared open/close state for any smart panel: hover intent, Escape, and focus-safe hiding. */
function useEdgeReveal(smart: boolean, side: DockSide) {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const panelRef = useRef<HTMLElement>(null)

  const show = useCallback(() => {
    window.clearTimeout(timer.current)
    setOpen(true)
  }, [])
  const hide = useCallback(() => {
    window.clearTimeout(timer.current)
    setOpen(false)
    if (panelRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [])
  const scheduleHide = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), HIDE_DELAY)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (!smart || !open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [smart, open, hide])

  const ctx = useMemo(() => ({ smart, side, open: smart ? open : true, show, hide }), [smart, side, open, show, hide])
  const panelEvents = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && show(),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && scheduleHide(),
    onFocus: show,
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) scheduleHide()
    },
  }
  return { open, show, ctx, panelRef, panelEvents }
}

/**
 * SmartEdge — a side panel that is either pinned (in the layout flow, pushes content) or smart:
 * hidden off-canvas and revealed as an overlay when the mouse touches the screen edge. Pinned
 * always wins over smart. Keyboard users get a skip-style "Mostrar …" button and Escape to close;
 * a hidden panel is `inert`, so its links never sit invisibly in the tab order. Desktop only —
 * on small screens the host uses a sheet instead.
 */
export function SmartEdge({
  side,
  mode,
  width,
  offset = 0,
  label,
  shell,
  collapsed,
  children,
  className,
}: {
  side: EdgeSide
  mode: EdgeMode
  /** Panel width in px (animated when it changes, e.g. rail ⇄ expanded). */
  width: number
  /** Distance from the screen edge in px (another pinned panel already there). */
  offset?: number
  label: string
  /** `data-shell` hook for theme CSS (e.g. "sidebar"). */
  shell?: string
  collapsed?: boolean
  children: ReactNode
  className?: string
}) {
  const smart = mode === 'smart'
  const { open, show, ctx, panelRef, panelEvents } = useEdgeReveal(smart, side)
  const border = side === 'left' ? 'border-r' : 'border-l'

  if (!smart)
    return (
      <EdgeCtx.Provider value={ctx}>
        <aside
          aria-label={label}
          data-shell={shell}
          data-side={side}
          data-mode="pinned"
          data-collapsed={collapsed ? 'true' : 'false'}
          style={{ width }}
          className={cn('sticky top-0 z-40 hidden h-dvh shrink-0 border-sidebar-border transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] print:hidden md:block', border, className)}
        >
          {children}
        </aside>
      </EdgeCtx.Provider>
    )

  const edge: CSSProperties = { [side]: offset }
  const away = side === 'left' ? `translateX(calc(-100% - ${offset + 12}px))` : `translateX(calc(100% + ${offset + 12}px))`

  return (
    <EdgeCtx.Provider value={ctx}>
      <div className="hidden print:hidden md:contents">
        <div aria-hidden="true" onPointerEnter={(e) => e.pointerType === 'mouse' && show()} style={edge} className="fixed inset-y-0 z-40 w-2" />
        <button
          type="button"
          onClick={show}
          style={edge}
          className="sr-only z-[60] rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-16"
        >
          Mostrar {label.toLowerCase()}
        </button>
        <aside
          ref={panelRef}
          aria-label={label}
          data-shell={shell}
          data-side={side}
          data-mode="smart"
          data-open={open ? 'true' : 'false'}
          data-collapsed={collapsed ? 'true' : 'false'}
          inert={!open}
          {...panelEvents}
          style={{ ...edge, width, transform: open ? 'translateX(0)' : away }}
          className={cn(
            'fixed inset-y-0 z-50 h-dvh border-sidebar-border transition-[transform,width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
            border,
            open ? 'shadow-elev-3' : 'shadow-none',
            className,
          )}
        >
          {children}
        </aside>
      </div>
    </EdgeCtx.Provider>
  )
}

/**
 * SmartDock — the same contract on the bottom edge: a floating, centered dock. Pinned stays in
 * view (the host reserves room under the content); smart slides below the screen and returns when
 * the mouse touches the bottom edge. `inset` lifts it above another bottom bar.
 */
export function SmartDock({
  mode,
  label,
  inset = 0,
  shell,
  children,
  className,
}: {
  mode: EdgeMode
  label: string
  inset?: number
  shell?: string
  children: ReactNode
  className?: string
}) {
  const smart = mode === 'smart'
  const { open, show, ctx, panelRef, panelEvents } = useEdgeReveal(smart, 'bottom')
  const visible = !smart || open
  const bottom = 12 + inset

  return (
    <EdgeCtx.Provider value={ctx}>
      <div className="hidden print:hidden md:contents">
        {smart && (
          <>
            <div aria-hidden="true" onPointerEnter={(e) => e.pointerType === 'mouse' && show()} style={{ bottom: inset }} className="fixed inset-x-0 z-40 h-2" />
            <span aria-hidden="true" style={{ bottom: inset + 4 }} className={cn('pointer-events-none fixed left-1/2 z-40 h-1 w-14 -translate-x-1/2 rounded-full bg-foreground/20 transition-opacity duration-300', open ? 'opacity-0' : 'opacity-100')} />
            <button
              type="button"
              onClick={show}
              className="sr-only z-[60] rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:bottom-4 focus:left-1/2 focus:-translate-x-1/2"
            >
              Mostrar {label.toLowerCase()}
            </button>
          </>
        )}
        <div style={{ bottom }} className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4">
          <aside
            ref={panelRef}
            aria-label={label}
            data-shell={shell}
            data-side="bottom"
            data-mode={smart ? 'smart' : 'pinned'}
            data-open={visible ? 'true' : 'false'}
            inert={!visible}
            {...(smart ? panelEvents : {})}
            style={{ transform: visible ? 'translateY(0)' : `translateY(calc(100% + ${bottom + 12}px))` }}
            className={cn(
              'pointer-events-auto max-w-full rounded-2xl border border-sidebar-border bg-sidebar shadow-elev-3 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
              visible ? 'opacity-100' : 'opacity-0',
              className,
            )}
          >
            {children}
          </aside>
        </div>
      </div>
    </EdgeCtx.Provider>
  )
}
