'use client'

import { BarChart3, ChefHat, LayoutDashboard, Menu as MenuIcon, Plus, Receipt, Sparkles, Users, Wallet, Warehouse } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { type ReactNode, Suspense, useEffect, useMemo, useState } from 'react'
import { StoreStudioOverlay } from '@/screens/erp/store-studio/store-studio-overlay'
import { AssistantProvider } from '@/screens/erp/ai/assistant-context'
import { visibleNotifications } from '@/domain/experience/notifications'
import { derive, operationalQueue } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import { useCrmMaybe } from '@/mocks/crm-store'
import { Progress } from '@matriz/primitives'
import { MzLink, useHotkey, useMediaQuery, useNow } from '@matriz/react-utils'
import { AppRail, MobileBottomNav, NavSheet, SkipLink, SmartSidebar, useSidebarDock, WorkspaceShell } from '@matriz/shells'
import { ThemeScope } from '@matriz/themes'
import { useAppearance, useChrome, useShellLook } from './appearance'
import { useAppEntries } from './apps'
import { CommandMenu } from './command-menu'
import { CompanySwitcher } from './company-switcher'
import { isSettlingIn } from '@/domain/experience/home'
import { useExperience } from './experience'
import { buildNav } from './nav'
import { useNavPrefs } from './nav-prefs'
import { SeedNotice } from './seed-notice'
import { KeyboardNav } from './keyboard-nav'
import { ShortcutsDialog } from './shortcuts-dialog'
import { SurfaceFx } from './surface-fx'
import { Topbar } from './topbar'
import { TourLayer } from './tour-layer'

/** Routes that render without the admin chrome (kiosk/print surfaces). */
const BARE_ROUTES = ['/erp/pickup/display']

export function ShellLayout({ children }: { children: ReactNode }) {
  const now = useNow()
  const pathname = usePathname()
  const state = useErp()
  const crm = useCrmMaybe()
  const { experience, home, snapshot } = useExperience()
  const settling = isSettlingIn(snapshot, now)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { look: shellLook } = useShellLook()
  const { mine } = useAppearance()
  const { chrome, set: setChrome } = useChrome()
  const apps = useAppEntries()
  const nav = useNavPrefs()
  // Tablets and small laptops: the menu rests as the icon rail and opens over the content
  // (never pushes it), and the apps menu goes smart, so the page keeps its width. The saved
  // preferences are left untouched and apply again on wide screens.
  const compactScreen = useMediaQuery('(max-width: 1279px)')
  const sidebarPinned = !compactScreen && chrome.sidebar === 'pinned'
  const sidebarPresentation = compactScreen ? 'overlay' : chrome.sidebarPresentation
  const appsMode = compactScreen ? 'smart' : chrome.apps

  // Modo foco: hides menus for cashier/kitchen screens. Session-only, on <html> so CSS owns the layout.
  const [focus, setFocus] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    if (focus) root.dataset.focus = 'on'
    else delete root.dataset.focus
    return () => {
      delete root.dataset.focus
    }
  }, [focus])
  useHotkey('f', () => setFocus((f) => !f), { shift: true })

  useHotkey('k', () => setPaletteOpen((o) => !o), { mod: true, allowInFields: true })
  useHotkey('?', () => setShortcutsOpen(true), { shift: true })

  const groups = useMemo(() => {
    const d = derive(state)
    const q = operationalQueue(state)
    const critical = d.ingredients.filter((i) => i.status !== 'ok').length
    const unread = visibleNotifications(state.notifications, experience).filter((n) => !n.read).length
    const overdueTasks = (crm?.tasks ?? []).filter((t) => !t.done && Date.parse(t.dueAt) < now).length
    const incoming = state.purchases.filter((p) => p.status === 'ordered' || p.status === 'partial').length
    return buildNav({
      experience,
      simpleMode: state.settings.simpleMode,
      homeRetired: home.retired,
      customGroups: nav.prefs.groups,
      badges: settling ? { start: { value: home.steps - home.stepsDone, tone: 'brand', label: 'passos restantes' } } : {
        start: { value: home.steps - home.stepsDone, tone: 'brand', label: 'passos restantes' },
        orders: { value: q.pending.length, tone: 'brand', label: 'aguardando' },
        kitchen: { value: q.preparing.length, label: 'em preparo' },
        pickup: { value: q.ready.length, tone: 'success', label: 'prontos para retirar' },
        stock: { value: critical, tone: 'danger', label: 'abaixo do mínimo' },
        purchases: { value: incoming, label: 'a receber' },
        crm: { value: overdueTasks, tone: 'danger', label: 'tarefas atrasadas' },
        notifications: { value: unread, label: 'não lidas' },
      },
    })
  }, [state, crm, experience, home.retired, home.steps, home.stepsDone, settling, now, nav.prefs.groups])

  if (BARE_ROUTES.includes(pathname)) return <>{children}</>

  const sidebar = (variant: 'desktop' | 'sheet') => (
    <SmartSidebar
      variant={variant}
      header={<SidebarHeader variant={variant} />}
      groups={groups}
      pathname={pathname}
      collapsed={false}
      onCollapsedChange={() => {}}
      pinned={nav.prefs.pinned}
      onTogglePin={nav.togglePin}
      collapsedGroups={nav.prefs.collapsedGroups}
      onToggleGroup={nav.toggleGroup}
      onNavigate={() => setSheetOpen(false)}
      footer={<SidebarFooterSlot variant={variant} />}
    />
  )

  const hasOrders = experience.has('sales.orders')
  const canSell = experience.has('sales.pos')
  const q = operationalQueue(state)
  const homeHref = home.retired ? '/erp/dashboard' : '/erp'
  const fourthSlot = experience.has('food.kitchen')
    ? { id: 'kitchen', label: 'Cozinha', href: '/erp/kitchen', icon: <ChefHat aria-hidden="true" />, badge: settling ? 0 : q.preparing.length, active: pathname.startsWith('/erp/kitchen') }
    : experience.has('crm.relationships')
      ? { id: 'customers', label: 'Clientes', href: '/erp/customers', icon: <Users aria-hidden="true" />, active: pathname.startsWith('/erp/customers') }
      : { id: 'reports', label: 'Relatórios', href: '/erp/reports', icon: <BarChart3 aria-hidden="true" />, active: pathname.startsWith('/erp/reports') }
  const secondSlot = hasOrders
    ? { id: 'orders', label: 'Pedidos', href: '/erp/orders', icon: <Receipt aria-hidden="true" />, badge: settling ? 0 : q.pending.length, active: pathname === '/erp/orders' }
    : experience.has('stock.inventory')
      ? { id: 'stock', label: 'Estoque', href: '/erp/stock', icon: <Warehouse aria-hidden="true" />, active: pathname.startsWith('/erp/stock') }
      : { id: 'finance', label: 'Financeiro', href: '/erp/finance', icon: <Wallet aria-hidden="true" />, active: pathname.startsWith('/erp/finance') }
  const primaryHref = canSell ? '/erp/orders/new' : experience.has('catalog.products') ? '/erp/products/new' : '/erp/operations'

  return (
    <AssistantProvider>
      <SkipLink />
      <WorkspaceShell
        sidebarPinned={sidebarPinned}
        onSidebarPinnedChange={(p) => setChrome({ sidebar: p ? 'pinned' : 'smart' })}
        sidebarPresentation={sidebarPresentation}
        sidebarLocked={compactScreen}
        appRail={
          <AppRail
            apps={apps}
            side={chrome.appsSide}
            onSideChange={(appsSide) => setChrome({ appsSide })}
            mode={appsMode}
            // On compact screens the bar is always automático; the saved choice applies again on wide ones.
            onModeChange={compactScreen ? undefined : (m) => setChrome({ apps: m })}
          />
        }
        appRailSide={chrome.appsSide}
        appRailMode={appsMode}
        appRailInset={chrome.topbarSide === 'bottom' ? 64 : 0}
        sidebar={
          shellLook.sidebar === 'contrast' ? (
            // A dark-mode copy of the current theme, scoped to the menu: contrast in any theme/mode.
            <ThemeScope theme={mine.look.theme} mode="dark" density={mine.look.layout} className="h-full">
              {sidebar('desktop')}
            </ThemeScope>
          ) : (
            sidebar('desktop')
          )
        }
        topbar={<Topbar topbarMode={chrome.topbar} onTopbarModeChange={(m) => setChrome({ topbar: m })} topbarSide={chrome.topbarSide} onTopbarSideChange={(topbarSide) => setChrome({ topbarSide })} onOpenMenu={() => setSheetOpen(true)} onOpenPalette={() => setPaletteOpen(true)} onOpenShortcuts={() => setShortcutsOpen(true)} focus={focus} onToggleFocus={() => setFocus((f) => !f)} />}
        bottomNav={
          <MobileBottomNav
            items={[
              { id: 'home', label: home.retired ? 'Dashboard' : 'Início', href: homeHref, icon: home.retired ? <LayoutDashboard aria-hidden="true" /> : <Sparkles aria-hidden="true" />, active: pathname === homeHref },
              secondSlot,
              { id: 'sell', label: canSell ? 'Vender' : 'Criar', href: primaryHref, icon: <Plus aria-hidden="true" />, primary: true },
              fourthSlot,
              { id: 'menu', label: 'Menu', onClick: () => setSheetOpen(true), icon: <MenuIcon aria-hidden="true" /> },
            ]}
          />
        }
      >
        <SeedNotice />
        <div key={pathname} className="animate-page-in motion-reduce:animate-none">
          {children}
        </div>
      </WorkspaceShell>
      <NavSheet open={sheetOpen} onOpenChange={setSheetOpen}>
        {sidebar('sheet')}
      </NavSheet>
      <CommandMenu open={paletteOpen} onOpenChange={setPaletteOpen} onShortcuts={() => setShortcutsOpen(true)} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <TourLayer />
      <Suspense fallback={null}>
        <StoreStudioOverlay />
      </Suspense>
      <KeyboardNav />
      <SurfaceFx enabled={shellLook.fx === 'lively'} />
    </AssistantProvider>
  )
}

/** Header / footer read the dock state themselves: they render inside the desktop SidebarDock. */
function SidebarHeader({ variant }: { variant: 'desktop' | 'sheet' }) {
  const dock = useSidebarDock()
  const switcher = <CompanySwitcher collapsed={variant === 'desktop' && Boolean(dock?.rail)} />
  return variant === 'sheet' ? <div className="pr-10">{switcher}</div> : switcher
}

function SidebarFooterSlot({ variant }: { variant: 'desktop' | 'sheet' }) {
  const dock = useSidebarDock()
  return <SidebarFooter rail={variant === 'desktop' && Boolean(dock?.rail)} />
}

function SidebarFooter({ rail }: { rail: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <AddModuleLink rail={rail} />
      <StartProgress rail={rail} />
    </div>
  )
}

/** The system is never "finished": modules, apps and integrations can be added at any time. */
function AddModuleLink({ rail }: { rail: boolean }) {
  if (rail)
    return (
      <MzLink href="/erp/settings/modules" data-tour="nav-add-module" aria-label="Adicionar módulo" className="mx-auto flex size-9 items-center justify-center rounded-xl border border-dashed border-border-strong/50 text-muted-foreground transition-colors hover:text-foreground">
        <Plus className="size-4" aria-hidden="true" />
      </MzLink>
    )
  return (
    <MzLink
      href="/erp/settings/modules"
      data-tour="nav-add-module"
      className="flex items-center gap-2 rounded-xl border border-dashed border-border-strong/50 px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
    >
      <Plus className="size-4" aria-hidden="true" />
      Adicionar módulo
    </MzLink>
  )
}

function StartProgress({ rail }: { rail: boolean }) {
  const { home } = useExperience()
  if (home.retired) {
    return rail ? null : (
      <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
        Dados fictícios de demonstração. Nada aqui afeta pagamentos ou estoques reais.
      </p>
    )
  }
  if (rail)
    return (
      <MzLink href="/erp" className="mx-auto flex size-9 items-center justify-center rounded-xl bg-primary/25 text-xs font-bold tabular" aria-label={`Primeiros passos: ${home.stepsDone} de ${home.steps}`}>
        {Math.round(home.progress * 100)}
      </MzLink>
    )
  return (
    <MzLink href="/erp" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 transition-colors hover:border-foreground/30">
      <span className="flex items-center justify-between text-xs font-semibold">
        Primeiros passos
        <span className="tabular text-muted-foreground">
          {home.stepsDone}/{home.steps}
        </span>
      </span>
      <Progress value={home.progress * 100} label="Progresso dos primeiros passos" size="sm" />
    </MzLink>
  )
}
