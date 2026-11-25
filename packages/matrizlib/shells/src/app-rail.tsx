'use client'

import { ChevronDown, ChevronRight, MousePointer2, PanelBottom, PanelLeft, PanelRight, Pin } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Tooltip } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import type { AppSwitcherEntry } from './app-switcher'
import { type DockSide, type EdgeMode, useSmartEdge } from './smart-edge'

export const APP_RAIL_WIDTH = 60

export type AppRailSide = DockSide

type TipSide = 'left' | 'right' | 'top'

const TIP_FOR: Record<AppRailSide, TipSide> = { left: 'right', right: 'left', bottom: 'top' }

/**
 * AppRail — the apps menu (ERP, CRM, Hub, MatrizLib…). Same contract as AppSwitcherPanel,
 * rendered as an icon strip: vertical on the left/right edge, horizontal as a bottom dock.
 * One control at the start sets both where it lives and how it behaves (fixo ⇄ automático).
 * Internal destinations (starting with "/") navigate in-app; others open in a new tab.
 */
export function AppRail({
  apps,
  side,
  onSideChange,
  mode,
  onModeChange,
  className,
}: {
  apps: AppSwitcherEntry[]
  side: AppRailSide
  onSideChange: (s: AppRailSide) => void
  /** Optional: without it the placement menu only offers positions. */
  mode?: EdgeMode
  onModeChange?: (m: EdgeMode) => void
  className?: string
}) {
  const edge = useSmartEdge()
  const tip = TIP_FOR[side]
  const horizontal = side === 'bottom'

  return (
    <nav
      aria-label="Aplicativos"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      className={cn(
        'flex items-center gap-2 bg-sidebar text-sidebar-foreground',
        horizontal ? 'flex-row rounded-2xl px-2 py-1.5' : 'h-full flex-col py-3',
        className,
      )}
    >
      <PlacementControl side={side} onSideChange={onSideChange} mode={mode} onModeChange={onModeChange} />

      <div className={cn('shrink-0 bg-border', horizontal ? 'h-8 w-px' : 'h-px w-6')} aria-hidden="true" />

      {/* No overflow here: a scroll container would clip the tooltips (there are only a few apps). */}
      <ul className={cn('flex items-center gap-1', horizontal ? 'flex-row' : 'min-h-0 flex-1 flex-col')}>
        {apps.map((app) => (
          <li key={app.appId} className={cn('flex items-center gap-1', horizontal ? 'flex-row' : 'flex-col')}>
            <AppButton app={app} tip={tip} onNavigate={edge.smart ? edge.hide : undefined} />
            {app.children && app.children.length > 0 && <AppGroup parent={app} tip={tip} horizontal={horizontal} onNavigate={edge.smart ? edge.hide : undefined} />}
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Shown before "+N": keeps the rail inside short screens; the rest is one click away on the parent. */
const GROUP_VISIBLE = 5

/** Apps that live under another one (activated integrations under Integrações), expandable. */
function AppGroup({ parent, tip, horizontal, onNavigate }: { parent: AppSwitcherEntry; tip: TipSide; horizontal: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(true)
  const listId = useId()
  const children = parent.children ?? []
  const shown = children.slice(0, GROUP_VISIBLE)
  const extra = children.length - shown.length
  const Chevron = horizontal ? ChevronRight : ChevronDown
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        aria-label={`${open ? 'Recolher' : 'Expandir'} ${parent.label} (${children.length})`}
        className={cn(
          'flex items-center justify-center gap-0.5 rounded-md text-[10px] font-semibold tabular-nums text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          horizontal ? 'h-8 w-6 flex-col' : 'h-5 w-10',
        )}
      >
        {children.length}
        <Chevron className={cn('size-3 transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <ul id={listId} aria-label={`Apps em ${parent.label}`} className={cn('flex items-center gap-1 rounded-2xl bg-foreground/[0.04] p-1', horizontal ? 'flex-row' : 'flex-col')}>
          {shown.map((c) => (
            <li key={c.appId}>
              <AppButton app={c} tip={tip} onNavigate={onNavigate} compact />
            </li>
          ))}
          {extra > 0 && parent.destination && (
            <li>
              <Tooltip content={`Mais ${extra} em ${parent.label}`} side={tip}>
                <MzLink href={parent.destination} onClick={onNavigate} aria-label={`Ver mais ${extra} em ${parent.label}`} className="flex size-9 items-center justify-center rounded-xl text-[11px] font-semibold text-muted-foreground outline-none hover:bg-foreground/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  +{extra}
                </MzLink>
              </Tooltip>
            </li>
          )}
        </ul>
      )}
    </>
  )
}

const SIDE_META: Record<AppRailSide, { label: string; icon: ReactNode }> = {
  left: { label: 'Esquerda', icon: <PanelLeft aria-hidden="true" /> },
  right: { label: 'Direita', icon: <PanelRight aria-hidden="true" /> },
  bottom: { label: 'Embaixo', icon: <PanelBottom aria-hidden="true" /> },
}

/** Popover placement relative to the trigger, always opening toward the content. */
const MENU_POS: Record<AppRailSide, string> = {
  left: 'left-full top-0 ml-3',
  right: 'right-full top-0 mr-3',
  bottom: 'bottom-full left-0 mb-3',
}

/**
 * The single placement icon: shows where the menu is now (and a dot when it is fixo). Opens a
 * compact menu with a miniature of each position plus the fixo / automático behavior.
 */
function PlacementControl({ side, onSideChange, mode, onModeChange }: { side: AppRailSide; onSideChange: (s: AppRailSide) => void; mode?: EdgeMode; onModeChange?: (m: EdgeMode) => void }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const pinned = mode !== 'smart'

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      wrap.current?.querySelector<HTMLButtonElement>('[data-placement-trigger]')?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const summary = `${SIDE_META[side].label}${onModeChange ? ` · ${pinned ? 'fixo' : 'automático'}` : ''}`
  const trigger = (
    <button
      type="button"
      data-placement-trigger
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      aria-controls={menuId}
      aria-label={`Posição do menu de apps: ${summary}`}
      className={cn(
        'relative flex size-8 shrink-0 items-center justify-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4',
        open ? 'bg-foreground/[0.08] text-foreground' : 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
      )}
    >
      {SIDE_META[side].icon}
      {onModeChange && pinned && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary ring-2 ring-sidebar" aria-hidden="true" />}
    </button>
  )

  return (
    <div ref={wrap} className="relative">
      {open ? trigger : <Tooltip content={`Menu de apps · ${summary}`} side={TIP_FOR[side]}>{trigger}</Tooltip>}
      {open && (
        <div
          id={menuId}
          role="dialog"
          aria-label="Posição do menu de apps"
          className={cn('absolute z-[70] flex w-60 flex-col gap-3 rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-elev-3 animate-[mz-fade-up_220ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none', MENU_POS[side])}
        >
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Posição</span>
            <div role="radiogroup" aria-label="Posição" className="grid grid-cols-3 gap-1.5">
              {(Object.keys(SIDE_META) as AppRailSide[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === side}
                  onClick={() => {
                    onSideChange(s)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    s === side ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground',
                  )}
                >
                  <PlacementMiniature side={s} active={s === side} />
                  {SIDE_META[s].label}
                </button>
              ))}
            </div>
          </div>
          {onModeChange && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Comportamento</span>
              <div role="radiogroup" aria-label="Comportamento" className="flex flex-col gap-1">
                <ModeOption active={pinned} icon={<Pin aria-hidden="true" />} title="Fixo" hint="Sempre visível, ocupa espaço" onClick={() => { onModeChange('pinned'); setOpen(false) }} />
                <ModeOption active={!pinned} icon={<MousePointer2 aria-hidden="true" />} title="Automático" hint="Aparece ao encostar o mouse na borda" onClick={() => { onModeChange('smart'); setOpen(false) }} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ModeOption({ active, icon, title, hint, onClick }: { active: boolean; icon: ReactNode; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0',
        active ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
      )}
    >
      {icon}
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-[11px] leading-snug text-muted-foreground">{hint}</span>
      </span>
      <span className={cn('ml-auto size-3.5 shrink-0 rounded-full border-2', active ? 'border-primary bg-primary' : 'border-border')} aria-hidden="true" />
    </button>
  )
}

/** A tiny screen with the apps bar drawn where it would live. */
function PlacementMiniature({ side, active }: { side: AppRailSide; active: boolean }) {
  return (
    <span aria-hidden="true" className="relative flex h-7 w-10 overflow-hidden rounded-md border border-border bg-background">
      <span
        className={cn(
          'absolute rounded-sm transition-colors',
          active ? 'bg-primary' : 'bg-muted-foreground/40',
          side === 'left' && 'inset-y-0.5 left-0.5 w-1.5',
          side === 'right' && 'inset-y-0.5 right-0.5 w-1.5',
          side === 'bottom' && 'bottom-0.5 left-1/2 h-1.5 w-5 -translate-x-1/2',
        )}
      />
    </span>
  )
}

const STATUS_HINT: Record<AppSwitcherEntry['status'], string> = {
  current: 'Você está aqui',
  available: 'Abrir',
  not_enabled: 'Em breve',
  no_permission: 'Sem permissão',
  not_connected: 'Não conectado',
}

function AppButton({ app, tip, onNavigate, compact = false }: { app: AppSwitcherEntry; tip: TipSide; onNavigate?: () => void; compact?: boolean }) {
  const current = app.status === 'current'
  const enabled = app.status === 'available' && (Boolean(app.destination) || Boolean(app.onSelect))
  const hint = app.statusHint ?? STATUS_HINT[app.status]
  const tooltip = (
    <span className="flex flex-col gap-0.5">
      <span className="font-semibold">{app.label}</span>
      <span className="text-xs opacity-80">{current ? STATUS_HINT.current : hint}</span>
    </span>
  )
  const cls = cn(
    'group/app relative flex flex-col items-center gap-1 rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
    compact ? 'w-9' : 'w-[52px] py-1',
    !current && !enabled && 'cursor-not-allowed',
  )
  const label = `${app.label}${current ? ' (atual)' : enabled ? '' : ` · ${hint}`}`
  // Visible short label under the icon: icon-only rails made people guess which app is which.
  const body = (
    <>
      <span
        className={cn(
          'relative flex size-9 items-center justify-center rounded-xl transition-[background-color,color,transform] motion-reduce:transition-none [&_svg]:size-5',
          current && 'border-[1.5px] border-border-strong bg-primary text-primary-foreground shadow-[2px_2px_0_0_var(--shadow-ink)]',
          enabled && 'text-foreground/80 group-hover/app:-translate-y-px group-hover/app:bg-foreground/[0.07] group-hover/app:text-foreground motion-reduce:group-hover/app:translate-y-0',
          !current && !enabled && 'text-muted-foreground/60',
        )}
      >
        {app.icon}
        {!current && !enabled && <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-sidebar bg-muted-foreground/60" aria-hidden="true" />}
      </span>
      {!compact && (
        <span aria-hidden="true" className={cn('w-full truncate text-center text-[10px] font-medium leading-tight', current ? 'text-foreground' : enabled ? 'text-muted-foreground group-hover/app:text-foreground' : 'text-muted-foreground/60')}>
          {app.shortLabel ?? app.label}
        </span>
      )}
    </>
  )

  let node: ReactNode
  if (current)
    node = (
      <span aria-current="page" aria-label={label} role="img" className={cls}>
        {body}
      </span>
    )
  else if (enabled && app.onSelect)
    node = (
      <button
        type="button"
        aria-label={label}
        className={cls}
        onClick={() => {
          app.onSelect?.()
          onNavigate?.()
        }}
      >
        {body}
      </button>
    )
  else if (enabled && app.destination)
    node = app.destination.startsWith('/') ? (
      <MzLink href={app.destination} aria-label={label} className={cls} onClick={onNavigate}>
        {body}
      </MzLink>
    ) : (
      <a href={app.destination} target="_blank" rel="noopener noreferrer" aria-label={`${label} (abre em nova aba)`} className={cls}>
        {body}
      </a>
    )
  else
    node = (
      <button type="button" aria-disabled="true" aria-label={label} className={cls} onClick={(e) => e.preventDefault()}>
        {body}
      </button>
    )

  return (
    <Tooltip content={tooltip} side={tip}>
      {node}
    </Tooltip>
  )
}
