'use client'

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@matriz/react-utils'

/** Dispatch on window to bring the main menu back from anywhere (topbar, ⌘K, shortcuts). */
export const SIDEBAR_SHOW_EVENT = 'mz:sidebar-show'
export const showSidebar = () => window.dispatchEvent(new Event(SIDEBAR_SHOW_EVENT))

export type DockState = 'expanded' | 'rail' | 'hidden'

export const DOCK_WIDTH: Record<DockState, number> = { expanded: 256, rail: 60, hidden: 0 }

/**
 * How the menu occupies the screen. `expanded` is the original behavior (pushes the content).
 * `compact` and `overlay` keep only the icon rail in the layout and open over the content:
 * compact on keyboard focus / explicit request, overlay also on hover.
 */
export type DockPresentation = 'expanded' | 'compact' | 'overlay'

interface DockContext {
  state: DockState
  rail: boolean
  pinned: boolean
  presentation: DockPresentation
  /** False on screens where the mode is decided by the layout (tablets): no pin control. */
  allowPin: boolean
  togglePin: () => void
  /** Put the menu fully away (it comes back when the mouse touches the edge). */
  close: () => void
  expand: () => void
}

const DockCtx = createContext<DockContext | null>(null)

/** Present only inside a desktop SidebarDock; the mobile sheet gets null. */
export const useSidebarDock = () => useContext(DockCtx)

/** Wait a beat before opening from the rail, so crossing it on the way somewhere does not open it. */
const OPEN_INTENT = 90
const CLOSE_DELAY = 260

/**
 * SidebarDock — the main menu always lives in the layout and pushes the content (never an overlay).
 *  · Fixo: always expanded.
 *  · Automático: expands on hover, shrinks to the icon rail on leave, and after `idleMs` without
 *    being used it hides completely. A hidden menu returns when the mouse touches the edge; a
 *    click outside puts it back where it was resting.
 */
export function SidebarDock({
  pinned,
  onPinnedChange,
  allowHide = true,
  idleMs = 30_000,
  presentation = 'expanded',
  allowPin = true,
  label,
  children,
}: {
  pinned: boolean
  allowPin?: boolean
  /** Optional; the default keeps the original push layout. */
  presentation?: DockPresentation
  onPinnedChange: (pinned: boolean) => void
  /** False when another smart panel already owns this edge (the hidden state would be unreachable). */
  allowHide?: boolean
  idleMs?: number
  label: string
  children: ReactNode
}) {
  const [state, setState] = useState<DockState>(pinned ? 'expanded' : 'rail')
  // Revealed from fully hidden: a click outside sends it back to hidden, even after it shrank to the rail.
  const [peeking, setPeeking] = useState(false)
  const rest = useRef<'rail' | 'hidden'>('rail')
  const hovering = useRef(false)
  const focused = useRef(false)
  const openTimer = useRef<number | undefined>(undefined)
  const closeTimer = useRef<number | undefined>(undefined)
  const idleTimer = useRef<number | undefined>(undefined)
  const ref = useRef<HTMLElement>(null)

  // Fixo only holds the menu open in the push layout; in compact/overlay it means "never hides fully".
  const holdsOpen = pinned && presentation === 'expanded'
  const floating = presentation !== 'expanded'
  const effective: DockState = holdsOpen ? 'expanded' : state

  // The timer re-arms itself through a ref: a useCallback cannot reference itself before it is declared.
  const rearm = useRef<() => void>(() => {})
  const armIdle = useCallback(() => {
    window.clearTimeout(idleTimer.current)
    if (pinned || !allowHide) return
    idleTimer.current = window.setTimeout(() => {
      if (hovering.current || focused.current) return rearm.current()
      rest.current = 'hidden'
      setPeeking(false)
      setState('hidden')
    }, idleMs)
  }, [pinned, allowHide, idleMs])
  useEffect(() => {
    rearm.current = armIdle
  }, [armIdle])

  const settle = useCallback(() => {
    window.clearTimeout(openTimer.current)
    setPeeking(false)
    setState(rest.current)
    if (ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [])

  useEffect(() => {
    if (!allowHide && rest.current === 'hidden') rest.current = 'rail'
    if (!holdsOpen) setState(rest.current)
    armIdle()
    return () => window.clearTimeout(idleTimer.current)
  }, [holdsOpen, allowHide, armIdle])

  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current)
      window.clearTimeout(closeTimer.current)
    },
    [],
  )

  // Click outside / Escape return an open automatic menu to its resting state.
  useEffect(() => {
    if (holdsOpen || effective === 'hidden' || (effective === 'rail' && !peeking)) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) settle()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && settle()
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [holdsOpen, effective, peeking, settle])

  const expand = useCallback(() => {
    window.clearTimeout(closeTimer.current)
    window.clearTimeout(openTimer.current)
    setState('expanded')
    armIdle()
  }, [armIdle])

  const ctx = useMemo<DockContext>(
    () => ({
      state: effective,
      rail: effective !== 'expanded',
      pinned,
      presentation,
      allowPin,
      expand,
      togglePin: () => {
        rest.current = 'rail'
        setPeeking(false)
        if (holdsOpen) setState('rail')
        onPinnedChange(!pinned)
      },
      close: () => {
        hovering.current = false
        rest.current = allowHide ? 'hidden' : 'rail'
        if (pinned) onPinnedChange(false)
        settle()
      },
    }),
    [effective, pinned, presentation, allowPin, holdsOpen, expand, onPinnedChange, allowHide, settle],
  )

  // Touch / pen: opening came from a tap, so following a link inside should put the menu away.
  const lastPointer = useRef<string>('mouse')

  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hovering.current = true
    window.clearTimeout(closeTimer.current)
    if (holdsOpen || state === 'expanded') return
    if (state === 'hidden') setPeeking(true)
    // Compact never opens on hover: a hidden menu comes back as the icon rail.
    if (presentation === 'compact') {
      if (state === 'hidden') setState('rail')
      return
    }
    // From fully hidden the edge touch is deliberate: open at once.
    window.clearTimeout(openTimer.current)
    openTimer.current = window.setTimeout(expand, state === 'hidden' ? 0 : OPEN_INTENT)
  }
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hovering.current = false
    window.clearTimeout(openTimer.current)
    armIdle()
    if (holdsOpen || focused.current || state === 'hidden') return
    // Leaving shrinks to the rail. A normal visit rests there; a peek from hidden stays armed so
    // the next click outside puts it fully away again.
    if (!peeking) rest.current = 'rail'
    closeTimer.current = window.setTimeout(() => setState('rail'), CLOSE_DELAY)
  }

  /** Bring a fully hidden menu back for good: it rests on the icon rail again (not a temporary peek). */
  const restore = useCallback(() => {
    rest.current = 'rail'
    setPeeking(false)
    expand()
  }, [expand])

  useEffect(() => {
    window.addEventListener(SIDEBAR_SHOW_EVENT, restore)
    return () => window.removeEventListener(SIDEBAR_SHOW_EVENT, restore)
  }, [restore])

  const hidden = effective === 'hidden'
  const inner = effective === 'expanded' ? DOCK_WIDTH.expanded : DOCK_WIDTH.rail
  // Floating presentations reserve only the rail in the layout; the open panel paints over the content.
  const reserved = floating && !hidden ? DOCK_WIDTH.rail : DOCK_WIDTH[effective]

  return (
    <DockCtx.Provider value={ctx}>
      <aside
        ref={ref}
        aria-label={label}
        data-shell="sidebar"
        data-dock={effective}
        data-mode={pinned ? 'pinned' : 'auto'}
        data-presentation={presentation}
        data-collapsed={effective !== 'expanded' ? 'true' : 'false'}
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
        onPointerDown={(e) => {
          lastPointer.current = e.pointerType
        }}
        onClick={(e) => {
          if (holdsOpen || lastPointer.current === 'mouse') return
          if ((e.target as HTMLElement).closest('a[href]')) settle()
        }}
        onFocus={(e) => {
          focused.current = true
          // Only keyboard focus opens it: a tap on a rail icon should just navigate.
          if (!holdsOpen && state !== 'expanded' && (e.target as HTMLElement).matches(':focus-visible')) expand()
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return
          focused.current = false
          if (!holdsOpen && !hovering.current) settle()
        }}
        style={{ width: reserved }}
        className={cn(
          'group/dock sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-(--motion-drawer) ease-(--ease-drawer) will-change-[width] print:hidden motion-reduce:transition-none md:block',
          // Open over the content it must also clear the sticky top bar (z-40).
          floating && effective === 'expanded' ? 'z-[45]' : 'z-30',
        )}
      >
        <div
          inert={hidden}
          style={floating ? { width: DOCK_WIDTH[effective] } : undefined}
          className={cn(
            'h-full overflow-hidden border-r bg-sidebar transition-[opacity,border-color,box-shadow] duration-(--motion-slow)',
            floating && 'absolute inset-y-0 left-0 transition-[width,opacity,border-color,box-shadow] duration-(--motion-drawer) ease-(--ease-drawer) motion-reduce:transition-none',
            hidden ? 'border-transparent opacity-0' : 'border-sidebar-border opacity-100',
            !holdsOpen && effective === 'expanded' && (floating ? 'shadow-elev-3' : 'shadow-elev-2'),
          )}
        >
          <div style={{ width: inner }} className="h-full">
            {children}
          </div>
        </div>

        {hidden && (
          <>
            <div aria-hidden="true" className="absolute inset-y-0 left-0 z-40 w-3" />
            {/* Visible, clickable handle: the menu can always come back, even without hovering the exact edge. */}
            <button
              type="button"
              onClick={restore}
              aria-label={`Mostrar ${label.toLowerCase()}`}
              title={`Mostrar ${label.toLowerCase()}`}
              className="group/handle absolute left-0 top-1/2 z-50 flex h-16 w-3 -translate-y-1/2 items-center justify-center rounded-r-lg border border-l-0 border-border bg-card shadow-elev-1 outline-none transition-[width,background-color] duration-(--motion-base) hover:w-6 hover:bg-primary focus-visible:w-6 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="size-3.5 opacity-0 transition-opacity group-hover/handle:opacity-100 group-focus-visible/handle:opacity-100" aria-hidden="true" />
            </button>
          </>
        )}
      </aside>
    </DockCtx.Provider>
  )
}
