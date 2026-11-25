'use client'

import { ArrowDownToLine, ArrowUpToLine, Bell, Building2, CheckCheck, Compass, Focus, Keyboard, LayoutGrid, LogOut, Menu as MenuIcon, Monitor, Moon, Palette, PanelLeftOpen, Plus, Search, SlidersHorizontal, Sparkles, Sun, UserRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { usePathname } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'
import { restartSandboxAction } from '@/actions/onboarding'
import { isSettlingIn } from '@/domain/experience/home'
import { visibleNotifications } from '@/domain/experience/notifications'
import { useNow } from '@/mocks/store'
import { integrationById } from '@/domain/onboarding/integrations'
import { relative } from '@/formatters'
import { derive, operationalQueue } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { ErpState } from '@/mocks/types'
import { Breadcrumbs, type Crumb, Popover } from '@matriz/blocks'
import { Button, Kbd, Tooltip } from '@matriz/primitives'
import { SEVERITY_TONE } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useMediaQuery } from '@matriz/react-utils'
import { AppSwitcherPanel, type EdgeMode, PinHoldButton, showSidebar, SmartTopBar, type TopBarSide, useSmartTopBar } from '@matriz/shells'
import type { ColorMode } from '@matriz/themes'
import { TONE_CLASSES } from '@matriz/tokens'
import { useAssistant } from '@/screens/erp/ai/assistant-context'
import { useAppearance } from './appearance'
import { useAppEntries } from './apps'
import { useExperience } from './experience'
import { isEntryAvailable, labelForPath, sectionForPath } from './nav'

function recordLabel(seg: string, s: ErpState): string | null {
  const d = derive(s)
  if (seg.startsWith('prd_')) return d.productById.get(seg)?.name ?? null
  if (seg.startsWith('ord_')) return `Pedido #${s.orders.find((o) => o.id === seg)?.number ?? ''}`
  if (seg.startsWith('ing_')) return d.ingredientById.get(seg)?.name ?? null
  if (seg.startsWith('cus_')) return d.customerById.get(seg)?.name ?? null
  if (seg.startsWith('sup_')) return d.supplierName.get(seg) ?? null
  if (seg.startsWith('pur_')) return s.purchases.find((p) => p.id === seg)?.code ?? null
  if (seg.startsWith('fin_')) return s.finance.find((f) => f.id === seg)?.description ?? null
  if (seg.startsWith('apt_')) return s.appointments.find((a) => a.id === seg)?.code ?? null
  if (seg.startsWith('dlv_')) return `Entrega #${s.orders.find((o) => o.id === s.deliveries.find((d) => d.id === seg)?.orderId)?.number ?? ''}`
  if (seg.startsWith('trf_')) return s.transfers.find((t) => t.id === seg)?.code ?? null
  return integrationById(seg)?.name ?? null
}

/** Entry to the Assistente SeuMei; without the add-on it opens the restricted (upsell) state. */
function AssistantButton() {
  const { open } = useAssistant()
  const { experience } = useExperience()
  const on = experience.isModuleActive('ai-assistant')
  return (
    <Tooltip content={<span className="flex items-center gap-2">Assistente SeuMei <Kbd>⌘J</Kbd></span>}>
      <Button variant="ghost" size="icon-sm" onClick={() => open()} aria-label={on ? 'Abrir assistente' : 'Conhecer o assistente (adicional)'} aria-keyshortcuts="Control+J Meta+J" className="relative">
        <Sparkles aria-hidden="true" />
        {!on && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" aria-hidden="true" />}
      </Button>
    </Tooltip>
  )
}

const MODE_LABEL: Record<ColorMode, string> = { light: 'Tema claro', dark: 'Tema escuro', system: 'Seguir o sistema' }

export function Topbar({
  onOpenMenu,
  onOpenPalette,
  onOpenShortcuts,
  topbarMode,
  onTopbarModeChange,
  topbarSide,
  onTopbarSideChange,
  focus,
  onToggleFocus,
}: {
  onOpenMenu: () => void
  onOpenPalette: () => void
  onOpenShortcuts: () => void
  topbarMode: EdgeMode
  onTopbarModeChange: (m: EdgeMode) => void
  topbarSide: TopBarSide
  onTopbarSideChange: (s: TopBarSide) => void
  focus: boolean
  onToggleFocus: () => void
}) {
  const pathname = usePathname()
  const router = useRouter()
  const state = useErp()
  const { snapshot, startTour, experience, home } = useExperience()
  const [notifOpen, setNotifOpen] = useState(false)
  const [appsOpen, setAppsOpen] = useState(false)
  const [displayOpen, setDisplayOpen] = useState(false)
  const crumbs: Crumb[] = labelForPath(pathname).map((c) => {
    const seg = c.href.split('/').at(-1) ?? ''
    return { label: c.label === '…' ? (recordLabel(seg, state) ?? 'Detalhe') : c.label, href: c.href }
  })
  // Section crumb (Vender, Abastecer…) opens its sibling pages, so the trail navigates sideways too.
  const section = sectionForPath(pathname)
  if (section) {
    const siblings = section.items
      .filter((it) => isEntryAvailable(it, experience) && !(state.settings.simpleMode && it.advanced))
      .map((it) => ({ label: it.label, href: it.href, active: it.id === section.activeId }))
    crumbs.unshift({ label: section.label, siblings })
  }
  const homeCrumb = { href: home.retired ? '/erp/dashboard' : '/erp', label: home.retired ? 'Dashboard' : 'Início' }
  const hasOrders = snapshot.setup.modules.includes('orders')
  const desktop = useMediaQuery('(min-width: 768px)')
  const effectiveTopbarSide: TopBarSide = topbarSide === 'bottom' && desktop ? 'bottom' : 'top'

  return (
    <SmartTopBar
      pinned={topbarMode === 'pinned'}
      holdOpen={notifOpen || appsOpen || displayOpen}
      side={effectiveTopbarSide}
      leading={
        <>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenMenu} aria-label="Abrir menu">
            <MenuIcon aria-hidden="true" />
          </Button>
          <Breadcrumbs items={crumbs} home={homeCrumb} />
          <LiveStatus />
        </>
      }
      center={
        <button
          type="button"
          data-tour="erp-search"
          onClick={onOpenPalette}
          aria-keyshortcuts="Control+K Meta+K"
          className="flex h-9 w-full min-w-0 max-w-sm items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm text-muted-foreground shadow-elev-1 outline-none transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">Buscar ou ir para…</span>
          <Kbd>⌘K</Kbd>
        </button>
      }
      trailing={
        <>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenPalette} aria-label="Buscar">
            <Search aria-hidden="true" />
          </Button>
          {hasOrders && (
            <Button variant="primary" size="sm" className="mr-1 hidden sm:inline-flex" icon={<Plus aria-hidden="true" />} onClick={() => router.push('/erp/orders/new')} data-tour="erp-quick-sale">
              Nova venda
            </Button>
          )}
          {/* Mobile keeps four controls (menu, search, notifications, account); the rest moves into the account menu. */}
          <div className="hidden md:contents">
            <AssistantButton />
            <ThemeToggle side={effectiveTopbarSide} />
            <AppSwitcherPopover open={appsOpen} onOpenChange={setAppsOpen} side={effectiveTopbarSide} />
          </div>
          <NotificationsPopover open={notifOpen} onOpenChange={setNotifOpen} />
          <TopbarPlacement mode={topbarMode} onModeChange={onTopbarModeChange} side={effectiveTopbarSide} />
          <div className="hidden md:contents">
            <DisplayMenu
              open={displayOpen}
              onOpenChange={setDisplayOpen}
              side={effectiveTopbarSide}
              onSideChange={onTopbarSideChange}
              focus={focus}
              onToggleFocus={onToggleFocus}
              onOpenShortcuts={onOpenShortcuts}
              onAppearance={() => router.push('/erp/settings/appearance')}
            />
          </div>
          <AccountMenu
            companyName={snapshot.company.name}
            memberName={state.members.find((m) => m.id === state.currentMemberId)?.name}
            onTour={startTour}
            onOpenShortcuts={onOpenShortcuts}
          />
        </>
      }
    />
  )
}

/** Fixar / automático (hold 3 s to put the bar away). Desktop only; placement lives in "Exibição". */
function TopbarPlacement({ mode, onModeChange, side }: { mode: EdgeMode; onModeChange: (m: EdgeMode) => void; side: TopBarSide }) {
  const bar = useSmartTopBar()
  return (
    <div className="hidden items-center lg:flex">
      <PinHoldButton
        subject="barra"
        pinned={mode === 'pinned'}
        onToggle={() => onModeChange(mode === 'pinned' ? 'smart' : 'pinned')}
        onClose={() => {
          if (mode === 'pinned') onModeChange('smart')
          bar.hide()
        }}
        tooltipSide={side === 'bottom' ? 'top' : 'bottom'}
      />
    </div>
  )
}

/** Operational state at a glance: open orders, cash register and store. Each one is a link. */
function LiveStatus() {
  const state = useErp()
  const { experience, snapshot } = useExperience()
  const pending = experience.has('sales.orders') ? operationalQueue(state).pending.length : null
  const cash = experience.has('finance.cash-register') ? state.cashSessions.some((c) => c.status === 'open') : null
  const store = experience.has('storefront.online') ? snapshot.store.isPublished : null
  const pills: { key: string; href: string; label: string; tone: 'success' | 'warning' | 'neutral' }[] = []
  if (pending !== null) pills.push({ key: 'orders', href: '/erp/orders', label: pending ? `${pending} ${pending === 1 ? 'pedido' : 'pedidos'} aguardando` : 'Sem pedidos na fila', tone: pending ? 'warning' : 'neutral' })
  if (cash !== null) pills.push({ key: 'cash', href: '/erp/cash-register', label: cash ? 'Caixa aberto' : 'Caixa fechado', tone: cash ? 'success' : 'neutral' })
  if (store !== null) pills.push({ key: 'store', href: '?loja=editar', label: store ? 'Loja online' : 'Loja não publicada', tone: store ? 'success' : 'neutral' })
  if (!pills.length) return null
  return (
    <ul aria-label="Estado da operação" className="ml-2 hidden items-center gap-1.5 2xl:flex">
      {pills.map((p) => (
        <li key={p.key}>
          <MzLink href={p.href} className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:border-foreground/30">
            <span className={cn('size-1.5 rounded-full', p.tone === 'success' ? 'bg-success' : p.tone === 'warning' ? 'bg-warning' : 'bg-muted-foreground/50')} aria-hidden="true" />
            {p.label}
          </MzLink>
        </li>
      ))}
    </ul>
  )
}

/** One-tap sun/moon: flips between light and dark (from "system" it goes to the opposite of what is shown). */
function ThemeToggle({ side }: { side: TopBarSide }) {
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

/** Mobile only (< md): the controls the topbar hides to keep four icons. */
function MobileQuickItems({ item, close }: { item: string; close: () => void }) {
  const apps = useAppEntries().filter((a) => a.destination && a.status === 'available')
  const { open } = useAssistant()
  const { quickMode } = useAppearance()
  return (
    <div className="flex flex-col md:hidden">
      {apps.map((a) => (
        <MzLink key={a.appId} href={a.destination ?? '#'} onClick={close} className={item}>
          {a.icon ?? <LayoutGrid aria-hidden="true" />}
          <span className="flex-1 font-medium">Abrir {a.label}</span>
        </MzLink>
      ))}
      <MzLink href="/erp/settings/apps" onClick={close} className={item}>
        <LayoutGrid aria-hidden="true" />
        <span className="flex-1 font-medium">Gerenciar aplicativos</span>
      </MzLink>
      <button
        type="button"
        className={item}
        onClick={() => {
          close()
          open()
        }}
      >
        <Sparkles aria-hidden="true" />
        <span className="flex-1 font-medium">Assistente SeuMei</span>
      </button>
      {quickMode.target && (
        <button type="button" className={item} onClick={quickMode.run}>
          {MODE_ICON[quickMode.current]}
          <span className="flex-1 font-medium">{`Trocar para ${MODE_LABEL[quickMode.next].toLowerCase()}`}</span>
        </button>
      )}
      <div className="my-1 h-px bg-border" role="separator" />
    </div>
  )
}

/** Profile menu: who is signed in, personal shortcuts and sign-out — opens downward from the avatar. */
function AccountMenu({ companyName, memberName, onTour, onOpenShortcuts }: { companyName: string; memberName?: string; onTour: () => void; onOpenShortcuts: () => void }) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const initials = (memberName ?? 'Você')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'
  const links: { href: string; label: string; icon: ReactNode }[] = [
    { href: '/erp/settings/team', label: 'Meu perfil e equipe', icon: <UserRound aria-hidden="true" /> },
    { href: '/erp/settings/general', label: 'Dados da empresa', icon: <Building2 aria-hidden="true" /> },
    { href: '/erp/settings/appearance', label: 'Temas e aparência', icon: <Palette aria-hidden="true" /> },
    { href: '/erp/settings/interface', label: 'Preferências da interface', icon: <SlidersHorizontal aria-hidden="true" /> },
    { href: '/erp/notifications/preferences', label: 'Notificações', icon: <Bell aria-hidden="true" /> },
  ]
  return (
    <Popover
      label="Conta"
      open={open}
      onOpenChange={setOpen}
      panelClassName="w-[min(94vw,17rem)] p-1.5"
      trigger={(p) => (
        <span data-tour="erp-account" className="ml-1 inline-flex">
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
          <MobileQuickItems item={item} close={close} />
          {links.map((l) => (
            <MzLink key={l.href} href={l.href} onClick={close} className={item}>
              {l.icon}
              <span className="flex-1 font-medium">{l.label}</span>
            </MzLink>
          ))}
          <div className="my-1 h-px bg-border" role="separator" />
          <button
            type="button"
            className={item}
            onClick={() => {
              close()
              onTour()
            }}
          >
            <Compass aria-hidden="true" />
            <span className="flex-1 font-medium">Tour rápido do sistema</span>
          </button>
          <button
            type="button"
            className={cn(item, 'hidden lg:flex')}
            onClick={() => {
              close()
              onOpenShortcuts()
            }}
          >
            <Keyboard aria-hidden="true" />
            <span className="flex-1 font-medium">Atalhos de teclado</span>
            <Kbd>?</Kbd>
          </button>
          <div className="my-1 h-px bg-border" role="separator" />
          <button type="button" disabled={pending} className={cn(item, 'text-destructive [&_svg]:text-destructive disabled:opacity-60')} onClick={() => startTransition(() => restartSandboxAction())}>
            <LogOut aria-hidden="true" />
            <span className="flex-1 font-medium">{pending ? 'Saindo…' : 'Sair e recomeçar'}</span>
          </button>
        </div>
      )}
    </Popover>
  )
}

const MODE_ICON: Record<ColorMode, ReactNode> = { light: <Sun aria-hidden="true" />, dark: <Moon aria-hidden="true" />, system: <Monitor aria-hidden="true" /> }

/** Rarely used display controls grouped in one place, so the bar keeps only daily actions. */
function DisplayMenu({
  open,
  onOpenChange,
  side,
  onSideChange,
  focus,
  onToggleFocus,
  onOpenShortcuts,
  onAppearance,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  side: TopBarSide
  onSideChange: (s: TopBarSide) => void
  focus: boolean
  onToggleFocus: () => void
  onOpenShortcuts: () => void
  onAppearance: () => void
}) {
  const { quickMode } = useAppearance()
  const mode = quickMode.current
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'
  return (
    <Popover
      label="Exibição"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[min(94vw,18rem)] p-1.5"
      trigger={(p) => (
        <Tooltip content="Exibição" side={side === 'bottom' ? 'top' : 'bottom'}>
          <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-label="Exibição: tema, barra e modo foco">
            <SlidersHorizontal aria-hidden="true" />
          </Button>
        </Tooltip>
      )}
    >
      {(close) => (
        <div className="flex flex-col">
          {quickMode.target && (
            <button type="button" className={item} onClick={quickMode.run}>
              {MODE_ICON[mode]}
              <span className="flex flex-1 flex-col">
                <span className="font-medium">{MODE_LABEL[mode]}</span>
                <span className="text-xs text-muted-foreground">Trocar para {MODE_LABEL[quickMode.next].toLowerCase()}</span>
              </span>
            </button>
          )}
          <button
            type="button"
            className={item}
            onClick={() => {
              onToggleFocus()
              close()
            }}
            aria-pressed={focus}
          >
            <Focus aria-hidden="true" />
            <span className="flex-1 font-medium">{focus ? 'Sair do modo foco' : 'Modo foco'}</span>
            <Kbd>⇧F</Kbd>
          </button>
          <button
            type="button"
            className={cn(item, 'hidden md:flex')}
            onClick={() => {
              showSidebar()
              close()
            }}
          >
            <PanelLeftOpen aria-hidden="true" />
            <span className="flex-1 font-medium">Mostrar menu lateral</span>
          </button>
          <button type="button" className={cn(item, 'hidden lg:flex')} onClick={() => onSideChange(side === 'top' ? 'bottom' : 'top')}>
            {side === 'top' ? <ArrowDownToLine aria-hidden="true" /> : <ArrowUpToLine aria-hidden="true" />}
            <span className="flex-1 font-medium">{side === 'top' ? 'Barra embaixo' : 'Barra no topo'}</span>
          </button>
          <button
            type="button"
            className={cn(item, 'hidden lg:flex')}
            onClick={() => {
              close()
              onOpenShortcuts()
            }}
          >
            <Keyboard aria-hidden="true" />
            <span className="flex-1 font-medium">Atalhos de teclado</span>
            <Kbd>?</Kbd>
          </button>
          <div className="my-1 h-px bg-border" role="separator" />
          <button
            type="button"
            className={item}
            onClick={() => {
              close()
              onAppearance()
            }}
          >
            <Palette aria-hidden="true" />
            <span className="flex-1 font-medium">Temas e aparência</span>
          </button>
        </div>
      )}
    </Popover>
  )
}

function AppSwitcherPopover({ open, onOpenChange, side }: { open: boolean; onOpenChange: (o: boolean) => void; side: TopBarSide }) {
  const apps = useAppEntries()
  return (
    <Popover
      label="Aplicativos SeuMei"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[min(94vw,20rem)] p-0"
      trigger={(p) => (
        <Tooltip content="Aplicativos" side={side === 'bottom' ? 'top' : 'bottom'}>
          <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-label="Trocar de aplicativo" data-tour="erp-apps">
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

function NotificationsPopover({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { experience, snapshot } = useExperience()
  const now = useNow(60_000)
  const settling = isSettlingIn(snapshot, now)
  const visible = visibleNotifications(state.notifications, experience)
  const unread = visible.filter((n) => !n.read)
  const list = visible.slice(0, 7)
  return (
    <Popover
      label="Notificações"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[min(94vw,24rem)] p-0"
      trigger={(p) => (
        <span data-tour="erp-notifications" className="inline-flex">
          <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-label={`Notificações, ${unread.length} não lidas`} className="relative">
            <Bell aria-hidden="true" />
            {unread.length > 0 &&
              (settling ? (
                <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" aria-hidden="true" />
              ) : (
                <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-background">{unread.length}</span>
              ))}
          </Button>
        </span>
      )}
    >
      {(close) => (
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <p className="font-display text-sm font-semibold">Notificações</p>
            <Button variant="ghost" size="xs" icon={<CheckCheck aria-hidden="true" />} disabled={unread.length === 0} onClick={() => actions.markNotifications(unread.map((n) => n.id), true)}>
              Marcar todas como lidas
            </Button>
          </div>
          <ul className="flex max-h-[60vh] flex-col overflow-y-auto scrollbar-thin">
            {list.map((n) => (
              <li key={n.id} className="border-b border-border last:border-0">
                <MzLink
                  href={n.href ?? '/erp/notifications'}
                  onClick={() => {
                    if (!n.read) actions.markNotifications([n.id], true)
                    close()
                  }}
                  className={cn('flex gap-3 px-4 py-3 transition-colors hover:bg-accent', !n.read && 'bg-primary/[0.06]')}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : TONE_CLASSES[SEVERITY_TONE[n.severity]].dot)} aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium leading-snug">{n.title}</span>
                    <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.body}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {relative(n.at)}
                    </span>
                  </span>
                  {!n.read && <span className="sr-only">Não lida</span>}
                </MzLink>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
            <MzLink href="/erp/notifications" onClick={close} className="text-sm font-semibold underline-offset-4 hover:underline">
              Ver todas
            </MzLink>
            <MzLink href="/erp/notifications/preferences" onClick={close} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              Preferências
            </MzLink>
          </div>
        </div>
      )}
    </Popover>
  )
}
