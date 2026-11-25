'use client'

import { Download, Printer } from 'lucide-react'
import { useState } from 'react'
import { dayKey, fmtDate, integer, money, percent } from '@/formatters'
import { derive, itemLabel } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import type { Order } from '@/mocks/types'
import { PageHeader, PageLayout, Panel, Tabs } from '@matriz/blocks'
import { AreaChart, BarChart, DonutChart, Heatmap, RankedBars } from '@matriz/blocks/charts'
import { Badge, Button, SegmentedControl, Switch } from '@matriz/primitives'
import { CHANNEL, PAYMENT_METHOD } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, useNow } from '@matriz/react-utils'
import { ProvenanceBadge, StatCard, statGridClass } from '@matriz/ui'

type Tab = 'sales' | 'products' | 'customers' | 'operations'
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6)

export function ReportsScreen() {
  const now = useNow()
  const state = useErp()
  const d = derive(state)
  const [tab, setTab] = useState<Tab>('sales')
  const [days, setDays] = useState('30')
  const [sim, setSim] = useState(false)
  const n = Number(days)
  const keys = Array.from({ length: n }, (_, i) => dayKey(now - (n - 1 - i) * 86400_000))
  const prevKeys = Array.from({ length: n }, (_, i) => dayKey(now - (2 * n - 1 - i) * 86400_000))
  const inSet = (set: Set<string>) => (o: Order) => set.has(dayKey(o.createdAt)) && o.status !== 'canceled' && (sim || !o.simulated)
  const cur = state.orders.filter(inSet(new Set(keys)))
  const prev = state.orders.filter(inSet(new Set(prevKeys)))
  const total = (os: Order[]) => os.reduce((a, o) => a + (d.orderTotal.get(o.id) ?? 0), 0)
  const revenue = total(cur)
  const prevRevenue = total(prev)
  const delta = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null)
  const canceled = state.orders.filter((o) => keys.includes(dayKey(o.createdAt)) && o.status === 'canceled' && !o.simulated).length

  const byDay = keys.map((k) => total(cur.filter((o) => dayKey(o.createdAt) === k)))
  const prevByDay = prevKeys.map((k) => total(prev.filter((o) => dayKey(o.createdAt) === k)))
  const sumBy = (fn: (o: Order) => string) => {
    const m = new Map<string, number>()
    for (const o of cur) m.set(fn(o), (m.get(fn(o)) ?? 0) + (d.orderTotal.get(o.id) ?? 0))
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }
  const heat = WEEKDAYS.map(() => HOURS.map(() => 0))
  for (const o of cur) {
    const dt = new Date(o.createdAt)
    const local = new Date(dt.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
    const hi = HOURS.indexOf(local.getHours())
    if (hi >= 0) heat[local.getDay()][hi] += 1
  }
  let peak = { d: 0, h: 0, v: 0 }
  heat.forEach((row, di) => row.forEach((v, hi) => v > peak.v && (peak = { d: di, h: hi, v })))

  // Products: revenue, quantity, estimated margin (only where a recipe exists).
  const prod = new Map<string, { qty: number; revenue: number; cost: number | null }>()
  for (const o of cur)
    for (const it of o.items) {
      const p = prod.get(it.variantId) ?? { qty: 0, revenue: 0, cost: 0 }
      p.qty += it.quantity
      p.revenue += it.quantity * it.unitPriceCents
      const c = d.recipeCost.get(it.variantId)
      p.cost = p.cost === null || c === undefined || c === null ? null : p.cost + c * it.quantity
      prod.set(it.variantId, p)
    }
  const prodRows = [...prod.entries()].map(([variantId, p]) => ({ variantId, ...p, label: (() => { const pv = d.variantById.get(variantId); return pv ? itemLabel({ productId: pv.product.id, variantId }, d) : '?' })(), margin: p.cost === null || p.revenue === 0 ? null : 1 - p.cost / p.revenue })).sort((a, b) => b.revenue - a.revenue)
  const abcBase = Math.max(1, revenue + cur.reduce((a, o) => a + o.discountCents, 0))
  const cumulative = prodRows.reduce<number[]>((acc, r) => [...acc, (acc.at(-1) ?? 0) + r.revenue], [])
  const abc = prodRows.map((r, i) => {
    const share = cumulative[i] / abcBase
    return { ...r, cls: share <= 0.8 ? 'A' : share <= 0.95 ? 'B' : 'C' }
  })

  // Customers: new vs returning in the period.
  const firstOrder = new Map<string, string>()
  for (const o of [...state.orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) if (o.customerId && !firstOrder.has(o.customerId)) firstOrder.set(o.customerId, o.createdAt)
  const identified = cur.filter((o) => o.customerId)
  const newC = new Set(identified.filter((o) => keys.includes(dayKey(firstOrder.get(o.customerId!) ?? ''))).map((o) => o.customerId))
  const retC = new Set(identified.filter((o) => !newC.has(o.customerId)).map((o) => o.customerId))
  const topCustomers = (() => {
    const m = new Map<string, number>()
    for (const o of identified) m.set(o.customerId!, (m.get(o.customerId!) ?? 0) + (d.orderTotal.get(o.id) ?? 0))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  })()

  // Operations: prep time, cancellations by reason.
  const prep = cur.filter((o) => o.readyAt).map((o) => (Date.parse(o.readyAt!) - Date.parse(o.createdAt)) / 60000).filter((m) => m > 0 && m < 180)
  const avgPrep = prep.length ? prep.reduce((a, b) => a + b, 0) / prep.length : null
  const cancelReasons = (() => {
    const m = new Map<string, number>()
    for (const o of state.orders) if (o.status === 'canceled' && keys.includes(dayKey(o.createdAt))) m.set(o.canceledReason ?? 'Sem motivo', (m.get(o.canceledReason ?? 'Sem motivo') ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  })()

  const exportCsv = () => {
    if (tab === 'products') downloadCsv(`produtos-${days}d.csv`, ['Produto', 'Classe', 'Quantidade', 'Receita', 'Margem estimada'], abc.map((r) => [r.label, r.cls, r.qty, (r.revenue / 100).toFixed(2).replace('.', ','), r.margin === null ? '' : (r.margin * 100).toFixed(1).replace('.', ',')]))
    else downloadCsv(`vendas-${days}d.csv`, ['Dia', 'Vendas', 'Período anterior'], keys.map((k, i) => [fmtDate(k + 'T12:00:00-03:00'), (byDay[i] / 100).toFixed(2).replace('.', ','), (prevByDay[i] / 100).toFixed(2).replace('.', ',')]))
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Relatórios"
        description="Perguntas de negócio com respostas claras. Cada número diz se é confirmado ou estimado."
        actions={
          <>
            <Button variant="ghost" icon={<Printer aria-hidden="true" />} onClick={() => window.print()}>
              Imprimir
            </Button>
            <Button variant="secondary" icon={<Download aria-hidden="true" />} onClick={exportCsv}>
              Exportar CSV
            </Button>
          </>
        }
        tabs={
          <Tabs
            label="Relatórios"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'sales', label: 'Vendas' },
              { value: 'products', label: 'Produtos e margem' },
              { value: 'customers', label: 'Clientes' },
              { value: 'operations', label: 'Operação' },
            ]}
          />
        }
      />
      <div className="flex flex-wrap items-center gap-4 print:hidden">
        <SegmentedControl
          label="Período"
          value={days}
          onValueChange={setDays}
          options={[
            { value: '7', label: '7 dias' },
            { value: '30', label: '30 dias' },
            { value: '90', label: '90 dias' },
          ]}
        />
        <Switch size="sm" checked={sim} onCheckedChange={setSim} label="Incluir simulações" />
        <span className="text-xs text-muted-foreground">
          Comparando com os {days} dias anteriores · {fmtDate(keys[0] + 'T12:00:00-03:00')} a {fmtDate(keys[keys.length - 1] + 'T12:00:00-03:00')}
        </span>
      </div>

      {tab === 'sales' && (
        <>
          <section aria-label="Indicadores de vendas" className={statGridClass(4)}>
            <StatCard label="Vendas" value={money(revenue)} delta={delta(revenue, prevRevenue)} provenance={sim ? 'simulation' : 'confirmed'} />
            <StatCard label="Pedidos" value={integer(cur.length)} delta={delta(cur.length, prev.length)} />
            <StatCard label="Ticket médio" value={money(cur.length ? Math.round(revenue / cur.length) : 0)} delta={delta(cur.length ? revenue / cur.length : 0, prev.length ? prevRevenue / prev.length : 0)} />
            <StatCard label="Cancelamentos" value={percent(canceled / Math.max(1, cur.length + canceled))} invertDelta footer={<span>{canceled} pedido(s)</span>} />
          </section>
          <Panel title="Vendas por dia" description="Linha tracejada: período anterior, para comparar o ritmo.">
            <AreaChart labels={keys.map((k) => fmtDate(k + 'T12:00:00-03:00'))} series={[{ id: 'cur', label: 'Período', values: byDay }, { id: 'prev', label: 'Anterior', values: prevByDay, dashed: true, color: 'var(--muted-foreground)' }]} format={money} ariaLabel="Vendas por dia no período e no período anterior" height={240} />
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Por canal">
              <DonutChart segments={sumBy((o) => o.channel).map(([k, v], i) => ({ id: k, label: CHANNEL[k], value: v, color: `var(--chart-${i + 1})` }))} format={money} ariaLabel="Vendas por canal" />
            </Panel>
            <Panel title="Por forma de pagamento">
              <RankedBars items={sumBy((o) => o.payment.method).map(([k, v]) => ({ id: k, label: PAYMENT_METHOD[k], value: v }))} format={money} ariaLabel="Vendas por forma de pagamento" />
            </Panel>
          </div>
          <Panel title="Quando você vende" description={peak.v ? `Pico: ${WEEKDAYS[peak.d]} às ${HOURS[peak.h]}h. Use para escalar equipe e produção.` : undefined}>
            <Heatmap rows={WEEKDAYS} cols={HOURS.map((h) => `${h}h`)} values={heat} format={(v) => `${v} pedido(s)`} ariaLabel="Pedidos por dia da semana e hora" />
          </Panel>
        </>
      )}

      {tab === 'products' && (
        <>
          <section aria-label="Indicadores de produtos" className={statGridClass()}>
            <StatCard label="Itens vendidos" value={integer(prodRows.reduce((a, r) => a + r.qty, 0))} />
            <StatCard label="Produtos classe A" value={String(abc.filter((r) => r.cls === 'A').length)} footer={<span>fazem 80% da receita</span>} />
            <StatCard label="Margem média estimada" value={(() => { const w = prodRows.filter((r) => r.margin !== null); const rev = w.reduce((a, r) => a + r.revenue, 0); return rev ? percent(w.reduce((a, r) => a + (r.margin ?? 0) * r.revenue, 0) / rev) : '—' })()} provenance="estimate" footer={<span>só itens com ficha técnica</span>} />
          </section>
          <Panel title="Curva ABC" description="A = 80% da receita, B = próximos 15%, C = cauda. Margem baixa em produto A é a maior alavanca." flush>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Produtos por receita, classe ABC e margem estimada</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2.5 font-medium">Produto</th>
                    <th className="px-3 py-2.5 font-medium">Classe</th>
                    <th className="px-3 py-2.5 text-right font-medium">Qtd.</th>
                    <th className="px-3 py-2.5 text-right font-medium">Receita</th>
                    <th className="px-5 py-2.5 text-right font-medium">Margem est.</th>
                  </tr>
                </thead>
                <tbody>
                  {abc.slice(0, 25).map((r) => (
                    <tr key={r.variantId} className="border-b border-border last:border-0">
                      <td className="px-5 py-2.5 font-medium">{r.label}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={r.cls === 'A' ? 'brand' : r.cls === 'B' ? 'info' : 'neutral'}>{r.cls}</Badge>
                      </td>
                      <td className="tabular px-3 py-2.5 text-right">{integer(r.qty)}</td>
                      <td className="tabular px-3 py-2.5 text-right font-semibold">{money(r.revenue)}</td>
                      <td className={cn('tabular px-5 py-2.5 text-right', r.margin !== null && r.margin < 0.55 && 'font-semibold text-warning')}>{r.margin === null ? <span className="text-muted-foreground">sem ficha</span> : percent(r.margin)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      {tab === 'customers' && (
        <>
          <section aria-label="Indicadores de clientes" className={statGridClass()}>
            <StatCard label="Clientes identificados" value={String(newC.size + retC.size)} footer={<span>{percent(identified.length / Math.max(1, cur.length))} dos pedidos</span>} />
            <StatCard label="Novos" value={String(newC.size)} footer={<span>primeira compra no período</span>} />
            <StatCard label="Voltaram" value={String(retC.size)} footer={<span>já tinham comprado antes</span>} />
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Novos × recorrentes">
              <DonutChart segments={[{ id: 'n', label: 'Novos', value: newC.size, color: 'var(--chart-2)' }, { id: 'r', label: 'Recorrentes', value: retC.size, color: 'var(--chart-1)' }]} ariaLabel="Clientes novos e recorrentes" />
            </Panel>
            <Panel title="Quem mais comprou">
              <RankedBars items={topCustomers.map(([id, v]) => ({ id, label: d.customerById.get(id)?.name ?? '?', value: v }))} format={money} ariaLabel="Clientes que mais compraram" />
            </Panel>
          </div>
        </>
      )}

      {tab === 'operations' && (
        <>
          <section aria-label="Indicadores de operação" className={statGridClass()}>
            <StatCard label="Tempo médio até pronto" value={avgPrep === null ? '—' : `${Math.round(avgPrep)} min`} provenance="estimate" footer={<span>{prep.length} pedidos com registro</span>} />
            <StatCard label="Pedidos por dia" value={(cur.length / n).toFixed(1).replace('.', ',')} footer={<span>média do período</span>} />
            <StatCard label="Cancelados" value={String(canceled)} footer={<span>no período</span>} />
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Pedidos por dia da semana">
              <BarChart labels={WEEKDAYS} series={[{ id: 'o', label: 'Pedidos', values: heat.map((r) => r.reduce((a, b) => a + b, 0)) }]} ariaLabel="Pedidos por dia da semana" height={200} />
            </Panel>
            <Panel title="Motivos de cancelamento">
              {cancelReasons.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum cancelamento no período.</p> : <RankedBars items={cancelReasons.map(([k, v]) => ({ id: k, label: k, value: v }))} ariaLabel="Cancelamentos por motivo" color="var(--destructive)" />}
            </Panel>
          </div>
        </>
      )}
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ProvenanceBadge kind="estimate" compact /> Margens usam o custo cadastrado dos ingredientes; não incluem mão de obra, energia ou taxas.
      </p>
    </PageLayout>
  )
}
