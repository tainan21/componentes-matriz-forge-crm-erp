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
import { MzLink, useHotkey, useNow } from '@matriz/react-utils'
import { useChrome, useShellLook } from '@/screens/suite/appearance'
import { CommandMenu } from './command-menu'
import { isSettlingIn } from '@/domain/experience/home'
import { useExperience } from '@/screens/suite/experience'
import { useNavPrefs } from '@/screens/suite/nav-prefs'
import { SuiteShell } from '@/screens/suite/suite-shell'
import { buildNav } from './nav'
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
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { look: shellLook } = useShellLook()
  const { chrome, set: setChrome } = useChrome()
  const nav = useNavPrefs()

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
      <SuiteShell
        app="erp"
        groups={groups}
        sidebarFooter={(rail) => <SidebarFooter rail={rail} />}
        topbar={({ openMenu }) => (
          <Topbar topbarMode={chrome.topbar} onTopbarModeChange={(m) => setChrome({ topbar: m })} topbarSide={chrome.topbarSide} onTopbarSideChange={(topbarSide) => setChrome({ topbarSide })} onOpenMenu={openMenu} onOpenPalette={() => setPaletteOpen(true)} onOpenShortcuts={() => setShortcutsOpen(true)} focus={focus} onToggleFocus={() => setFocus((f) => !f)} />
        )}
        bottomNav={({ openMenu }) => [
          { id: 'home', label: home.retired ? 'Dashboard' : 'Início', href: homeHref, icon: home.retired ? <LayoutDashboard aria-hidden="true" /> : <Sparkles aria-hidden="true" />, active: pathname === homeHref },
          secondSlot,
          { id: 'sell', label: canSell ? 'Vender' : 'Criar', href: primaryHref, icon: <Plus aria-hidden="true" />, primary: true },
          fourthSlot,
          { id: 'menu', label: 'Menu', onClick: openMenu, icon: <MenuIcon aria-hidden="true" /> },
        ]}
      >
        <SeedNotice />
        <div key={pathname} className="animate-page-in motion-reduce:animate-none">
          {children}
        </div>
      </SuiteShell>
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
