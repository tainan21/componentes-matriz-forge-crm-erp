'use client'

import { ArrowRight, CalendarClock, Lightbulb } from 'lucide-react'
import type { ReactNode } from 'react'
import { decimal, fmtDate, minutesSince, money, moneyCompact, qty, relative } from '@/formatters'
import { type PeriodStats, customerLabel, derive, operationalQueue } from '@/mocks/selectors'
import { useErp, useNow } from '@/mocks/store'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useExperience } from '@/screens/erp/shell/experience'
import type { Order } from '@/mocks/types'
import { Panel } from '@matriz/blocks'
import { DonutChart, RankedBars } from '@matriz/blocks/charts'
import { CHANNEL, ProductThumb, STOCK_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink } from '@matriz/react-utils'
import { CHART_COLORS } from '@matriz/tokens'
import { ProvenanceBadge, StockMeter } from '@matriz/ui'
import { buildInsights } from './insights'

function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <MzLink href={href} className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-sm font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </MzLink>
  )
}

/* ---------- Operational queue ---------- */

export function QueueWidget() {
  const { experience } = useExperience()
  const queueHref = experience.has('food.kitchen') ? '/erp/kitchen' : '/erp/orders'
  const readyHref = experience.has('fulfillment.pickup') ? '/erp/pickup' : '/erp/orders'
  const state = useErp()
  const now = useNow(30_000)
  const d = derive(state)
  const q = operationalQueue(state)
  const alertMin = state.settings.defaults.kitchenAlertMinutes
  // Tasks are owned by the CRM app: without it installed there is nothing to be late on.
  const crmTasks = useCrmMaybe()?.tasks ?? []
  const overdue = crmTasks.filter((t) => !t.done && Date.parse(t.dueAt) < now)
  const lanes: { id: string; label: string; orders: Order[]; href: string; tone: string }[] = [
    { id: 'pending', label: 'Aguardando', orders: q.pending, href: queueHref, tone: 'bg-warning' },
    { id: 'preparing', label: 'Em preparo', orders: q.preparing, href: queueHref, tone: 'bg-primary' },
    { id: 'ready', label: experience.has('fulfillment.pickup') ? 'Prontos para retirar' : 'Prontos', orders: q.ready, href: readyHref, tone: 'bg-success' },
  ]
  return (
    <Panel title="Fila operacional" description="O que precisa de alguém agora." actions={<PanelLink href={queueHref}>{experience.has('food.kitchen') ? 'Cozinha' : 'Pedidos'}</PanelLink>} className="@container">
      <div className="grid gap-3 @3xl:grid-cols-3">
        {lanes.map((lane) => (
          <div key={lane.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-sunken/70 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className={cn('size-2 rounded-full', lane.tone)} aria-hidden="true" />
                {lane.label}
              </span>
              <span className="tabular font-display text-xl font-bold">{lane.orders.length}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {lane.orders.slice(0, 3).map((o) => {
                const mins = minutesSince(o.createdAt, now)
                const late = lane.id !== 'ready' && mins >= alertMin
                return (
                  <li key={o.id}>
                    <OrderChip order={o} label={customerLabel(o, d)} minutes={mins} late={late} />
                  </li>
                )
              })}
              {lane.orders.length === 0 && <li className="py-3 text-center text-xs text-muted-foreground">Nada por aqui.</li>}
              {lane.orders.length > 3 && <li className="text-center text-xs text-muted-foreground">+{lane.orders.length - 3} na fila</li>}
            </ul>
          </div>
        ))}
      </div>
      {overdue.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/6 px-3 py-2 text-sm">
          <CalendarClock className="size-4 text-destructive" aria-hidden="true" />
          <span className="font-medium">{overdue.length} tarefa(s) de relacionamento atrasada(s)</span>
          <span className="text-muted-foreground">· {overdue[0].title}</span>
          <span className="ml-auto">
            <PanelLink href="/erp/crm">Ver tarefas</PanelLink>
          </span>
        </div>
      )}
    </Panel>
  )
}

function OrderChip({ order, label, minutes, late }: { order: Order; label: string; minutes: number; late: boolean }) {
  return (
    <MzLink href={`/erp/orders/${order.id}`} className={cn('flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-sm transition-colors hover:border-foreground/30', late ? 'border-destructive/50' : 'border-border')}>
      <span className="tabular font-semibold">#{order.number}</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{label}</span>
      <span className={cn('tabular text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{minutes} min</span>
    </MzLink>
  )
}

/* ---------- Stock alerts ---------- */

export function StockWidget() {
  const state = useErp()
  const d = derive(state)
  const critical = d.ingredients
    .filter((i) => i.status !== 'ok')
    .sort((a, b) => (a.status === b.status ? a.balance / a.minimum - b.balance / b.minimum : a.status === 'out' ? -1 : 1))
  return (
    <Panel title="Alertas de estoque" description="Abaixo do limite que você definiu para cada ingrediente." actions={<PanelLink href="/erp/stock">Estoque</PanelLink>}>
      {critical.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Tudo acima do limite. Bom trabalho.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {critical.slice(0, 5).map((i) => {
            const suggestion = Math.max(0, i.minimum * 2 - i.balance - i.incoming)
            return (
              <li key={i.id} className="flex flex-col gap-2 py-3 first:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <MzLink href={`/erp/stock/${i.id}`} className="min-w-0 truncate text-sm font-medium hover:underline">
                    {i.name}
                  </MzLink>
                  <VocabBadge meta={STOCK_STATUS[i.status]} />
                </div>
                <StockMeter value={i.balance} min={i.minimum} max={i.minimum * 2.5} label={`${i.name}: ${qty(i.balance, i.unit)} de mínimo ${qty(i.minimum, i.unit)}`} />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="tabular">
                    {qty(i.balance, i.unit)} · mínimo {qty(i.minimum, i.unit)}
                    {i.incoming > 0 && ` · ${qty(i.incoming, i.unit)} a caminho`}
                  </span>
                  {suggestion > 0 ? (
                    <MzLink href={`/erp/stock/${i.id}/purchase`} className="font-semibold text-foreground underline-offset-4 hover:underline">
                      Repor {qty(Math.ceil(suggestion), i.unit)}
                    </MzLink>
                  ) : (
                    <span>Reposição já a caminho</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {critical.length > 0 && <p className="mt-3 text-[11px] text-muted-foreground">Sugestão = 2× o limite − saldo − a caminho. Estimativa para planejar, não uma compra automática.</p>}
    </Panel>
  )
}

/* ---------- Top products ---------- */

export function TopProductsWidget({ stats }: { stats: PeriodStats }) {
  const state = useErp()
  const d = derive(state)
  const cats = new Map(state.categories.map((c) => [c.id, c]))
  const items = stats.topProducts.slice(0, 6).map((t) => {
    const p = d.productById.get(t.productId)
    return {
      id: t.productId,
      label: (
        <span className="flex min-w-0 items-center gap-2">
          <ProductThumb name={p?.name ?? '?'} image={p?.image} color={cats.get(p?.categoryId ?? '')?.color} size="sm" />
          <span className="min-w-0 truncate" title={p?.name}>
            {p?.name ?? 'Produto removido'}
          </span>
        </span>
      ),
      sublabel: `${decimal(t.quantity)} vendidos`,
      value: t.revenue,
    }
  })
  return (
    <Panel title="Mais vendidos" description="Por receita confirmada no período." actions={<PanelLink href="/erp/reports">Relatórios</PanelLink>}>
      {items.length ? <RankedBars items={items} format={moneyCompact} ariaLabel="Produtos mais vendidos por receita" /> : <p className="py-6 text-center text-sm text-muted-foreground">Sem vendas no período.</p>}
    </Panel>
  )
}

/* ---------- Channels ---------- */

export function ChannelsWidget({ stats }: { stats: PeriodStats }) {
  const segments = Object.entries(stats.byChannel)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v], idx) => ({ id: k, label: CHANNEL[k] ?? k, value: v, color: CHART_COLORS[idx % CHART_COLORS.length] }))
  return (
    <Panel title="Canais" description="De onde veio o faturamento confirmado.">
      {segments.length ? (
        <DonutChart
          segments={segments}
          ariaLabel="Vendas por canal"
          format={moneyCompact}
          center={
            <span className="flex flex-col items-center">
              <span className="tabular font-display text-base font-bold">{moneyCompact(stats.salesCents)}</span>
              <span className="text-[11px] text-muted-foreground">total</span>
            </span>
          }
        />
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">Sem vendas no período.</p>
      )}
    </Panel>
  )
}

/* ---------- Finance ---------- */

export function FinanceWidget({ stats }: { stats: PeriodStats }) {
  const now = useNow()
  const state = useErp()
  const upcoming = state.finance
    .filter((f) => f.kind === 'expense' && (f.status === 'scheduled' || f.status === 'pending') && f.dueDate && Date.parse(f.dueDate) - now < 7 * 86400_000)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
  const result = stats.receiptsCents - stats.expensesCents
  return (
    <Panel title="Resumo financeiro" description="Lançamentos confirmados no período. Não é saldo bancário." actions={<PanelLink href="/erp/finance">Financeiro</PanelLink>}>
      {/* Stacked rows: three money values side by side overflowed narrow cards ("R$ 1.351,30R$ 2.628,20"). */}
      <dl className="flex flex-col divide-y divide-border rounded-xl border border-border">
        <div className="flex items-baseline justify-between gap-3 px-3 py-2">
          <dt className="text-sm text-muted-foreground">Entradas</dt>
          <dd className="tabular font-semibold text-success">{moneyCompact(stats.receiptsCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 px-3 py-2">
          <dt className="text-sm text-muted-foreground">Saídas</dt>
          <dd className="tabular font-semibold text-destructive">−{moneyCompact(stats.expensesCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 bg-sunken/60 px-3 py-2.5">
          <dt className="text-sm font-medium">Resultado</dt>
          <dd className={cn('tabular font-display text-lg font-bold', result < 0 && 'text-destructive')}>{moneyCompact(result)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">A vencer em 7 dias</p>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma conta agendada.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {upcoming.slice(0, 4).map((f) => (
              <li key={f.id} className="flex items-center gap-2 text-sm">
                <span className="tabular w-12 shrink-0 text-xs text-muted-foreground">{fmtDate(f.dueDate!)}</span>
                <span className="min-w-0 flex-1 truncate">{f.description}</span>
                <span className="tabular font-medium">{money(f.amountCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

/* ---------- Activity ---------- */

export function ActivityWidget() {
  const state = useErp()
  const d = derive(state)
  return (
    <Panel title="Atividade recente" description="A partir do registro de auditoria." actions={<PanelLink href="/erp/settings/audit">Auditoria</PanelLink>}>
      <ul className="flex flex-col gap-3">
        {state.audit.slice(0, 6).map((a) => (
          <li key={a.id} className="flex gap-3 text-sm">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-foreground/40" aria-hidden="true" />
            <span className="min-w-0 flex-1 leading-snug">
              <span className="font-medium">{d.memberName.get(a.actorId) ?? 'Sistema'}</span> <span className="text-muted-foreground">{a.action.toLowerCase()}</span> <span className="font-medium">{a.entity.label}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{relative(a.at)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/* ---------- Insights ---------- */

export function InsightsWidget({ stats }: { stats: PeriodStats }) {
  const state = useErp()
  const insights = buildInsights(state, stats)
  if (insights.length === 0) return null
  const toneCls = { warning: 'border-warning/40', info: 'border-info/30', success: 'border-success/35', danger: 'border-destructive/45' }
  return (
    <section aria-labelledby="insights-title" className="@container flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Lightbulb className="size-4" aria-hidden="true" />
        <h2 id="insights-title" className="font-display text-base font-semibold tracking-tight">
          Sugestões para hoje
        </h2>
        <ProvenanceBadge kind="estimate" />
      </div>
      <ul className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
        {insights.map((i) => (
          <li key={i.id} className={cn('relative flex flex-col gap-2 rounded-2xl border-l-4 border-y border-r border-y-border border-r-border bg-card p-4 shadow-elev-1', toneCls[i.tone])}>
            <p className="text-sm font-semibold leading-snug">{i.title}</p>
            <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{i.body}</p>
            <MzLink href={i.href} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline">
              {i.cta}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </MzLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
