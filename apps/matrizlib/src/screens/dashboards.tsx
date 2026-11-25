'use client'

import { AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarDays, ChefHat, Clock, Download, PackageCheck, Plus, Receipt, ShoppingBag, Timer, TrendingUp, Truck, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Callout } from '@matriz/blocks'
import { AreaChart, BarChart, ChartLegend, DonutChart, Heatmap, RankedBars, Sparkline } from '@matriz/blocks/charts'
import { Avatar, Badge, Button, Progress, SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { DataList, ProvenanceBadge, StatCard, StatusBadge, StockMeter, Timeline, TrendDelta } from '@matriz/ui'
import { brl, brlCompact, CHANNELS, COSTS, DAILY_ORDERS, HEAT_ROWS, HEAT_VALUES, MONTHS, REVENUE, REVENUE_PREV, TOP_ITEMS, WEEK } from '../lab/fixtures'

const kpiGrid = 'grid grid-cols-1 gap-3 @md:grid-cols-2 @4xl:grid-cols-4'

export function ScreenHeader({ eyebrow, title, actions }: { eyebrow: string; title: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">{eyebrow}</span>
        <h2 className="text-balance font-display text-2xl @2xl:text-3xl">{title}</h2>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Block({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section data-surface="panel" className={cn('flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-elev-1 @2xl:p-5', className)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

/* =========================== Executivo =========================== */

export function ExecutiveDashboard() {
  const [period, setPeriod] = useState<'7d' | '30d' | '12m'>('12m')
  return (
    <div className="flex flex-col gap-5 p-4 @2xl:p-8">
      <ScreenHeader
        eyebrow="Sexta, 14 de novembro"
        title="Bom dia, Helena. O mês está acima da meta."
        actions={
          <>
            <SegmentedControl label="Período" size="sm" value={period} onValueChange={setPeriod} options={[{ value: '7d', label: '7 dias' }, { value: '30d', label: '30 dias' }, { value: '12m', label: '12 meses' }]} />
            <Button size="sm" variant="secondary" icon={<Download aria-hidden="true" />}>Relatório</Button>
          </>
        }
      />
      <div className={kpiGrid}>
        <StatCard label="Receita" value={brl(16900)} delta={12.4} provenance="confirmed" icon={<TrendingUp aria-hidden="true" />} visual={<Sparkline values={REVENUE} ariaLabel="Tendência da receita" />} />
        <StatCard label="Pedidos" value="412" delta={8.2} icon={<ShoppingBag aria-hidden="true" />} visual={<Sparkline values={DAILY_ORDERS} color="var(--chart-3)" ariaLabel="Pedidos por dia" />} />
        <StatCard label="Ticket médio" value={brl(41)} delta={-2.1} icon={<Receipt aria-hidden="true" />} />
        <StatCard tone="ink" label="Lucro estimado" value={brl(8500)} delta={6.1} provenance="estimate" icon={<Wallet aria-hidden="true" />} />
      </div>
      <div className="grid gap-4 @4xl:grid-cols-3">
        <Block title="Receita x ano anterior" className="@4xl:col-span-2" action={<ChartLegend items={[{ label: '2026', color: 'var(--chart-1)' }, { label: '2025', color: 'var(--chart-5)', dashed: true }]} />}>
          <AreaChart labels={MONTHS} series={[{ id: 'a', label: '2026', values: REVENUE }, { id: 'b', label: '2025', values: REVENUE_PREV, color: 'var(--chart-5)', dashed: true }]} format={brlCompact} ariaLabel="Receita mensal" height={300} />
        </Block>
        <Block title="Vendas por canal">
          <div className="flex flex-col items-center gap-4">
            <DonutChart segments={CHANNELS.map((c, i) => ({ ...c, color: `var(--chart-${i + 1})` }))} size={160} center={<span className="tabular font-display text-xl">412</span>} ariaLabel="Pedidos por canal" />
          </div>
        </Block>
      </div>
      <div className="grid gap-4 @4xl:grid-cols-3">
        <Block title="Mais vendidos" className="@4xl:col-span-2">
          <RankedBars items={TOP_ITEMS} format={brlCompact} ariaLabel="Itens mais vendidos" />
        </Block>
        <Block title="Atividade">
          <Timeline
            items={[
              { id: '1', title: 'Meta semanal batida', time: '09:12', tone: 'success', icon: <TrendingUp aria-hidden="true" /> },
              { id: '2', title: 'Novo cliente recorrente', time: '08:40', tone: 'info', actor: 'Studio Bambu' },
              { id: '3', title: 'Estoque de embalagens zerou', time: 'ontem', tone: 'warning' },
            ]}
          />
        </Block>
      </div>
    </div>
  )
}

/* =========================== Operacional =========================== */

const LANES = [
  { id: 'fila', label: 'A preparar', tone: 'neutral' as const, orders: [['#1052', 'Café Aurora', '3 itens', '4 min'], ['#1053', 'Marina Costa', '1 item', '2 min']] },
  { id: 'prod', label: 'Em produção', tone: 'warning' as const, orders: [['#1050', 'Oficina Norte', '6 itens', '12 min'], ['#1051', 'Lúcia Ferraz', '2 itens', '9 min'], ['#1049', 'João Batista', '4 itens', '18 min']] },
  { id: 'pronto', label: 'Pronto', tone: 'success' as const, orders: [['#1048', 'Helena Prado', '2 itens', 'retirada']] },
  { id: 'rota', label: 'Em rota', tone: 'info' as const, orders: [['#1046', 'Studio Bambu', '8 itens', '15 min'], ['#1045', 'Rafael Nogueira', '1 item', '6 min']] },
]

export function OperationalDashboard() {
  return (
    <div className="flex flex-col gap-5 p-4 @2xl:p-8">
      <ScreenHeader
        eyebrow="Turno da tarde · 14:32"
        title="Operação do dia"
        actions={
          <>
            <StatusBadge tone="success" pulse>Loja aberta</StatusBadge>
            <Button size="sm" variant="primary" icon={<Plus aria-hidden="true" />}>Novo pedido</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border @3xl:grid-cols-4">
        {[
          [ChefHat, 'Em produção', '3', 'tempo médio 13 min'],
          [PackageCheck, 'Prontos', '1', 'aguardando retirada'],
          [Truck, 'Em rota', '2', '2 entregadores'],
          [Timer, 'Atrasados', '0', 'nenhum acima de 30 min'],
        ].map(([I, l, v, s]) => {
          const Icon = I as typeof ChefHat
          return (
            <div key={l as string} className="flex flex-col gap-1 bg-card p-4">
              <span className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5" aria-hidden="true" />{l as string}</span>
              <span className="tabular font-display text-3xl">{v as string}</span>
              <span className="truncate text-xs text-muted-foreground">{s as string}</span>
            </div>
          )
        })}
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
        {LANES.map((lane) => (
          <section key={lane.id} aria-label={lane.label} className="flex w-64 shrink-0 flex-col gap-2 rounded-2xl bg-sunken p-2 @5xl:w-auto @5xl:flex-1">
            <div className="flex items-center justify-between px-2 py-1">
              <Badge tone={lane.tone} dot>{lane.label}</Badge>
              <span className="tabular text-xs text-muted-foreground">{lane.orders.length}</span>
            </div>
            {lane.orders.map(([code, name, items, time]) => (
              <article key={code} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-elev-1">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm">{code}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3" aria-hidden="true" />{time}</span>
                </div>
                <span className="flex items-center gap-2 text-sm"><Avatar name={name} size="xs" />{name}</span>
                <span className="text-xs text-muted-foreground">{items}</span>
              </article>
            ))}
          </section>
        ))}
      </div>
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Block title="Movimento por turno">
          <Heatmap rows={HEAT_ROWS} cols={WEEK} values={HEAT_VALUES} ariaLabel="Movimento por turno e dia" />
        </Block>
        <Block title="Reposição urgente" action={<Badge tone="warning" icon={<AlertTriangle aria-hidden="true" />}>3 itens</Badge>}>
          <div className="flex flex-col gap-4">
            {[
              ['Embalagem P', 0, 50, 200],
              ['Fermento biológico', 6, 10, 40],
              ['Leite integral', 14, 20, 60],
            ].map(([l, v, mi, ma]) => (
              <div key={l as string} className="flex flex-col gap-2">
                <span className="flex justify-between text-sm"><span>{l as string}</span><span className="tabular text-muted-foreground">{v as number} / mín. {mi as number}</span></span>
                <StockMeter value={v as number} min={mi as number} max={ma as number} label={`Estoque de ${l}`} />
              </div>
            ))}
          </div>
        </Block>
      </div>
    </div>
  )
}

/* =========================== Financeiro =========================== */

export function FinanceDashboard() {
  const profit = REVENUE.map((r, i) => r - COSTS[i])
  return (
    <div className="flex flex-col gap-5 p-4 @2xl:p-8">
      <ScreenHeader eyebrow="Financeiro · novembro" title="Fluxo de caixa" actions={<Button size="sm" variant="secondary" icon={<CalendarDays aria-hidden="true" />}>Nov 2026</Button>} />
      <div className="grid gap-4 @4xl:grid-cols-[1.3fr_1fr_1fr]">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border-2 border-border-strong bg-foreground p-5 text-background shadow-hard">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm opacity-80">Saldo em conta</span>
            <span className="rounded-full bg-background px-2 py-0.5"><ProvenanceBadge kind="confirmed" /></span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="tabular font-display text-4xl @2xl:text-5xl">{brl(24860)}</span>
            <span className="text-sm opacity-80">Previsão para 30 dias: {brl(31200)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowDownLeft className="size-4 text-success" aria-hidden="true" />A receber</span>
          <span className="tabular font-display text-2xl">{brl(9420)}</span>
          <Progress value={64} tone="success" label="Recebido do previsto" size="sm" />
          <span className="text-xs text-muted-foreground">64% do previsto já entrou</span>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowUpRight className="size-4 text-destructive" aria-hidden="true" />A pagar</span>
          <span className="tabular font-display text-2xl">{brl(6180)}</span>
          <Progress value={38} tone="warning" label="Pago do previsto" size="sm" />
          <span className="text-xs text-muted-foreground">Próximo vencimento em 2 dias</span>
        </div>
      </div>
      <Block title="Receitas x custos" action={<ChartLegend items={[{ label: 'Receitas', color: 'var(--chart-1)' }, { label: 'Custos', color: 'var(--chart-4)' }]} />}>
        <BarChart labels={MONTHS} series={[{ id: 'r', label: 'Receitas', values: REVENUE }, { id: 'c', label: 'Custos', values: COSTS, color: 'var(--chart-4)' }]} format={brlCompact} ariaLabel="Receitas e custos por mês" height={220} />
      </Block>
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Block title="Margem mensal" action={<TrendDelta value={9.3} />}>
          <AreaChart labels={MONTHS} series={[{ id: 'm', label: 'Margem', values: profit, color: 'var(--chart-2)' }]} format={brlCompact} ariaLabel="Margem mensal" height={160} />
        </Block>
        <Block title="Próximos lançamentos">
          <DataList
            items={[
              { id: '1', label: 'Fornecedor Grãos Sul', meta: 'vence 16 nov', value: <span className="text-destructive">−{brl(1840)}</span>, leading: <Avatar name="Grãos Sul" size="sm" /> },
              { id: '2', label: 'Oficina Norte', meta: 'boleto · 18 nov', value: <span className="text-success">+{brl(2380)}</span>, leading: <Avatar name="Oficina Norte" size="sm" /> },
              { id: '3', label: 'Aluguel', meta: 'recorrente · 20 nov', value: <span className="text-destructive">−{brl(3200)}</span>, leading: <Avatar name="Aluguel" size="sm" /> },
              { id: '4', label: 'Repasse loja online', meta: 'previsão · 21 nov', value: <span className="text-success">+{brl(4100)}</span>, leading: <Avatar name="Loja online" size="sm" /> },
            ]}
          />
        </Block>
      </div>
      <Callout tone="info" title="Previsões aparecem tracejadas" icon={<Users aria-hidden="true" />}>
        Valores previstos nunca se misturam ao saldo confirmado.
      </Callout>
    </div>
  )
}
