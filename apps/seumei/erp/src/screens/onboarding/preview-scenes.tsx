'use client'

import { type ReactNode, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, CreditCard, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react'
import { cn } from '@matriz/react-utils'
import { AreaChart, BarChart, DonutChart, Meter, Sparkline } from './preview-charts'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

function Frame({ title, eyebrow, actions, children, label }: { title: string; eyebrow: string; actions?: ReactNode; children: ReactNode; label: string }) {
  return (
    <figure aria-label={label} className="flex flex-col gap-4 rounded-[22px] border border-border bg-background p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">{eyebrow}</span>
          <span className="font-display text-xl font-bold">{title}</span>
        </div>
        {actions}
      </div>
      {children}
      <figcaption className="sr-only">Valores ilustrativos, só para comparar estilos.</figcaption>
    </figure>
  )
}

function Panel({ title, aside, children, className, glow }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; glow?: string }) {
  return (
    <section
      className={cn('relative flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4', glow ? 'mz-glow border-transparent' : 'border-border', className)}
      data-glow={glow}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Segmented<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full border border-border bg-card p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

function Delta({ value }: { value: number }) {
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums', value < 0 ? 'text-destructive' : 'text-success')}>
      <Icon className="size-3" aria-hidden="true" />
      {Math.abs(value)}%
    </span>
  )
}

function Pill({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'primary' | 'success' | 'destructive' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold',
        tone === 'primary' && 'bg-primary/15 text-primary',
        tone === 'success' && 'bg-success/15 text-success',
        tone === 'destructive' && 'bg-destructive/15 text-destructive',
        tone === 'muted' && 'bg-muted text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}

/* ---------------- Dashboard ---------------- */

const PERIODS = ['Hoje', '7 dias', '30 dias', 'Ano'] as const
type Period = (typeof PERIODS)[number]

const DASH: Record<Period, { scale: number; labels: string[]; area: number[]; prev: number[]; bars: number[]; barsPrev: number[] }> = {
  Hoje: { scale: 0.16, labels: ['8h', '10h', '12h', '14h', '16h', '18h', '20h'], area: [120, 260, 610, 480, 390, 720, 540], prev: [90, 240, 520, 430, 410, 600, 480], bars: [4, 7, 12, 9, 8, 14, 10], barsPrev: [3, 6, 10, 9, 9, 11, 8] },
  '7 dias': { scale: 1, labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], area: [1840, 2210, 1980, 2640, 2420, 3380, 2760], prev: [1700, 1990, 2100, 2300, 2280, 2900, 2500], bars: [32, 41, 36, 48, 44, 62, 51], barsPrev: [30, 35, 38, 42, 41, 55, 47] },
  '30 dias': { scale: 4.2, labels: ['S1', 'S2', 'S3', 'S4', 'S5'], area: [14200, 16900, 15400, 19800, 21300], prev: [13100, 15200, 15900, 17600, 18400], bars: [210, 248, 231, 286, 301], barsPrev: [190, 220, 228, 255, 262] },
  Ano: { scale: 48, labels: ['Jan', 'Mar', 'Mai', 'Jul', 'Set', 'Nov'], area: [52, 61, 58, 74, 81, 96].map((v) => v * 1000), prev: [44, 50, 55, 60, 66, 78].map((v) => v * 1000), bars: [820, 910, 880, 1040, 1120, 1300], barsPrev: [700, 760, 810, 880, 940, 1080] },
}

export function DashboardScene({ name }: { name: string }) {
  const [period, setPeriod] = useState<Period>('7 dias')
  const d = DASH[period]
  const revenue = d.area.reduce((s, v) => s + v, 0)
  const orders = d.bars.reduce((s, v) => s + v, 0)
  const kpis = [
    { label: 'Faturamento', value: brl(revenue), delta: 12, spark: d.area },
    { label: 'Pedidos', value: String(orders), delta: 5, spark: d.bars },
    { label: 'Ticket médio', value: brl(revenue / orders), delta: 2, spark: [3, 4, 3.6, 4.2, 4.1, 4.6, 4.4] },
    { label: 'A receber', value: brl(4920 * d.scale), delta: -3, spark: [6, 5.4, 5.8, 5, 4.8, 4.6, 4.9] },
  ]
  return (
    <Frame label="Dashboard de exemplo" eyebrow={`Olá, ${name || 'sua empresa'}`} title="Início" actions={<Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />}>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={cn('relative flex flex-col gap-1.5 rounded-xl border bg-card p-3', i === 0 ? 'mz-glow border-transparent' : 'border-border')}
            data-glow={i === 0 ? 'comet' : undefined}
          >
            <span className="text-xs text-muted-foreground">{k.label}</span>
            <span className="truncate font-display text-lg font-bold tabular-nums">{k.value}</span>
            <span className="flex items-center justify-between gap-2">
              <Delta value={k.delta} />
              <Sparkline data={k.spark} negative={k.delta < 0} />
            </span>
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
        <Panel title="Faturamento" aside={<span className="flex items-center gap-3 text-[10px] text-muted-foreground"><Legend solid>Atual</Legend><Legend>Anterior</Legend></span>}>
          <AreaChart data={d.area} previous={d.prev} labels={d.labels} format={brl} />
        </Panel>
        <Panel title="Pedidos" aside={<Delta value={8} />}>
          <BarChart data={d.bars} previous={d.barsPrev} labels={d.labels} />
        </Panel>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_1.5fr]">
        <Panel title="Como pagam">
          <DonutChart caption="pagamentos" center={String(orders)} slices={[{ label: 'Pix', value: 46 }, { label: 'Cartão', value: 31 }, { label: 'Dinheiro', value: 15 }, { label: 'Fiado', value: 8 }]} />
        </Panel>
        <Panel title="Mais vendidos">
          <ul className="flex flex-col gap-2.5">
            {[['Combo da casa', 82], ['Item clássico', 64], ['Novidade', 41], ['Promoção', 27]].map(([label, v]) => (
              <li key={label} className="flex flex-col gap-1">
                <span className="flex justify-between text-xs"><span>{label}</span><span className="font-semibold tabular-nums">{Math.round(Number(v) * d.scale)}</span></span>
                <Meter value={Number(v)} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </Frame>
  )
}

function Legend({ children, solid }: { children: ReactNode; solid?: boolean }) {
  return (
    <span className="flex items-center gap-1">
      <span className={cn('h-0.5 w-3 rounded-full', solid ? 'bg-primary' : 'border-t border-dashed border-muted-foreground')} aria-hidden="true" />
      {children}
    </span>
  )
}

/* ---------------- CRM ---------------- */

const STAGES = [
  { id: 'lead', label: 'Novos', tone: 'muted' as const, deals: [{ who: 'Ana Souza', what: 'Orçamento festa', value: 1200, tag: 'Instagram' }, { who: 'Bruno Lima', what: 'Pedido recorrente', value: 640, tag: 'WhatsApp' }, { who: 'Carla Dias', what: 'Primeira compra', value: 180, tag: 'Loja' }] },
  { id: 'talk', label: 'Conversando', tone: 'primary' as const, deals: [{ who: 'Diego Reis', what: 'Kit empresa', value: 2800, tag: 'Indicação' }, { who: 'Elisa Prado', what: 'Assinatura', value: 390, tag: 'Site' }] },
  { id: 'offer', label: 'Proposta', tone: 'primary' as const, deals: [{ who: 'Fábio Nunes', what: 'Evento sábado', value: 3400, tag: 'WhatsApp' }] },
  { id: 'won', label: 'Fechado', tone: 'success' as const, deals: [{ who: 'Gabi Torres', what: 'Pedido mensal', value: 960, tag: 'Loja' }, { who: 'Hugo Alves', what: 'Atacado', value: 4100, tag: 'Indicação' }] },
]

export function CrmScene() {
  const [view, setView] = useState<'Funil' | 'Clientes'>('Funil')
  const total = STAGES.flatMap((s) => s.deals).reduce((s, d) => s + d.value, 0)
  return (
    <Frame label="CRM de exemplo" eyebrow="Relacionamento" title="Clientes e oportunidades" actions={<Segmented label="Visão" options={['Funil', 'Clientes'] as const} value={view} onChange={setView} />}>
      <div className="grid grid-cols-3 gap-3">
        {[['Em negociação', brl(total)], ['Taxa de conversão', '38%'], ['Clientes ativos', '214']].map(([l, v], i) => (
          <div key={l} className={cn('relative flex flex-col gap-1 rounded-xl border bg-card p-3', i === 0 ? 'mz-glow border-transparent' : 'border-border')} data-glow={i === 0 ? 'aurora' : undefined}>
            <span className="truncate text-xs text-muted-foreground">{l}</span>
            <span className="font-display text-lg font-bold tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      {view === 'Funil' ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {STAGES.map((s) => (
            <div key={s.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-muted/50 p-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold">{s.label}</span>
                <Pill tone={s.tone}>{s.deals.length}</Pill>
              </div>
              {s.deals.map((d, i) => (
                <article
                  key={d.who}
                  className={cn('relative flex flex-col gap-1.5 rounded-lg border bg-card p-2.5', s.id === 'offer' && i === 0 ? 'mz-glow border-transparent' : 'border-border')}
                  data-glow={s.id === 'offer' && i === 0 ? 'pulse' : undefined}
                >
                  <span className="flex items-center gap-2">
                    <Avatar name={d.who} />
                    <span className="truncate text-xs font-semibold">{d.who}</span>
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">{d.what}</span>
                  <span className="flex items-center justify-between">
                    <span className="text-xs font-bold tabular-nums">{brl(d.value)}</span>
                    <Pill>{d.tag}</Pill>
                  </span>
                </article>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <Panel title="Clientes recentes">
          <ul className="flex flex-col divide-y divide-border">
            {STAGES.flatMap((s) => s.deals.map((d) => ({ ...d, stage: s }))).slice(0, 6).map((d) => (
              <li key={d.who} className="flex items-center gap-3 py-2">
                <Avatar name={d.who} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-semibold">{d.who}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{d.tag}</span>
                </span>
                <Pill tone={d.stage.tone}>{d.stage.label}</Pill>
                <span className="w-20 text-right text-xs font-semibold tabular-nums">{brl(d.value)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Frame>
  )
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('')
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary" aria-hidden="true">
      {initials}
    </span>
  )
}

/* ---------------- Vendas (PDV) ---------------- */

const PRODUCTS = [
  { name: 'Combo da casa', price: 32 },
  { name: 'Item clássico', price: 18 },
  { name: 'Novidade', price: 24 },
  { name: 'Bebida', price: 8 },
  { name: 'Sobremesa', price: 14 },
  { name: 'Promoção', price: 22 },
]

export function SalesScene() {
  const [cart, setCart] = useState<Record<string, number>>({ 'Combo da casa': 2, Bebida: 1 })
  const add = (n: string, d: number) => setCart((c) => {
    const next = { ...c, [n]: Math.max(0, (c[n] ?? 0) + d) }
    if (!next[n]) delete next[n]
    return next
  })
  const items = Object.entries(cart)
  const total = items.reduce((s, [n, q]) => s + (PRODUCTS.find((p) => p.name === n)?.price ?? 0) * q, 0)
  return (
    <Frame label="Ponto de venda de exemplo" eyebrow="Caixa aberto" title="Nova venda">
      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <Search className="size-3.5" aria-hidden="true" /> Buscar produto ou código
          </div>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
            {PRODUCTS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => add(p.name, 1)}
                className={cn(
                  'relative flex flex-col items-start gap-2 rounded-xl border bg-card p-3 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  cart[p.name] ? 'mz-glow border-transparent' : 'border-border',
                )}
                data-glow={cart[p.name] ? 'trace' : undefined}
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary"><ShoppingBag className="size-4" aria-hidden="true" /></span>
                <span className="text-xs font-semibold">{p.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{brl(p.price)}</span>
              </button>
            ))}
          </div>
        </div>
        <Panel title="Carrinho" aside={<Pill tone="primary">{items.length} itens</Pill>}>
          <ul className="flex flex-1 flex-col gap-2">
            {items.length === 0 && <li className="text-xs text-muted-foreground">Toque num produto para adicionar.</li>}
            {items.map(([n, q]) => (
              <li key={n} className="flex items-center gap-2 text-xs">
                <span className="flex-1 truncate">{n}</span>
                <span className="flex items-center gap-1 rounded-full border border-border">
                  <button type="button" aria-label={`Tirar ${n}`} onClick={() => add(n, -1)} className="p-1">{q === 1 ? <Trash2 className="size-3" aria-hidden="true" /> : <Minus className="size-3" aria-hidden="true" />}</button>
                  <span className="w-4 text-center tabular-nums">{q}</span>
                  <button type="button" aria-label={`Mais ${n}`} onClick={() => add(n, 1)} className="p-1"><Plus className="size-3" aria-hidden="true" /></button>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-end justify-between border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">Total</span>
            <span className="font-display text-2xl font-bold tabular-nums">{brl(total)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {['Pix', 'Cartão'].map((m, i) => (
              <span key={m} className={cn('flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold', i === 0 ? 'bg-primary text-primary-foreground' : 'border border-border')}>
                <CreditCard className="size-3.5" aria-hidden="true" /> {m}
              </span>
            ))}
          </div>
        </Panel>
      </div>
    </Frame>
  )
}

/* ---------------- Estoque ---------------- */

const STOCK = [
  { sku: 'CB-01', name: 'Combo da casa', qty: 48, min: 20, cost: 14 },
  { sku: 'IC-02', name: 'Item clássico', qty: 12, min: 15, cost: 7 },
  { sku: 'NV-03', name: 'Novidade', qty: 31, min: 10, cost: 10 },
  { sku: 'BB-04', name: 'Bebida', qty: 4, min: 24, cost: 3 },
  { sku: 'SB-05', name: 'Sobremesa', qty: 22, min: 12, cost: 5 },
]

export function StockScene() {
  const [filter, setFilter] = useState<'Todos' | 'Baixo'>('Todos')
  const rows = filter === 'Baixo' ? STOCK.filter((r) => r.qty < r.min) : STOCK
  return (
    <Frame label="Estoque de exemplo" eyebrow="Produtos" title="Estoque" actions={<Segmented label="Filtro" options={['Todos', 'Baixo'] as const} value={filter} onChange={setFilter} />}>
      <div className="grid grid-cols-3 gap-3">
        {[['Itens', '117'], ['Valor em estoque', brl(1236)], ['Para repor', '2']].map(([l, v], i) => (
          <div key={l} className={cn('relative flex flex-col gap-1 rounded-xl border bg-card p-3', i === 2 ? 'mz-glow border-transparent' : 'border-border')} data-glow={i === 2 ? 'pulse' : undefined} data-glow-tone={i === 2 ? 'danger' : undefined}>
            <span className="truncate text-xs text-muted-foreground">{l}</span>
            <span className="font-display text-lg font-bold tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Produto</th>
              <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">SKU</th>
              <th scope="col" className="w-1/3 px-3 py-2 font-medium">Nível</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Qtd.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const low = r.qty < r.min
              return (
                <tr key={r.sku}>
                  <td className="px-3 py-2.5 font-medium">{r.name}</td>
                  <td className="hidden px-3 py-2.5 text-muted-foreground sm:table-cell">{r.sku}</td>
                  <td className="px-3 py-2.5"><Meter value={Math.min(100, (r.qty / (r.min * 2.5)) * 100)} tone={low ? 'destructive' : 'primary'} /></td>
                  <td className="px-3 py-2.5 text-right">
                    <span className="inline-flex items-center gap-2">
                      {low && <Pill tone="destructive">Repor</Pill>}
                      <span className="font-semibold tabular-nums">{r.qty}</span>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Frame>
  )
}

/* ---------------- Financeiro ---------------- */

const FIN = { labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'], inflow: [8.2, 9.1, 8.7, 10.4, 11.2, 12.6], outflow: [6.1, 6.4, 7.2, 6.9, 7.4, 7.8] }

export function FinanceScene() {
  const balance = FIN.inflow.map((v, i) => Math.round((v - FIN.outflow[i]) * 1000))
  return (
    <Frame label="Financeiro de exemplo" eyebrow="Caixa" title="Financeiro">
      <div className="grid grid-cols-3 gap-3">
        {[['Entradas', brl(60200), 14], ['Saídas', brl(41800), -4], ['Saldo', brl(18400), 22]].map(([l, v, d], i) => (
          <div key={String(l)} className={cn('relative flex flex-col gap-1 rounded-xl border bg-card p-3', i === 2 ? 'mz-glow border-transparent' : 'border-border')} data-glow={i === 2 ? 'aurora' : undefined}>
            <span className="text-xs text-muted-foreground">{l}</span>
            <span className="truncate font-display text-lg font-bold tabular-nums">{v}</span>
            <Delta value={Number(d)} />
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
        <Panel title="Resultado mês a mês">
          <AreaChart data={balance} labels={FIN.labels} format={brl} />
        </Panel>
        <Panel title="Próximas contas">
          <ul className="flex flex-col gap-2.5">
            {[['Fornecedor', 'amanhã', 1240, true], ['Aluguel', '05/02', 2200, false], ['Internet', '10/02', 120, false], ['Venda a prazo', '12/02', 860, false]].map(([l, when, v, late]) => (
              <li key={String(l)} className="flex items-center gap-2 text-xs">
                <span className={cn('size-2 rounded-full', late ? 'bg-destructive' : 'bg-primary/50')} aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{l}</span>
                  <span className="text-[10px] text-muted-foreground">{when}</span>
                </span>
                <span className="font-semibold tabular-nums">{brl(Number(v))}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </Frame>
  )
}
