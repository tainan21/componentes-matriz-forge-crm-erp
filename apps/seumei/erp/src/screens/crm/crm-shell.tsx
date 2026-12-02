'use client'

import { ArrowLeftRight, Boxes, Handshake, Menu as MenuIcon, MessageCircle, Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { CRM_EXPERIENCE_META, CRM_NAV, CRM_SECTION_TITLE, type CrmExperience, type CrmNavBadge, type CrmNavItem, type CrmNavSection, bottomNavItems, crmHome, crmNavLabel, isCrmNavActive, railSplit, visibleNav } from '@/domain/crm/experience'
import { crmMetrics, pendingEvents } from '@/domain/crm/pipeline'
import { unreadConversations } from '@/domain/crm/conversations'
import { ticketsAtRisk } from '@/domain/crm/support'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useErp, useNow } from '@/mocks/store'
import { useChrome } from '@/screens/suite/appearance'
import { useCrmIdentity } from '@/screens/suite/crm-identity'
import { CRM_NAV_ICON } from '@/screens/suite/crm-nav-icons'
import { useExperience } from '@/screens/suite/experience'
import { NotificationsBell } from '@/screens/suite/notifications-bell'
import { QuickCreateMenu } from '@/screens/suite/quick-create'
import { SuiteShell } from '@/screens/suite/suite-shell'
import { CompositionIndicator } from '@/screens/suite/composition-indicator'
import { AccountMenu, AppSwitcherPopover, MobileAppItems, ThemeToggle } from '@/screens/suite/topbar-kit'
import { Breadcrumbs, type Crumb } from '@matriz/blocks'
import { Badge, Button, Kbd } from '@matriz/primitives'
import { cn, MzLink, useHotkey, useMediaQuery } from '@matriz/react-utils'
import { ExperienceRail, type SidebarNavGroup, SmartTopBar, type TopBarSide } from '@matriz/shells'
import { CrmCommandMenu } from './crm-command-menu'

const SECTION_ORDER: CrmNavSection[] = ['operacao', 'crescimento', 'plataforma']

const BADGE_LABEL: Record<CrmNavBadge, string> = { tasks: 'atrasadas', inbox: 'não lidas', tickets: 'perto do prazo' }
const badgeLabelOf = (i: CrmNavItem) => (i.badge ? BADGE_LABEL[i.badge] : '')

function useBadges(): Record<CrmNavBadge, number> {
  const crm = useCrmMaybe()
  const now = useNow(60_000)
  return { tasks: crm ? crmMetrics(crm, now).overdueTasks : 0, inbox: crm ? unreadConversations(crm) : 0, tickets: crm ? ticketsAtRisk(crm, now).length : 0 }
}

/**
 * SeuMei CRM inside the SeuMei shell. One route set, two presentations chosen per person:
 * Padrão (full grouped menu) and WhatsApp (compact ExperienceRail, WhatsApp vocabulary, locked
 * wppcrm look). Both list exactly the same destinations for the same role; only labels, order and
 * presentation change. ERP-owned areas (campaigns, master record, channels) are links, never copies.
 */
export function CrmShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { role, experience } = useCrmIdentity()
  const badges = useBadges()
  const [paletteOpen, setPaletteOpen] = useState(false)
  useHotkey('k', () => setPaletteOpen((o) => !o), { mod: true, allowInFields: true })

  // Lets CSS and tests know which presentation is on, without affecting any behavior.
  useEffect(() => {
    const root = document.documentElement
    root.dataset.experience = experience
    return () => {
      delete root.dataset.experience
    }
  }, [experience])

  const items = visibleNav(role)
  const badgeOf = (i: CrmNavItem) => (i.badge ? badges[i.badge] : 0)

  const groups = useMemo<SidebarNavGroup[]>(
    () =>
      SECTION_ORDER.map((section) => ({
        id: `crm-${section}`,
        label: CRM_SECTION_TITLE[section][experience],
        items: items
          .filter((i) => i.section === section)
          .map((i) => ({
            id: i.id,
            label: crmNavLabel(i, experience),
            href: i.href,
            exact: i.exact,
            icon: CRM_NAV_ICON[i.icon],
            keywords: i.keywords,
            badge: badgeOf(i) || undefined,
            badgeTone: 'danger' as const,
            badgeLabel: badgeLabelOf(i),
          })),
      })).filter((g) => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [role, experience, badges.tasks, badges.inbox, badges.tickets],
  )

  const split = railSplit(role)
  const toRail = (i: CrmNavItem) => ({ id: i.id, label: crmNavLabel(i, experience), href: i.href, icon: CRM_NAV_ICON[i.icon], active: isCrmNavActive(i, pathname), badge: badgeOf(i), badgeLabel: badgeLabelOf(i) })
  const rail =
    experience === 'whatsapp' ? (
      <ExperienceRail
        label="Menu do CRM"
        items={split.primary.map(toRail)}
        more={split.more.map(toRail)}
        header={<RailBrand />}
        footer={<ErpLinkCard rail />}
      />
    ) : undefined

  return (
    <>
      <SuiteShell
        app="crm"
        groups={groups}
        rail={rail}
        sheetLabel="Menu do CRM"
        sidebarFooter={(r) => <ErpLinkCard rail={r} />}
        topbar={({ openMenu }) => <CrmTopbar onOpenMenu={openMenu} onOpenPalette={() => setPaletteOpen(true)} />}
        bottomNav={({ openMenu }) => [
          ...bottomNavItems(role, experience).map((i) => ({ id: i.id, label: crmNavLabel(i, experience), href: i.href, icon: CRM_NAV_ICON[i.icon], active: isCrmNavActive(i, pathname), badge: badgeOf(i) })),
          { id: 'menu', label: 'Menu', onClick: openMenu, icon: <MenuIcon aria-hidden="true" /> },
        ]}
      >
        <div key={pathname} data-experience={experience} className="animate-page-in motion-reduce:animate-none">
          {children}
        </div>
      </SuiteShell>
      <CrmCommandMenu open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  )
}

function RailBrand() {
  const { role, experience } = useCrmIdentity()
  return (
    <MzLink href={crmHome(experience, role)} aria-label="Início do SeuMei CRM" className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <MessageCircle className="size-5" aria-hidden="true" />
    </MzLink>
  )
}

/** Personal switch between the two presentations. Same routes, same data. */
export function ExperienceSwitch({ className }: { className?: string }) {
  const { experience, setExperience } = useCrmIdentity()
  return (
    <div role="radiogroup" aria-label="Experiência do CRM" className={cn('inline-flex h-9 items-center gap-0.5 rounded-xl border border-border bg-card p-0.5', className)}>
      {(['matriz', 'whatsapp'] as CrmExperience[]).map((x) => (
        <button
          key={x}
          type="button"
          role="radio"
          aria-checked={experience === x}
          onClick={() => setExperience(x)}
          className={cn(
            'h-full rounded-lg px-2.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
            experience === x ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {CRM_EXPERIENCE_META[x].name}
        </button>
      ))}
    </div>
  )
}

function CrmTopbar({ onOpenMenu, onOpenPalette }: { onOpenMenu: () => void; onOpenPalette: () => void }) {
  const pathname = usePathname()
  const state = useErp()
  const crm = useCrmMaybe()
  const { snapshot } = useExperience()
  const { role, experience } = useCrmIdentity()
  const { chrome } = useChrome()
  const [appsOpen, setAppsOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const desktop = useMediaQuery('(min-width: 768px)')
  const side: TopBarSide = chrome.topbarSide === 'bottom' && desktop ? 'bottom' : 'top'

  const crumbs: Crumb[] = []
  const section = CRM_NAV.find((i) => i.owner === 'crm' && !i.exact && (pathname === i.href || pathname.startsWith(`${i.href}/`)))
  if (section) {
    const rest = pathname.slice(section.href.length + 1)
    crumbs.push({ label: crmNavLabel(section, experience), href: rest ? section.href : undefined })
    const customerId = section.id === 'crm-inbox' ? crm?.conversations?.find((c) => c.id === rest)?.customerId : rest
    const ticket = section.id === 'crm-support' ? crm?.tickets?.find((t) => t.id === rest) : undefined
    const detail = section.id === 'crm-leads' ? crm?.leads?.find((l) => l.id === rest)?.name : ticket ? `#${ticket.number}` : state.customers.find((c) => c.id === customerId)?.name
    if (rest) crumbs.push({ label: detail ?? 'Detalhe' })
  }

  return (
    <SmartTopBar
      pinned={chrome.topbar === 'pinned'}
      holdOpen={appsOpen || notifOpen}
      side={side}
      leading={
        <>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenMenu} aria-label="Abrir menu">
            <MenuIcon aria-hidden="true" />
          </Button>
          <MzLink href={crmHome(experience, role)} className={cn('flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 font-display text-sm font-bold tracking-tight hover:bg-accent', experience === 'whatsapp' && 'md:hidden')}>
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">
              {experience === 'whatsapp' ? <MessageCircle className="size-3.5" /> : <Handshake className="size-3.5" />}
            </span>
            <span className="hidden sm:inline">SeuMei CRM</span>
          </MzLink>
          <Breadcrumbs items={crumbs} />
          <Badge tone="simulation" className="hidden xl:inline-flex">
            Demonstrativo
          </Badge>
        </>
      }
      center={
        <button
          type="button"
          onClick={onOpenPalette}
          aria-keyshortcuts="Control+K Meta+K"
          className="flex h-9 w-full min-w-0 max-w-sm items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm text-muted-foreground shadow-elev-1 outline-none transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">Buscar no ERP e no CRM…</span>
          <Kbd>⌘K</Kbd>
        </button>
      }
      trailing={
        <>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenPalette} aria-label="Buscar">
            <Search aria-hidden="true" />
          </Button>
          <QuickCreateMenu current="crm" className="mr-1 hidden sm:inline-flex" />
          <ExperienceSwitch className="hidden lg:inline-flex" />
          <MzLink href="/erp" className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground 2xl:inline-flex">
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Ir para o ERP
          </MzLink>
          <CompositionIndicator />
          <div className="hidden md:contents">
            <ThemeToggle side={side} />
            <AppSwitcherPopover current="crm" open={appsOpen} onOpenChange={setAppsOpen} side={side} />
          </div>
          <NotificationsBell open={notifOpen} onOpenChange={setNotifOpen} />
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
