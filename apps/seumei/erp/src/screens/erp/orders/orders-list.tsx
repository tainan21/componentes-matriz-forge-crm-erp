'use client'

import { ChefHat, Download, FlaskConical, Plus } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { dayKey, fmtDateTime, fmtTime, money } from '@/formatters'
import { customerLabel, derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Order } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { BulkActionBar, CollectionToolbar, DataTable, type DataColumn, type FilterValues, PageHeader, PageLayout, Panel, applyFilters, matchesSearch } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { CHANNEL, FULFILLMENT, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, PriorityTag, SimulationTag, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, useNow } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

type View = 'open' | 'today' | 'all' | 'simulated' | 'canceled'

export function OrdersList() {
  return (
    <ModuleGate module="orders">
      <OrdersInner />
    </ModuleGate>
  )
}

function OrdersInner() {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const params = useSearchParams()
  const d = derive(state)
  const [view, setView] = useState<View>(params.get('simulacao') === '1' ? 'simulated' : 'open')
  const [search, setSearch] = useState(params.get('cliente') ?? '')
  const [filters, setFilters] = useState<FilterValues>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const today = dayKey(now)

  const views: Record<View, (o: Order) => boolean> = {
    open: (o) => ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status),
    today: (o) => dayKey(o.createdAt) === today,
    all: () => true,
    simulated: (o) => o.simulated,
    canceled: (o) => o.status === 'canceled',
  }
  const rows = applyFilters(
    state.orders.filter(views[view]).filter((o) => matchesSearch(search, `#${o.number}`, String(o.number), customerLabel(o, d), ...o.items.map((it) => itemLabel(it, d)))),
    filters,
    { status: (o) => o.status, channel: (o) => o.channel, payment: (o) => o.payment.status, method: (o) => o.payment.method },
  )
  const todays = state.orders.filter((o) => dayKey(o.createdAt) === today && o.status !== 'canceled' && !o.simulated)
  const todayTotal = todays.reduce((a, o) => a + (d.orderTotal.get(o.id) ?? 0), 0)
  const openCount = state.orders.filter(views.open).length
  const toReceive = state.orders.filter((o) => o.payment.status === 'pending' && o.status !== 'canceled' && !o.simulated)

  const columns: DataColumn<Order>[] = [
    {
      id: 'number',
      header: 'Pedido',
      sortValue: (o) => o.number,
      cell: (o) => (
        <span className="flex flex-col">
          <span className="flex items-center gap-2">
            <span className="tabular font-semibold">#{o.number}</span>
            {o.simulated && <SimulationTag />}
            {o.priority && <PriorityTag />}
          </span>
          <span className="text-xs text-muted-foreground">{dayKey(o.createdAt) === today ? `hoje, ${fmtTime(o.createdAt)}` : fmtDateTime(o.createdAt)}</span>
        </span>
      ),
    },
    { id: 'customer', header: 'Cliente', sortValue: (o) => customerLabel(o, d), cell: (o) => <span className="block max-w-48 truncate">{customerLabel(o, d)}</span> },
    {
      id: 'items',
      header: 'Itens',
      hideBelow: 'lg',
      cell: (o) => (
        <span className="block max-w-64 truncate text-muted-foreground">
          {o.items.map((it) => `${it.quantity}× ${itemLabel(it, d)}`).join(', ')}
        </span>
      ),
    },
    { id: 'channel', header: 'Canal', hideBelow: 'xl', cell: (o) => <span className="text-sm">{CHANNEL[o.channel]} · {FULFILLMENT[o.fulfillment]}</span> },
    {
      id: 'payment',
      header: 'Pagamento',
      cell: (o) => (
        <span className="flex flex-col items-start gap-0.5">
          <VocabBadge meta={PAYMENT_STATUS[o.payment.status]} />
          <span className="text-[11px] text-muted-foreground">{PAYMENT_METHOD[o.payment.method]}</span>
        </span>
      ),
    },
    { id: 'total', header: 'Total', align: 'right', sortValue: (o) => d.orderTotal.get(o.id) ?? 0, cell: (o) => <span className={cn('tabular font-semibold', o.status === 'canceled' && 'text-muted-foreground line-through')}>{money(d.orderTotal.get(o.id) ?? 0)}</span> },
    { id: 'status', header: 'Status', sortValue: (o) => o.status, cell: (o) => <VocabBadge meta={ORDER_STATUS[o.status]} pulse={o.status === 'preparing'} /> },
  ]

  const ids = [...selected]
  const selectedOrders = state.orders.filter((o) => selected.has(o.id))

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Pedidos"
        description="Tudo o que foi vendido, do balcão à loja online. Simulações ficam hachuradas e nunca entram como receita."
        actions={
          <>
            <LinkButton href="/erp/kitchen" variant="ghost" icon={<ChefHat aria-hidden="true" />}>
              Cozinha
            </LinkButton>
            <LinkButton href="/erp/orders/new" variant="primary" icon={<Plus aria-hidden="true" />}>
              Nova venda
            </LinkButton>
          </>
        }
      />
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Vendido hoje" value={money(todayTotal)} provenance="confirmed" footer={<span>{todays.length} pedidos</span>} />
        <StatCard label="Em aberto" value={String(openCount)} footer={<span>aguardando, em preparo ou prontos</span>} />
        <StatCard label="A receber" value={money(toReceive.reduce((a, o) => a + (d.orderTotal.get(o.id) ?? 0), 0))} provenance="pending" footer={<span>{toReceive.length} pedido(s) sem pagamento</span>} tone={toReceive.length ? 'attention' : 'default'} />
      </section>
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Número, cliente ou produto"
            views={[
              { id: 'open', label: 'Em aberto', count: openCount },
              { id: 'today', label: 'Hoje', count: state.orders.filter(views.today).length },
              { id: 'all', label: 'Todos', count: state.orders.length },
              { id: 'simulated', label: 'Simulações', count: state.orders.filter(views.simulated).length },
              { id: 'canceled', label: 'Cancelados', count: state.orders.filter(views.canceled).length },
            ]}
            activeView={view}
            onViewChange={(v) => setView(v as View)}
            filters={[
              { id: 'status', label: 'Status', multiple: true, options: Object.entries(ORDER_STATUS).map(([value, m]) => ({ value, label: m.label })) },
              { id: 'channel', label: 'Canal', multiple: true, options: ['counter', 'online', 'phone', 'delivery'].map((value) => ({ value, label: CHANNEL[value] })) },
              { id: 'payment', label: 'Pagamento', options: Object.entries(PAYMENT_STATUS).map(([value, m]) => ({ value, label: m.label })) },
              { id: 'method', label: 'Forma', multiple: true, options: ['pix', 'card', 'cash', 'voucher'].map((value) => ({ value, label: PAYMENT_METHOD[value] })) },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
            trailing={
              <Button
                variant="ghost"
                size="sm"
                icon={<Download aria-hidden="true" />}
                onClick={() =>
                  downloadCsv(
                    'pedidos.csv',
                    ['Número', 'Data', 'Cliente', 'Canal', 'Status', 'Pagamento', 'Forma', 'Total', 'Simulação'],
                    rows.map((o) => [o.number, fmtDateTime(o.createdAt), customerLabel(o, d), CHANNEL[o.channel], ORDER_STATUS[o.status].label, PAYMENT_STATUS[o.payment.status].label, PAYMENT_METHOD[o.payment.method], ((d.orderTotal.get(o.id) ?? 0) / 100).toFixed(2).replace('.', ','), o.simulated ? 'sim' : 'não']),
                  )
                }
              >
                CSV
              </Button>
            }
          />
        </div>
        {view === 'simulated' && (
          <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-simulation/30 bg-simulation/8 bg-hatch px-3 py-2 text-sm">
            <FlaskConical className="size-4 text-simulation" aria-hidden="true" />
            Pedidos de demonstração: servem para treinar a equipe e não geram receita, estoque ou cobrança.
          </div>
        )}
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(o) => o.id}
          caption="Lista de pedidos"
          rowHref={(o) => `/erp/orders/${o.id}`}
          defaultSort={{ id: 'number', dir: 'desc' }}
          selectable
          selected={selected}
          onSelectedChange={setSelected}
          rowClassName={(o) => (o.simulated ? 'bg-hatch' : undefined)}
          empty={<EmptyState variant="no-results" title="Nenhum pedido nesta visão" description="Troque a visão ou limpe a busca." action={<Button size="sm" variant="secondary" onClick={() => { setSearch(''); setFilters({}) }}>Limpar</Button>} />}
          mobileCard={(o) => (
            <span className="flex items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                  <span className="tabular font-semibold">#{o.number}</span>
                  <VocabBadge meta={ORDER_STATUS[o.status]} />
                  {o.simulated && <SimulationTag />}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {customerLabel(o, d)} · {fmtTime(o.createdAt)}
                </span>
              </span>
              <span className="tabular font-semibold">{money(d.orderTotal.get(o.id) ?? 0)}</span>
            </span>
          )}
        />
      </Panel>
      <BulkActionBar count={selected.size} onClear={() => setSelected(new Set())} noun="pedido selecionado">
        <Button
          size="sm"
          variant="secondary"
          disabled={!selectedOrders.every((o) => o.status === 'pending' || o.status === 'confirmed')}
          onClick={() => {
            actions.setOrdersStatus(ids, 'preparing')
            setSelected(new Set())
            undoToast(`${ids.length} pedido(s) enviados para a cozinha`)
          }}
        >
          Enviar à cozinha
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!selectedOrders.every((o) => o.status === 'ready')}
          onClick={() => {
            actions.setOrdersStatus(ids, 'completed')
            setSelected(new Set())
            undoToast(`${ids.length} pedido(s) entregues`)
          }}
        >
          Marcar entregues
        </Button>
      </BulkActionBar>
    </PageLayout>
  )
}
