'use client'

import { ArrowLeftRight, Boxes, CheckSquare, Handshake, LayoutDashboard, Menu as MenuIcon, Sparkles, Users } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useMemo, useState } from 'react'
import { crmMetrics, pendingEvents } from '@/domain/crm/pipeline'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useErp, useNow } from '@/mocks/store'
import { useChrome } from '@/screens/suite/appearance'
import { useExperience } from '@/screens/suite/experience'
import { SuiteShell } from '@/screens/suite/suite-shell'
import { AccountMenu, AppSwitcherPopover, MobileAppItems, ThemeToggle } from '@/screens/suite/topbar-kit'
import { Breadcrumbs, type Crumb } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { MzLink, useMediaQuery } from '@matriz/react-utils'
import { type SidebarNavGroup, SmartTopBar, type TopBarSide } from '@matriz/shells'

const SECTIONS = [
  { href: '/crm/pipeline', label: 'Funil' },
  { href: '/crm/tasks', label: 'Tarefas' },
  { href: '/crm/customers', label: 'Clientes' },
] as const

/**
 * SeuMei CRM inside the SeuMei shell: same frame, apps bar, account menu and chrome preferences
 * as the ERP (SuiteShell), with its own menu, top bar and bottom nav. The CRM is a separate
 * product: it is not nested in the ERP layout and owns only the funnel, tasks and interactions.
 */
export function CrmShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const crm = useCrmMaybe()
  const now = useNow(60_000)
  const overdue = crm ? crmMetrics(crm, now).overdueTasks : 0
  const groups = useMemo<SidebarNavGroup[]>(
    () => [
      {
        id: 'crm',
        label: 'Relacionamento',
        items: [
          { id: 'crm-home', label: 'Painel', href: '/crm', exact: true, icon: <LayoutDashboard aria-hidden="true" /> },
          { id: 'crm-pipeline', label: 'Funil', href: '/crm/pipeline', icon: <Handshake aria-hidden="true" />, keywords: 'oportunidades negócios vendas' },
          { id: 'crm-tasks', label: 'Tarefas', href: '/crm/tasks', icon: <CheckSquare aria-hidden="true" />, badge: overdue || undefined, badgeTone: 'danger', badgeLabel: 'atrasadas', keywords: 'lembretes follow-up' },
          { id: 'crm-customers', label: 'Clientes', href: '/crm/customers', icon: <Users aria-hidden="true" />, keywords: 'contatos histórico' },
        ],
      },
      {
        // Cross-app shortcuts: the master record lives in the ERP; the CRM only links to it.
        id: 'crm-erp',
        label: 'No ERP',
        items: [
          { id: 'crm-erp-customers', label: 'Cadastro de clientes', href: '/erp/customers', icon: <Boxes aria-hidden="true" />, keywords: 'erp cadastro mestre' },
          { id: 'crm-erp-moments', label: 'Momentos dos clientes', href: '/erp/crm', icon: <Sparkles aria-hidden="true" />, keywords: 'erp reativação' },
        ],
      },
    ],
    [overdue],
  )
  const on = (href: string, exact = false) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`))

  return (
    <SuiteShell
      app="crm"
      groups={groups}
      sheetLabel="Menu do CRM"
      sidebarFooter={(rail) => <ErpLinkCard rail={rail} />}
      topbar={({ openMenu }) => <CrmTopbar onOpenMenu={openMenu} />}
      bottomNav={({ openMenu }) => [
        { id: 'crm-home', label: 'Painel', href: '/crm', icon: <LayoutDashboard aria-hidden="true" />, active: on('/crm', true) },
        { id: 'crm-pipeline', label: 'Funil', href: '/crm/pipeline', icon: <Handshake aria-hidden="true" />, active: on('/crm/pipeline') },
        { id: 'crm-tasks', label: 'Tarefas', href: '/crm/tasks', icon: <CheckSquare aria-hidden="true" />, badge: overdue, active: on('/crm/tasks') },
        { id: 'crm-customers', label: 'Clientes', href: '/crm/customers', icon: <Users aria-hidden="true" />, active: on('/crm/customers') },
        { id: 'menu', label: 'Menu', onClick: openMenu, icon: <MenuIcon aria-hidden="true" /> },
      ]}
    >
      <div key={pathname} className="animate-page-in motion-reduce:animate-none">
        {children}
      </div>
    </SuiteShell>
  )
}

function CrmTopbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname()
  const state = useErp()
  const { snapshot } = useExperience()
  const { chrome } = useChrome()
  const [appsOpen, setAppsOpen] = useState(false)
  const desktop = useMediaQuery('(min-width: 768px)')
  const side: TopBarSide = chrome.topbarSide === 'bottom' && desktop ? 'bottom' : 'top'

  const crumbs: Crumb[] = []
  const section = SECTIONS.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))
  if (section) {
    const rest = pathname.slice(section.href.length + 1)
    crumbs.push({ label: section.label, href: rest ? section.href : undefined })
    if (rest) crumbs.push({ label: state.customers.find((c) => c.id === rest)?.name ?? 'Detalhe' })
  }

  return (
    <SmartTopBar
      pinned={chrome.topbar === 'pinned'}
      holdOpen={appsOpen}
      side={side}
      leading={
        <>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenMenu} aria-label="Abrir menu">
            <MenuIcon aria-hidden="true" />
          </Button>
          <MzLink href="/crm" className="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 font-display text-sm font-bold tracking-tight hover:bg-accent">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">
              <Handshake className="size-3.5" />
            </span>
            <span className="hidden sm:inline">SeuMei CRM</span>
          </MzLink>
          <Breadcrumbs items={crumbs} />
          <Badge tone="simulation" className="hidden lg:inline-flex">
            Demonstrativo
          </Badge>
        </>
      }
      trailing={
        <>
          <MzLink href="/erp" className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex">
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Ir para o ERP
          </MzLink>
          <div className="hidden md:contents">
            <ThemeToggle side={side} />
            <AppSwitcherPopover current="crm" open={appsOpen} onOpenChange={setAppsOpen} side={side} />
          </div>
          <AccountMenu
            dataTour="crm-account"
            quickItems={(close) => <MobileAppItems current="crm" close={close} />}
            companyName={snapshot.company.name}
            memberName={state.members.find((m) => m.id === state.currentMemberId)?.name}
          />
        </>
      }
    />
  )
}

/**
 * Integration health at a glance: the CRM reads customers from the ERP and delivers its events to
 * it (idempotent outbox). Shows the real state of the bridge, never a decorative "connected".
 */
function ErpLinkCard({ rail }: { rail: boolean }) {
  const crm = useCrmMaybe()
  const state = useErp()
  const pending = crm ? pendingEvents(crm).length : 0
  const delivered = crm ? crm.outbox.length - pending : 0
  const customers = state.customers.length
  if (rail)
    return (
      <MzLink href="/erp" aria-label={`Ir para o ERP. ${pending ? `${pending} evento(s) na fila` : 'Tudo sincronizado'}`} className="relative mx-auto flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-foreground">
        <Boxes className="size-4" aria-hidden="true" />
        <span className={`absolute right-1 top-1 size-1.5 rounded-full ${pending ? 'bg-warning' : 'bg-success'}`} aria-hidden="true" />
      </MzLink>
    )
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
      <p className="flex items-center justify-between gap-2 font-semibold">
        Ligado ao SeuMei ERP
        <span className={`size-2 rounded-full ${pending ? 'bg-warning' : 'bg-success'}`} aria-hidden="true" />
      </p>
      <ul className="flex flex-col gap-1 text-muted-foreground">
        <li>{`${customers} cliente${customers === 1 ? '' : 's'} lido${customers === 1 ? '' : 's'} do cadastro do ERP`}</li>
        <li>{pending ? `${pending} evento(s) aguardando o ERP` : `${delivered} evento(s) entregues ao ERP`}</li>
      </ul>
      <MzLink href="/erp" className="font-semibold text-foreground underline-offset-4 hover:underline">
        Abrir o ERP
      </MzLink>
    </div>
  )
}

export function CrmNotInstalled() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-muted" aria-hidden="true">
        <Handshake className="size-7" />
      </span>
      <h1 className="text-balance font-display text-3xl font-bold tracking-tight">O SeuMei CRM ainda não está instalado</h1>
      <p className="text-pretty leading-relaxed text-muted-foreground">
        Funil de oportunidades, tarefas e histórico de conversas com cada cliente. É um app à parte, com plano próprio, e lê os clientes do seu ERP: nada é cadastrado duas vezes.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <MzLink href="/erp/settings/apps" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Instalar em Aplicativos
        </MzLink>
        <MzLink href="/erp" className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-accent">
          Voltar ao ERP
        </MzLink>
      </div>
    </main>
  )
}
