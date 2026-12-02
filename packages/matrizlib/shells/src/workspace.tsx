'use client'

import { X } from 'lucide-react'
import { createContext, type CSSProperties, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { cn, MzLink, useSmartReveal } from '@matriz/react-utils'
import { APP_RAIL_WIDTH } from './app-rail'
import { type DockPresentation, SidebarDock } from './sidebar-dock'
import { type DockSide, type EdgeMode, SmartDock, SmartEdge } from './smart-edge'

export type TopBarSide = 'top' | 'bottom'

const TopBarCtx = createContext<{ hide: () => void; side: TopBarSide }>({ hide: () => {}, side: 'top' })

/** Lets controls inside a SmartTopBar (e.g. hold-to-close) put the bar away. */
export const useSmartTopBar = () => useContext(TopBarCtx)

/**
 * SmartTopBar — pinned, or smart: hides while you scroll down and after `idleMs` without the
 * mouse near it, and comes back when the mouse approaches its edge (top or bottom). `holdOpen`
 * keeps it visible while something inside it is open (popovers, focus). Bottom placement is
 * desktop only; phones keep it on top above the bottom nav.
 */
export function SmartTopBar({
  leading,
  center,
  trailing,
  pinned = false,
  holdOpen = false,
  side = 'top',
  idleMs = 30_000,
  className,
  'data-tour': dataTour,
}: {
  leading?: ReactNode
  center?: ReactNode
  trailing?: ReactNode
  pinned?: boolean
  holdOpen?: boolean
  side?: TopBarSide
  idleMs?: number
  className?: string
  'data-tour'?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const bottom = side === 'bottom'
  const { hidden, scrolled, hide } = useSmartReveal({ pinned: pinned || holdOpen, side, idleMs: pinned ? 0 : idleMs })
  // Keep the bar visible while focus is inside it (keyboard users).
  const [focusWithin, setFocusWithin] = useState(false)
  const ctx = useMemo(
    () => ({
      side,
      hide: () => {
        if (ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
        setFocusWithin(false)
        hide()
      },
    }),
    [side, hide],
  )
  const isHidden = hidden && !focusWithin
  return (
    <TopBarCtx.Provider value={ctx}>
    <header
      ref={ref}
      data-tour={dataTour}
      data-shell="topbar"
      data-side={side}
      data-mode={pinned ? 'pinned' : 'smart'}
      data-scrolled={scrolled ? 'true' : 'false'}
      data-hidden={isHidden ? 'true' : 'false'}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusWithin(false)
      }}
      // Collapses its own height in the normal flow (no translate): the page reclaims the space
      // instead of leaving an empty band or a half-hidden bar over the content.
      className={cn(
        // Clip only while collapsed: a visible bar must let its popovers (perfil, notificações) overflow below it.
        'sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 px-3 transition-[height,opacity,box-shadow,background-color,border-color] duration-(--motion-drawer) ease-(--ease-drawer) print:hidden md:px-5',
        'motion-reduce:transition-none data-[hidden=true]:h-0 data-[hidden=true]:overflow-hidden data-[hidden=true]:border-transparent data-[hidden=true]:opacity-0 data-[hidden=true]:shadow-none',
        bottom ? 'border-t md:order-last md:top-auto md:bottom-0' : 'border-b',
        scrolled || bottom ? 'border-border bg-background/85 shadow-elev-2 backdrop-blur-md' : 'border-transparent bg-background',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">{leading}</div>
      {center && <div className="hidden min-w-0 max-w-md flex-1 justify-center md:flex">{center}</div>}
      <div className="flex min-w-0 shrink-0 items-center gap-1">{trailing}</div>
    </header>
    </TopBarCtx.Provider>
  )
}

/**
 * Desktop: optional apps rail (pinned or smart overlay) + main menu dock (always in the layout,
 * fixo or automático) + content column. Mobile: content + bottom nav (the host renders the
 * sidebar inside a NavSheet).
 *
 * The apps rail sits before the menu (left) or on the empty right edge. When the apps rail is
 * smart on the left it owns that edge, so the menu never hides fully (it rests as the icon rail).
 */
export function WorkspaceShell({
  sidebar,
  topbar,
  children,
  bottomNav,
  banner,
  sidebarPinned,
  onSidebarPinnedChange,
  sidebarPresentation,
  sidebarLocked = false,
  appRail,
  appRailSide = 'left',
  appRailMode = 'pinned',
  appRailInset = 0,
  sidebarRail,
  mobileNavReserve,
}: {
  /** Mobile only: px kept free at the bottom of the content for the bottom nav (see MOBILE_NAV_RESERVE). */
  mobileNavReserve?: number
  /**
   * Desktop only: a fixed compact rail (e.g. ExperienceRail) replaces the menu dock. The full
   * `sidebar` still exists for the host's mobile sheet, so every destination stays reachable.
   */
  sidebarRail?: ReactNode
  /** The layout decides the menu mode (tablets): no pin control and never fully hidden. */
  sidebarLocked?: boolean
  sidebar: ReactNode
  topbar: ReactNode
  children: ReactNode
  bottomNav?: ReactNode
  banner?: ReactNode
  sidebarPinned: boolean
  onSidebarPinnedChange: (pinned: boolean) => void
  /** Optional: expanded (default, pushes content), compact or overlay. */
  sidebarPresentation?: DockPresentation
  appRail?: ReactNode
  appRailSide?: DockSide
  appRailMode?: EdgeMode
  /** Bottom dock only: lift it above another bottom bar (e.g. the top bar moved to the bottom). */
  appRailInset?: number
}) {
  const railLeft = Boolean(appRail) && appRailSide === 'left'
  const railRight = Boolean(appRail) && appRailSide === 'right'
  const railBottom = Boolean(appRail) && appRailSide === 'bottom'

  return (
    <div className="flex min-h-dvh">
      {railLeft && (
        <SmartEdge side="left" mode={appRailMode} width={APP_RAIL_WIDTH} label="Menu de apps" shell="apps">
          {appRail}
        </SmartEdge>
      )}
      {sidebarRail ? (
        <div data-shell="sidebar-rail" className="sticky top-0 z-30 hidden h-dvh shrink-0 print:hidden md:block">
          {sidebarRail}
        </div>
      ) : (
        <SidebarDock
          pinned={sidebarPinned}
          onPinnedChange={onSidebarPinnedChange}
          allowHide={!sidebarLocked && !(railLeft && appRailMode === 'smart')}
          allowPin={!sidebarLocked}
          presentation={sidebarPresentation}
          label="Menu principal"
        >
          {sidebar}
        </SidebarDock>
      )}
      <div data-shell="column" className="flex min-w-0 flex-1 flex-col">
        {banner}
        {topbar}
        {/* A fixed bottom dock floats over the page: reserve room so the last row stays reachable. */}
        <main
          id="conteudo"
          tabIndex={-1}
          data-shell="canvas"
          style={mobileNavReserve ? ({ '--mz-mobile-nav': `${mobileNavReserve}px` } as CSSProperties) : undefined}
          className={cn('min-w-0 flex-1 outline-none', mobileNavReserve && 'max-md:pb-[var(--mz-mobile-nav)]', railBottom && appRailMode === 'pinned' && 'md:pb-24')}
        >
          {children}
        </main>
      </div>
      {railRight && (
        <SmartEdge side="right" mode={appRailMode} width={APP_RAIL_WIDTH} label="Menu de apps" shell="apps">
          {appRail}
        </SmartEdge>
      )}
      {railBottom && (
        <SmartDock mode={appRailMode} label="Menu de apps" shell="apps" inset={appRailInset}>
          {appRail}
        </SmartDock>
      )}
      {bottomNav}
    </div>
  )
}

export interface BottomNavItem {
  id: string
  label: string
  href?: string
  onClick?: () => void
  icon: ReactNode
  badge?: number
  active?: boolean
  /** Elevated center action (Nova venda). */
  primary?: boolean
}

/**
 * bar      · full-width bar on the bottom edge (default)
 * floating · rounded island above the edge, with margin
 * pill     · the active item gets a filled pill (stronger "where am I")
 */
export type MobileNavVariant = 'bar' | 'floating' | 'pill'

/** Room the content must keep free above each variant (px), so the last row stays reachable. */
export const MOBILE_NAV_RESERVE: Record<MobileNavVariant, number> = { bar: 64, floating: 84, pill: 64 }

export function MobileBottomNav({
  items,
  variant = 'bar',
  labels = true,
  className,
}: {
  items: BottomNavItem[]
  variant?: MobileNavVariant
  /** Hidden labels stay available to screen readers (sr-only) and as the tooltip. */
  labels?: boolean
  className?: string
}) {
  const floating = variant === 'floating'
  return (
    <nav
      aria-label="Navegação rápida"
      data-variant={variant}
      className={cn(
        'z-40 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden md:hidden',
        floating
          ? 'fixed inset-x-3 bottom-3 rounded-2xl border border-border bg-background/90 shadow-elev-2'
          : 'fixed inset-x-0 bottom-0 border-t border-border bg-background/95',
        className,
      )}
    >
      <ul className="mx-auto flex max-w-lg items-end justify-around px-2">
        {items.map((it) => {
          const pill = variant === 'pill' && it.active && !it.primary
          const cls = cn(
            'relative flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 pb-2 pt-2 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5',
            it.active ? 'text-foreground' : 'text-muted-foreground',
          )
          const label = <span className={labels ? undefined : 'sr-only'}>{it.label}</span>
          const content = it.primary ? (
            <>
              <span className={cn('flex size-12 items-center justify-center rounded-2xl border-2 border-border-strong bg-primary text-primary-foreground shadow-hard', floating ? '-mt-1' : '-mt-5')}>{it.icon}</span>
              {label}
            </>
          ) : (
            <>
              <span className={cn('relative flex items-center justify-center', pill && 'rounded-full bg-primary/15 px-4 py-1 text-primary')}>
                {it.icon}
                {it.badge ? <span className="tabular absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-background">{it.badge}</span> : null}
              </span>
              {label}
              {it.active && variant === 'bar' && <span className="absolute top-0 h-0.5 w-6 rounded-full bg-foreground" aria-hidden="true" />}
            </>
          )
          return (
            <li key={it.id}>
              {it.href ? (
                <MzLink href={it.href} className={cls} aria-current={it.active ? 'page' : undefined}>
                  {content}
                </MzLink>
              ) : (
                <button type="button" onClick={it.onClick} className={cls}>
                  {content}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Left sheet for the full navigation on mobile (native dialog: focus trap + Escape). */
export function NavSheet({ open, onOpenChange, children, label = 'Menu' }: { open: boolean; onOpenChange: (o: boolean) => void; children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    else if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onOpenChange(false)
      }}
      onClick={(e) => e.target === e.currentTarget && onOpenChange(false)}
      className="m-0 h-dvh max-h-none w-[min(86vw,20rem)] -translate-x-4 border-r border-border bg-sidebar p-0 opacity-0 transition-[opacity,transform,overlay,display] duration-(--motion-base) transition-discrete open:translate-x-0 open:opacity-100 starting:open:-translate-x-4 starting:open:opacity-0 backdrop:bg-foreground/40"
    >
      {open && (
        <div className="relative h-full">
          <button type="button" onClick={() => onOpenChange(false)} className="absolute right-3 top-3.5 z-10 flex size-8 items-center justify-center rounded-lg hover:bg-foreground/10" aria-label="Fechar menu">
            <X className="size-4" aria-hidden="true" />
          </button>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function SkipLink() {
  return (
    <a href="#conteudo" className="sr-only z-[100] rounded-lg bg-primary px-3 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
      Pular para o conteúdo
    </a>
  )
}
