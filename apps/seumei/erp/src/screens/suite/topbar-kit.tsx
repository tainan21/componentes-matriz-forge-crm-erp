'use client'

import { Bell, Building2, Compass, Keyboard, LayoutGrid, LogOut, Monitor, Moon, Palette, SlidersHorizontal, Sun, UserRound } from 'lucide-react'
import { type ReactNode, useState, useTransition } from 'react'
import { restartSandboxAction } from '@/actions/onboarding'
import type { AppId } from '@/domain/apps/registry'
import { Popover } from '@matriz/blocks'
import { Button, Kbd, Tooltip } from '@matriz/primitives'
import { cn, MzLink, useMediaQuery } from '@matriz/react-utils'
import { AppSwitcherPanel, type TopBarSide } from '@matriz/shells'
import type { ColorMode } from '@matriz/themes'
import { useAppearance } from './appearance'
import { useAppEntries } from './app-entries'

/**
 * Top bar controls every SeuMei app shares: theme, apps switcher and the account menu. Each app
 * composes its own bar around them (the ERP adds search, sale, notifications; the CRM adds its
 * own action), so the chrome feels like one product family without one app owning the other.
 */

export const MODE_LABEL: Record<ColorMode, string> = { light: 'Tema claro', dark: 'Tema escuro', system: 'Seguir o sistema' }
export const MODE_ICON: Record<ColorMode, ReactNode> = { light: <Sun aria-hidden="true" />, dark: <Moon aria-hidden="true" />, system: <Monitor aria-hidden="true" /> }

export const MENU_ITEM_CLASS =
  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'

/** One-tap sun/moon: flips between light and dark (from "system" it goes to the opposite of what is shown). */
export function ThemeToggle({ side }: { side: TopBarSide }) {
  const { quickMode } = useAppearance()
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  if (!quickMode.target) return null
  const resolved = quickMode.current === 'system' ? (systemDark ? 'dark' : 'light') : quickMode.current
  const dark = resolved === 'dark'
  return (
    <Tooltip content={dark ? 'Tema claro' : 'Tema escuro'} side={side === 'bottom' ? 'top' : 'bottom'}>
      <Button variant="ghost" size="icon-sm" onClick={() => quickMode.setMode(dark ? 'light' : 'dark')} aria-label={dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} aria-pressed={dark}>
        <span className="relative flex size-4 items-center justify-center">
          <Sun aria-hidden="true" className={cn('absolute transition-[transform,opacity] duration-300 motion-reduce:transition-none', dark ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100')} />
          <Moon aria-hidden="true" className={cn('absolute transition-[transform,opacity] duration-300 motion-reduce:transition-none', dark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0')} />
        </span>
      </Button>
    </Tooltip>
  )
}

export function AppSwitcherPopover({ current, open, onOpenChange, side }: { current: AppId; open: boolean; onOpenChange: (o: boolean) => void; side: TopBarSide }) {
  const apps = useAppEntries(current)
  return (
    <Popover
      label="Aplicativos SeuMei"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[min(94vw,20rem)] p-0"
      trigger={(p) => (
        <Tooltip content="Aplicativos" side={side === 'bottom' ? 'top' : 'bottom'}>
          <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-label="Trocar de aplicativo" data-tour={`${current}-apps`}>
            <LayoutGrid aria-hidden="true" />
          </Button>
        </Tooltip>
      )}
    >
      {(close) => (
        <AppSwitcherPanel
          apps={apps}
          onNavigate={close}
          footer={
            <>
              Apps, módulos e integrações podem ser adicionados a qualquer momento.{' '}
              <MzLink href="/erp/settings/apps" onClick={close} className="font-medium text-foreground underline-offset-4 hover:underline">
                Gerenciar apps
              </MzLink>
            </>
          }
        />
      )}
    </Popover>
  )
}

export interface AccountLink {
  href: string
  label: string
  icon: ReactNode
}

/** Company-level settings: one place for every app (they live in the ERP settings until the Hub exists). */
export const SUITE_ACCOUNT_LINKS: AccountLink[] = [
  { href: '/erp/settings/team', label: 'Meu perfil e equipe', icon: <UserRound aria-hidden="true" /> },
  { href: '/erp/settings/general', label: 'Dados da empresa', icon: <Building2 aria-hidden="true" /> },
  { href: '/erp/settings/appearance', label: 'Temas e aparência', icon: <Palette aria-hidden="true" /> },
  { href: '/erp/settings/interface', label: 'Preferências da interface', icon: <SlidersHorizontal aria-hidden="true" /> },
  { href: '/erp/notifications/preferences', label: 'Notificações', icon: <Bell aria-hidden="true" /> },
]

/** Mobile only (< md): apps the bar hides to keep four controls, plus the theme. Shared default. */
export function MobileAppItems({ current, close }: { current: AppId; close: () => void }) {
  const apps = useAppEntries(current).filter((a) => a.destination && a.status === 'available')
  const { quickMode } = useAppearance()
  return (
    <div className="flex flex-col md:hidden">
      {apps.map((a) => (
        <MzLink key={a.appId} href={a.destination ?? '#'} onClick={close} className={MENU_ITEM_CLASS}>
          {a.icon ?? <LayoutGrid aria-hidden="true" />}
          <span className="flex-1 font-medium">Abrir {a.label}</span>
        </MzLink>
      ))}
      <MzLink href="/erp/settings/apps" onClick={close} className={MENU_ITEM_CLASS}>
        <LayoutGrid aria-hidden="true" />
        <span className="flex-1 font-medium">Gerenciar aplicativos</span>
      </MzLink>
      {quickMode.target && (
        <button type="button" className={MENU_ITEM_CLASS} onClick={quickMode.run}>
          {MODE_ICON[quickMode.current]}
          <span className="flex-1 font-medium">{`Trocar para ${MODE_LABEL[quickMode.next].toLowerCase()}`}</span>
        </button>
      )}
      <div className="my-1 h-px bg-border" role="separator" />
    </div>
  )
}

/** Profile menu: who is signed in, company settings, app-specific extras and sign-out. */
export function AccountMenu({
  companyName,
  memberName,
  quickItems,
  extraItems,
  onTour,
  onOpenShortcuts,
  dataTour,
}: {
  companyName: string
  memberName?: string
  /** Mobile-only shortcuts rendered at the top (receives `close`). */
  quickItems?: (close: () => void) => ReactNode
  /** App-specific entries rendered after the company settings (receives `close`). */
  extraItems?: (close: () => void) => ReactNode
  onTour?: () => void
  onOpenShortcuts?: () => void
  dataTour?: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const initials = (memberName ?? 'Você')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <Popover
      label="Conta"
      open={open}
      onOpenChange={setOpen}
      panelClassName="w-[min(94vw,17rem)] p-1.5"
      trigger={(p) => (
        <span data-tour={dataTour} className="ml-1 inline-flex">
          <button
            type="button"
            onClick={p.toggle}
            aria-expanded={p['aria-expanded']}
            aria-controls={p['aria-controls']}
            aria-haspopup="dialog"
            aria-label="Abrir menu da conta"
            className={cn(
              'flex size-9 items-center justify-center rounded-full border-2 border-transparent bg-primary text-xs font-bold text-primary-foreground outline-none transition-[transform,border-color] hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]',
              open && 'border-border-strong',
            )}
          >
            {initials}
          </button>
        </span>
      )}
    >
      {(close) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-hidden="true">
              {initials}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{memberName ?? 'Sessão de teste'}</span>
              <span className="truncate text-xs text-muted-foreground">{companyName || 'Empresa em configuração'}</span>
            </span>
          </div>
          <div className="my-1 h-px bg-border" role="separator" />
          {quickItems?.(close)}
          {SUITE_ACCOUNT_LINKS.map((l) => (
            <MzLink key={l.href} href={l.href} onClick={close} className={MENU_ITEM_CLASS}>
              {l.icon}
              <span className="flex-1 font-medium">{l.label}</span>
            </MzLink>
          ))}
          {extraItems?.(close)}
          {(onTour || onOpenShortcuts) && <div className="my-1 h-px bg-border" role="separator" />}
          {onTour && (
            <button
              type="button"
              className={MENU_ITEM_CLASS}
              onClick={() => {
                close()
                onTour()
              }}
            >
              <Compass aria-hidden="true" />
              <span className="flex-1 font-medium">Tour rápido do sistema</span>
            </button>
          )}
          {onOpenShortcuts && (
            <button
              type="button"
              className={cn(MENU_ITEM_CLASS, 'hidden lg:flex')}
              onClick={() => {
                close()
                onOpenShortcuts()
              }}
            >
              <Keyboard aria-hidden="true" />
              <span className="flex-1 font-medium">Atalhos de teclado</span>
              <Kbd>?</Kbd>
            </button>
          )}
          <div className="my-1 h-px bg-border" role="separator" />
          <button type="button" disabled={pending} className={cn(MENU_ITEM_CLASS, 'text-destructive [&_svg]:text-destructive disabled:opacity-60')} onClick={() => startTransition(() => restartSandboxAction())}>
            <LogOut aria-hidden="true" />
            <span className="flex-1 font-medium">{pending ? 'Saindo…' : 'Sair e recomeçar'}</span>
          </button>
        </div>
      )}
    </Popover>
  )
}
