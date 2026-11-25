'use client'

import { ChefHat, ClipboardList, FlaskConical, PackagePlus, Plus, Receipt, RefreshCw, SlidersHorizontal, Truck, Wallet, Warehouse } from 'lucide-react'
import { metricAvailable, sectionAvailable } from '@/domain/erp/dashboard'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { dayKey, fmtDate, fmtTime, fmtWeekday, greeting, integer, money, moneyCompact } from '@/formatters'
import { type PeriodStats, deltaPct, metricValue, orderTotalOf, periodRange, periodStats } from '@/mocks/selectors'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { DashboardPeriod, DashboardPrefs, ErpState, MetricId } from '@/mocks/types'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { AreaChart, ChartLegend, Sparkline } from '@matriz/blocks/charts'
import { Button, SegmentedControl, Tooltip } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { ProvenanceBadge, StatCard } from '@matriz/ui'
import { CustomizeDrawer } from './customize-drawer'
import { METRICS } from './metrics'
import { SmartInsights } from '@/screens/erp/ai/insights'
import { ActivityWidget, ChannelsWidget, FinanceWidget, InsightsWidget, QueueWidget, StockWidget, TopProductsWidget } from './widgets'

type Prefs = Omit<DashboardPrefs, 'customizedAt'>

const PERIODS: { value: DashboardPeriod; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
]

export function DashboardScreen() {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const now = useNow(60_000)
  const { snapshot, experience } = useExperience()
  const [preview, setPreview] = useState<Prefs | null>(null)
  const customizeOpen = params.get('personalizar') === '1'
  const setCustomize = (open: boolean) => router.replace(open ? `${pathname}?personalizar=1` : pathname, { scroll: false })

  const prefs: Prefs = preview ?? state.dashboard
  const range = periodRange(prefs.period, now)
  const cur = periodStats(state, range.keys, prefs.includeSimulations)
  const prev = periodStats(state, range.prevKeys, prefs.includeSimulations)
  const me = state.members.find((m) => m.id === state.currentMemberId)

  return (
    <PageLayout width="wide">
      <PageHeader
        title={`${greeting(now)}, ${me?.name.split(' ')[0] ?? ''}`}
        meta={
          <>
            <ProvenanceBadge kind="confirmed" />
            {prefs.includeSimulations ? <ProvenanceBadge kind="simulation" /> : null}
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <RefreshCw className="size-3" aria-hidden="true" />
              Atualizado às {fmtTime(new Date(now).toISOString())}
            </span>
          </>
        }
        actions={
          <>
            <SegmentedControl label="Período" value={prefs.period} onValueChange={(period) => (preview ? setPreview({ ...preview, period }) : actions.updateDashboard({ period }, false))} options={PERIODS} />
            <Button variant="secondary" icon={<SlidersHorizontal aria-hidden="true" />} onClick={() => setCustomize(true)}>
              Personalizar
            </Button>
          </>
        }
      />

      <QuickActions />

      {prefs.includeSimulations && cur.simulatedOrders > 0 && (
        <Callout tone="simulation" icon={<FlaskConical aria-hidden="true" />} title="Os números abaixo incluem simulações">
          {cur.simulatedOrders} venda(s) de demonstração, {money(cur.simulatedCents)}. Desligue em Personalizar para ver só o confirmado.
        </Callout>
      )}

      {/*
        Order follows the day: numbers at a glance → what needs someone now (queue, stock) → what
        to do next (suggestions) → trend and analysis. Grids use container queries, so the layout
        follows the content width (menu fixed or not), and items-start keeps natural heights
        instead of stretching cards into empty space.
      */}
      <div className="@container flex flex-col gap-6">
        <section aria-label="Métricas principais" className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-4">
          {prefs.kpis.map((id, idx) => (
            <KpiCard key={`${id}-${idx}`} id={id} state={state} cur={cur} prev={prev} compare={prefs.compare} period={prefs.period} highlight={idx === 0} />
          ))}
        </section>

        <TodayRow showQueue={prefs.sections.queue && sectionAvailable('queue', experience)} showStock={prefs.sections.stock && sectionAvailable('stock', experience)} />

        <SmartInsights />

        {prefs.sections.insights && <InsightsWidget stats={cur} />}

        <div className="grid items-start gap-6 @4xl:grid-cols-3">
          <div className={prefs.sections.activity ? '@4xl:col-span-2' : '@4xl:col-span-3'}>
            <MainChart state={state} prefs={prefs} cur={cur} prev={prev} now={now} />
          </div>
          {prefs.sections.activity && <ActivityWidget />}
        </div>

        <div className="grid items-start gap-6 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {prefs.sections.top_products && sectionAvailable('top_products', experience) && <TopProductsWidget stats={cur} />}
          {prefs.sections.channels && sectionAvailable('channels', experience) && <ChannelsWidget stats={cur} />}
          {prefs.sections.finance && sectionAvailable('finance', experience) && <FinanceWidget stats={cur} />}
        </div>
      </div>

      {customizeOpen && <CustomizeDrawer open onOpenChange={setCustomize} onPreview={setPreview} />}
    </PageLayout>
  )
}

/** "Agora": the live queue and stock alerts side by side; one spans the row when the other is off. */
function TodayRow({ showQueue, showStock }: { showQueue: boolean; showStock: boolean }) {
  if (!showQueue && !showStock) return null
  return (
    <section aria-label="Para agora" className="grid items-start gap-6 @4xl:grid-cols-3">
      {showQueue && (
        <div className={showStock ? '@4xl:col-span-2' : '@4xl:col-span-3'}>
          <QueueWidget />
        </div>
      )}
      {showStock && (
        <div className={showQueue ? undefined : '@4xl:col-span-3'}>
          <StockWidget />
        </div>
      )}
    </section>
  )
}

function QuickActions() {
  const { experience: x } = useExperience()
  const items = [
    x.has('sales.pos') && { href: '/erp/orders/new', label: x.profile.businessType === 'SERVICES' ? 'Novo atendimento' : 'Nova venda', icon: <Plus aria-hidden="true" />, primary: true },
    x.has('food.kitchen') && { href: '/erp/kitchen', label: 'Ver cozinha', icon: <ChefHat aria-hidden="true" /> },
    x.has('sales.orders') && { href: '/erp/orders', label: 'Abrir pedidos', icon: <Receipt aria-hidden="true" /> },
    x.has('catalog.products') && { href: '/erp/products/new', label: `Cadastrar ${x.vocabulary.item}`, icon: <PackagePlus aria-hidden="true" /> },
    x.has('stock.inventory') && { href: '/erp/stock?entrada=1', label: 'Registrar entrada', icon: <Warehouse aria-hidden="true" /> },
    x.has('stock.purchasing') && { href: '/erp/purchases?nova=1', label: 'Planejar compra', icon: <Truck aria-hidden="true" /> },
    x.has('finance.entries') && !x.has('sales.orders') && { href: '/erp/finance?novo=despesa', label: 'Lançar despesa', icon: <Wallet aria-hidden="true" /> },
    { href: '/erp/operations', label: 'Checklist do dia', icon: <ClipboardList aria-hidden="true" /> },
  ].filter(Boolean) as { href: string; label: string; icon: React.ReactNode; primary?: boolean }[]
  return (
    <nav aria-label="Ações rápidas" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar [mask-image:linear-gradient(to_right,black_88%,transparent)] xl:flex-wrap xl:overflow-visible xl:[mask-image:none]">
      {items.map((it) => (
        <MzLink
          key={it.href}
          href={it.href}
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-4',
            // From `sm` up the topbar already shows "Nova venda" as the dominant CTA; avoid a second primary.
            it.primary
              ? 'border-2 border-border-strong bg-primary font-semibold text-primary-foreground shadow-hard transition-transform hover:-translate-y-px motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:border sm:border-border sm:bg-card sm:text-foreground sm:shadow-elev-1 sm:hover:translate-y-0 sm:hover:border-foreground/30'
              : 'border border-border bg-card font-medium shadow-elev-1 transition-colors hover:border-foreground/30',
          )}
        >
          {it.icon}
          {it.label}
        </MzLink>
      ))}
    </nav>
  )
}

function metricSeries(id: MetricId, stats: PeriodStats): number[] | null {
  switch (id) {
    case 'sales_confirmed':
      return stats.byDay.map((d) => d.sales)
    case 'orders_count':
      return stats.byDay.map((d) => d.orders)
    case 'avg_ticket':
      return stats.byDay.map((d) => (d.orders ? d.sales / d.orders : 0))
    default:
      return null
  }
}

function KpiCard({ id, state, cur, prev, compare, period, highlight }: { id: MetricId; state: ErpState; cur: PeriodStats; prev: PeriodStats; compare: boolean; period: DashboardPeriod; highlight: boolean }) {
  const { experience } = useExperience()
  const def = METRICS[id]
  if (!metricAvailable(id, experience)) {
    return (
      <MzLink href="/erp/dashboard?personalizar=1" className="group rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring" aria-label={`${def.label}: indisponível na configuração atual. Trocar métrica`}>
        <StatCard
          label={def.label}
          icon={def.icon}
          value="—"
          provenance="unavailable"
          footer={<span>Módulo desativado · toque para trocar</span>}
          className="h-full border-dashed transition-transform group-hover:-translate-y-0.5"
        />
      </MzLink>
    )
  }
  const value = metricValue(id, state, cur)
  const prevValue = def.periodic ? metricValue(id, state, prev) : null
  const delta = compare && def.periodic && value !== null && prevValue !== null ? deltaPct(value, prevValue) : undefined
  const series = period !== 'today' ? metricSeries(id, cur) : null
  const attention = def.attentionWhenPositive && (value ?? 0) > 0
  return (
    <MzLink href={def.href} className="group rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring" aria-label={`${def.label}: ${value === null ? 'indisponível' : def.format(value)}. Abrir detalhes`}>
      <StatCard
        label={def.label}
        icon={def.icon}
        value={value === null ? '—' : def.format(value)}
        provenance={value === null ? 'unavailable' : def.provenance}
        delta={compare && def.periodic ? (delta ?? null) : undefined}
        invertDelta={def.invertDelta}
        tone={attention ? 'attention' : highlight ? 'ink' : 'default'}
        footer={!def.periodic ? <span>agora</span> : undefined}
        visual={series && series.some((v) => v > 0) ? <Sparkline values={series} color={highlight ? 'var(--primary-foreground)' : 'var(--chart-2)'} height={28} /> : undefined}
        className="h-full transition-transform group-hover:-translate-y-0.5"
      />
    </MzLink>
  )
}

function MainChart({ state, prefs, cur, prev, now }: { state: ErpState; prefs: Prefs; cur: PeriodStats; prev: PeriodStats; now: number }) {
  const metric = prefs.chart
  const label = metric === 'sales' ? 'Vendas confirmadas' : metric === 'orders' ? 'Pedidos' : 'Ticket médio'
  const fmt = metric === 'orders' ? integer : moneyCompact
  const pick = (s: { sales: number; orders: number }) => (metric === 'sales' ? s.sales : metric === 'orders' ? s.orders : s.orders ? s.sales / s.orders : 0)

  let labels: string[]
  let current: number[]
  let previous: number[]
  if (prefs.period === 'today') {
    const hours = Array.from({ length: 15 }, (_, i) => i + 7)
    const bucket = (key: string) => {
      const acc = hours.map(() => ({ sales: 0, orders: 0 }))
      for (const o of state.orders) {
        if (dayKey(o.createdAt) !== key || o.status === 'canceled' || (o.simulated && !prefs.includeSimulations) || o.payment.status === 'refunded') continue
        const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date(o.createdAt)))
        const idx = hours.indexOf(h)
        if (idx === -1) continue
        acc[idx].sales += orderTotalOf(o)
        acc[idx].orders += 1
      }
      return acc.map(pick)
    }
    labels = hours.map((h) => `${h}h`)
    current = bucket(dayKey(now))
    previous = bucket(dayKey(now - 86400_000))
  } else {
    labels = cur.byDay.map((d) => (prefs.period === '7d' ? fmtWeekday(`${d.key}T12:00:00-03:00`) : fmtDate(`${d.key}T12:00:00-03:00`)))
    current = cur.byDay.map(pick)
    previous = prev.byDay.map(pick)
  }
  const total = metric === 'sales' ? money(cur.salesCents) : metric === 'orders' ? integer(cur.orders) : money(cur.avgTicketCents)
  const series = [{ id: 'cur', label: prefs.period === 'today' ? 'Hoje' : 'Período atual', values: current, color: 'var(--chart-1)' }]
  if (prefs.compare) series.push({ id: 'prev', label: prefs.period === 'today' ? 'Ontem' : 'Período anterior', values: previous, color: 'var(--muted-foreground)', dashed: true } as (typeof series)[number])

  return (
    <Panel
      title={label}
      description={prefs.period === 'today' ? 'Por hora, hoje.' : `Por dia, ${prefs.period === '7d' ? 'últimos 7 dias' : 'últimos 30 dias'}.`}
      actions={
        <div className="flex flex-col items-end">
          <span className="tabular font-display text-2xl font-bold">{total}</span>
          <Tooltip content="Mesma base dos cartões e da lista de pedidos.">
            <span className="text-xs text-muted-foreground underline decoration-dotted underline-offset-2">total do período</span>
          </Tooltip>
        </div>
      }
    >
      <ChartLegend items={series.map((s) => ({ label: s.label, color: s.color ?? 'var(--chart-1)', dashed: 'dashed' in s ? Boolean(s.dashed) : false }))} className="mb-3" />
      <AreaChart labels={labels} series={series} height={240} format={fmt} ariaLabel={`${label} por ${prefs.period === 'today' ? 'hora' : 'dia'}`} />
    </Panel>
  )
}
