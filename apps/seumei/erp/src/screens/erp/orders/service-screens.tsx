'use client'

import { Bell, Check, ChefHat, Expand, Flag, Maximize2, Minimize2, MonitorPlay, PackageCheck, Timer, Volume2, X } from 'lucide-react'
import { useState } from 'react'
import { fmtTime, minutesSince, relative } from '@/formatters'
import { customerLabel, derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Order } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { PageHeader, PageLayout, Panel, SectionTabs } from '@matriz/blocks'
import { Badge, Button, Kbd, SearchInput, SegmentedControl } from '@matriz/primitives'
import { FULFILLMENT, PriorityTag, SimulationTag } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useHotkey } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'

const SERVICE_TABS = [
  { href: '/erp/kitchen', label: 'Cozinha' },
  { href: '/erp/pickup', label: 'Retirada' },
]

const sortQueue = (a: Order, b: Order) => Number(b.priority) - Number(a.priority) || a.createdAt.localeCompare(b.createdAt)

/* ====================== Kitchen (KDS) ====================== */

export function KitchenScreen() {
  return (
    <ModuleGate requires="food.kitchen">
      <KitchenInner />
    </ModuleGate>
  )
}

function KitchenInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(15_000)
  const d = derive(state)
  const [fulfillment, setFulfillment] = useState<'all' | Order['fulfillment']>('all')
  const [focus, setFocus] = useState(false)
  const alertMin = state.settings.defaults.kitchenAlertMinutes
  const pool = state.orders.filter((o) => fulfillment === 'all' || o.fulfillment === fulfillment)
  const queue = pool.filter((o) => o.status === 'confirmed' || o.status === 'pending').sort(sortQueue)
  const cooking = pool.filter((o) => o.status === 'preparing').sort(sortQueue)
  const ready = pool.filter((o) => o.status === 'ready').sort((a, b) => (b.readyAt ?? '').localeCompare(a.readyAt ?? ''))

  // Aggregated "what to cook" view: sum of items across everything in preparation.
  const toCook = new Map<string, number>()
  for (const o of cooking) for (const it of o.items) toCook.set(it.variantId, (toCook.get(it.variantId) ?? 0) + it.quantity)

  useHotkey('Escape', () => setFocus(false), { enabled: focus })

  const advance = (o: Order) => {
    const to = o.status === 'preparing' ? 'ready' : 'preparing'
    actions.setOrderStatus(o.id, to)
    undoToast(`#${o.number} ${to === 'ready' ? 'pronto para retirada' : 'em preparo'}`)
  }

  const ticket = (o: Order) => {
    const ref = o.status === 'preparing' ? o.updatedAt : o.createdAt
    const mins = minutesSince(ref, now)
    const late = o.status !== 'ready' && mins >= alertMin
    const warn = o.status !== 'ready' && mins >= alertMin * 0.7
    return (
      <li key={o.id}>
        <article
          aria-label={`Pedido ${o.number}`}
          className={cn(
            'flex flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-elev-1 transition-colors',
            late ? 'border-destructive' : warn ? 'border-warning' : o.priority ? 'border-border-strong' : 'border-border',
            o.simulated && 'bg-hatch',
          )}
        >
          <header className={cn('flex items-center gap-2 px-4 py-2.5', late ? 'bg-destructive text-background' : warn ? 'bg-warning/20' : 'bg-sunken')}>
            <span className="tabular font-display text-2xl font-bold">#{o.number}</span>
            <span className="min-w-0 truncate text-sm font-medium">{customerLabel(o, d)}</span>
            <span className={cn('tabular ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold', late && 'motion-safe:animate-pulse')}>
              <Timer className="size-3.5" aria-hidden="true" />
              {o.status === 'ready' && o.readyAt ? fmtTime(o.readyAt) : `${mins} min`}
            </span>
          </header>
          <div className="flex flex-wrap gap-1.5 px-4 pt-3">
            <Badge tone="neutral">{FULFILLMENT[o.fulfillment]}</Badge>
            {o.priority && <PriorityTag />}
            {o.simulated && <SimulationTag />}
          </div>
          <ul className="flex flex-col gap-1.5 px-4 py-3">
            {o.items.map((it, i) => (
              <li key={i} className="flex flex-col">
                <span className="flex gap-2 text-[15px] font-semibold leading-snug">
                  <span className="tabular min-w-6 text-foreground">{it.quantity}×</span>
                  {itemLabel(it, d)}
                </span>
                {it.notes && <span className="pl-8 text-sm font-medium text-warning">{it.notes}</span>}
              </li>
            ))}
          </ul>
          {o.notes && <p className="mx-4 mb-3 rounded-lg bg-warning/12 px-3 py-2 text-sm font-medium">{o.notes}</p>}
          <footer className="mt-auto flex flex-wrap gap-2 border-t border-border p-3">
            {o.status === 'ready' ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  className="grow basis-32"
                  icon={<Bell aria-hidden="true" />}
                  onClick={() => {
                    actions.callOrder(o.id)
                    undoToast(`#${o.number} chamado no display`)
                  }}
                >
                  {o.calledAt ? 'Chamar de novo' : 'Chamar'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="grow basis-28"
                  icon={<PackageCheck aria-hidden="true" />}
                  onClick={() => {
                    actions.setOrderStatus(o.id, 'completed')
                    undoToast(`#${o.number} entregue`)
                  }}
                >
                  Entregue
                </Button>
              </>
            ) : (
              <>
                <Button variant={o.status === 'preparing' ? 'primary' : 'ink'} size="md" className="flex-1" icon={o.status === 'preparing' ? <Check aria-hidden="true" /> : <ChefHat aria-hidden="true" />} onClick={() => advance(o)}>
                  {o.status === 'preparing' ? 'Pronto' : 'Começar'}
                </Button>
                <Button variant="ghost" size="icon" onClick={() => actions.togglePriority(o.id)} aria-label={o.priority ? 'Remover prioridade' : 'Priorizar'} aria-pressed={o.priority}>
                  <Flag aria-hidden="true" className={cn(o.priority && 'fill-current')} />
                </Button>
              </>
            )}
          </footer>
        </article>
      </li>
    )
  }

  const board = (
    <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-3 xl:gap-5">
      <KdsColumn title="Na fila" count={queue.length} dot="bg-info">
        {queue.length ? queue.map(ticket) : <ColEmpty text="Nenhum pedido aguardando." />}
      </KdsColumn>
      <KdsColumn title="Preparando" count={cooking.length} dot="bg-primary">
        {cooking.length ? cooking.map(ticket) : <ColEmpty text="Fogão livre." />}
      </KdsColumn>
      <KdsColumn title="Prontos" count={ready.length} dot="bg-success">
        {ready.length ? ready.map(ticket) : <ColEmpty text="Nada esperando retirada." />}
      </KdsColumn>
    </div>
  )

  const controls = (
    <div className="flex flex-wrap items-center gap-3">
      <SegmentedControl
        label="Tipo de entrega"
        size="sm"
        value={fulfillment}
        onValueChange={setFulfillment}
        options={[
          { value: 'all', label: 'Todos' },
          { value: 'pickup', label: 'Retirada' },
          { value: 'dine_in', label: 'No local' },
          { value: 'delivery', label: 'Entrega' },
        ]}
      />
      <span className="text-xs text-muted-foreground">
        Alerta após <span className="tabular font-semibold">{alertMin} min</span> · ajuste em Configurações
      </span>
    </div>
  )

  if (focus)
    return (
      <div className="fixed inset-0 z-50 flex flex-col gap-4 overflow-y-auto bg-background p-4 md:p-6" role="region" aria-label="Cozinha em tela cheia">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold">Cozinha</h1>
          <span className="tabular text-sm text-muted-foreground">{fmtTime(new Date(now).toISOString())}</span>
          <div className="ml-auto flex items-center gap-3">
            {controls}
            <Button variant="secondary" size="sm" icon={<Minimize2 aria-hidden="true" />} onClick={() => setFocus(false)}>
              Sair <Kbd className="ml-1">Esc</Kbd>
            </Button>
          </div>
        </div>
        {board}
      </div>
    )

  return (
    <PageLayout width="full">
      <PageHeader
        title="Cozinha"
        description="Tickets por ordem de chegada; prioridade sobe para o topo. A cor muda quando o pedido passa do tempo de alerta."
        actions={
          <>
            <Button variant="secondary" icon={<Maximize2 aria-hidden="true" />} onClick={() => setFocus(true)}>
              Tela cheia
            </Button>
            <LinkButton href="/erp/pickup/display" variant="ghost" icon={<MonitorPlay aria-hidden="true" />}>
              Display do cliente
            </LinkButton>
          </>
        }
        tabs={<SectionTabs items={SERVICE_TABS} active="/erp/kitchen" label="Atendimento" />}
      />
      {controls}
      {toCook.size > 0 && (
        <Panel title="Somando tudo em preparo" description="Para quem está no fogão: total por item, sem olhar ticket por ticket.">
          <ul className="flex flex-wrap gap-2">
            {[...toCook.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([variantId, n]) => {
                const pv = d.variantById.get(variantId)
                return (
                  <li key={variantId} className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 text-sm">
                    <span className="tabular flex size-7 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">{n}</span>
                    {pv ? itemLabel({ productId: pv.product.id, variantId }, d) : '?'}
                  </li>
                )
              })}
          </ul>
        </Panel>
      )}
      {board}
    </PageLayout>
  )
}

function KdsColumn({ title, count, dot, children }: { title: string; count: number; dot: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <span className={cn('size-2.5 rounded-full', dot)} aria-hidden="true" />
        {title}
        <span className="tabular rounded-full bg-muted px-2 text-xs">{count}</span>
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{children}</ul>
    </section>
  )
}

function ColEmpty({ text }: { text: string }) {
  return <li className="rounded-2xl border-2 border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground sm:col-span-2 xl:col-span-1">{text}</li>
}

/* ====================== Pickup counter ====================== */

export function PickupScreen() {
  return (
    <ModuleGate requires="fulfillment.pickup">
      <PickupInner />
    </ModuleGate>
  )
}

function PickupInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(30_000)
  const d = derive(state)
  const [q, setQ] = useState('')
  const match = (o: Order) => !q.trim() || `#${o.number} ${o.number} ${customerLabel(o, d)}`.toLowerCase().includes(q.trim().toLowerCase().replace(/^#/, ''))
  const ready = state.orders.filter((o) => o.status === 'ready' && o.fulfillment !== 'delivery' && match(o)).sort((a, b) => (a.readyAt ?? '').localeCompare(b.readyAt ?? ''))
  const preparing = state.orders.filter((o) => o.status === 'preparing' && o.fulfillment !== 'delivery' && match(o))
  const delivered = state.orders
    .filter((o) => o.status === 'completed' && o.completedAt && now - Date.parse(o.completedAt) < 3 * 3600_000)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    .slice(0, 8)

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Retirada"
        description="O balcão de entrega: confirme o número, chame no display e entregue. Pedidos esperando há mais tempo aparecem primeiro."
        actions={
          <LinkButton href="/erp/pickup/display" variant="primary" icon={<Expand aria-hidden="true" />}>
            Abrir display
          </LinkButton>
        }
        tabs={<SectionTabs items={SERVICE_TABS} active="/erp/pickup" label="Atendimento" />}
      />
      <SearchInput value={q} onValueChange={setQ} placeholder="Número do pedido ou nome do cliente" className="max-w-md" autoFocus />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label="Prontos para retirada" className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-semibold">
            Prontos <span className="tabular text-muted-foreground">({ready.length})</span>
          </h2>
          {ready.length === 0 ? (
            <EmptyState variant="no-results" title={q ? 'Nenhum pedido pronto com essa busca' : 'Nenhum pedido esperando'} description="Quando a cozinha marcar como pronto, ele aparece aqui e no display." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {ready.map((o) => {
                const waiting = o.readyAt ? minutesSince(o.readyAt, now) : 0
                return (
                  <li key={o.id} className={cn('flex flex-col gap-3 rounded-2xl border-2 bg-card p-4 shadow-elev-1', waiting >= 15 ? 'border-warning' : 'border-border-strong', o.simulated && 'bg-hatch')}>
                    <div className="flex items-start justify-between gap-2">
                      <MzLink href={`/erp/orders/${o.id}`} className="tabular font-display text-4xl font-bold leading-none underline-offset-4 hover:underline">
                        #{o.number}
                      </MzLink>
                      <span className={cn('tabular rounded-full px-2 py-0.5 text-xs font-semibold', waiting >= 15 ? 'bg-warning/20' : 'bg-muted')}>{waiting} min</span>
                    </div>
                    <p className="truncate font-medium">{customerLabel(o, d)}</p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{o.items.map((it) => `${it.quantity}× ${itemLabel(it, d)}`).join(', ')}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {o.calledAt ? (
                        <span className="flex items-center gap-1 font-medium text-foreground">
                          <Volume2 className="size-3.5" aria-hidden="true" /> chamado {relative(o.calledAt, now)}
                        </span>
                      ) : (
                        'ainda não chamado'
                      )}
                      {o.payment.status !== 'paid' && <Badge tone="warning">cobrar na entrega</Badge>}
                    </div>
                    <div className="mt-auto flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        icon={<Bell aria-hidden="true" />}
                        onClick={() => {
                          actions.callOrder(o.id)
                          undoToast(`#${o.number} chamado`)
                        }}
                      >
                        Chamar
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        icon={<PackageCheck aria-hidden="true" />}
                        onClick={() => {
                          actions.setOrderStatus(o.id, 'completed')
                          undoToast(`#${o.number} entregue a ${customerLabel(o, d)}`)
                        }}
                      >
                        Entregar
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <aside className="flex flex-col gap-4">
          <Panel title="Ainda na cozinha" description="Para responder “falta muito?”.">
            {preparing.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nada em preparo.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {preparing.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2">
                    <span className="tabular font-semibold">#{o.number}</span>
                    <span className="flex-1 truncate">{customerLabel(o, d)}</span>
                    <span className="tabular text-muted-foreground">{minutesSince(o.updatedAt, now)} min</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Entregues recentemente">
            {delivered.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma entrega nas últimas 3 horas.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {delivered.map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <Check className="size-3.5 text-success" aria-hidden="true" />
                    <span className="tabular font-semibold">#{o.number}</span>
                    <span className="flex-1 truncate text-muted-foreground">{customerLabel(o, d)}</span>
                    <span className="tabular text-xs text-muted-foreground">{o.completedAt ? fmtTime(o.completedAt) : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </PageLayout>
  )
}

/* ====================== Customer-facing display ====================== */

export function PickupDisplay() {
  const state = useErp()
  const now = useNow(10_000)
  const d = derive(state)
  const preparing = state.orders.filter((o) => o.status === 'preparing' || o.status === 'confirmed').sort(sortQueue).slice(0, 12)
  const ready = state.orders.filter((o) => o.status === 'ready').sort((a, b) => (b.calledAt ?? b.readyAt ?? '').localeCompare(a.calledAt ?? a.readyAt ?? ''))
  const spotlight = ready.find((o) => o.calledAt && now - Date.parse(o.calledAt) < 90_000)
  const firstName = (o: Order) => customerLabel(o, d).split(' ')[0]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground" role="region" aria-label="Display de retirada">
      <header className="flex items-center justify-between gap-4 border-b-2 border-border-strong px-6 py-4 md:px-10">
        <span className="font-display text-2xl font-bold tracking-tight">Acompanhe seu pedido</span>
        <span className="tabular font-display text-2xl font-semibold">{fmtTime(new Date(now).toISOString())}</span>
        <MzLink href="/erp/pickup" className="inline-flex size-10 items-center justify-center rounded-full border border-border hover:bg-accent" aria-label="Fechar display">
          <X className="size-5" aria-hidden="true" />
        </MzLink>
      </header>
      {spotlight && (
        <div role="status" aria-live="assertive" className="flex items-center justify-center gap-6 bg-primary px-6 py-6 text-primary-foreground motion-safe:animate-in motion-safe:fade-in">
          <Bell className="size-10 motion-safe:animate-bounce" aria-hidden="true" />
          <span className="font-display text-5xl font-bold md:text-7xl">
            #{spotlight.number} <span className="font-semibold">{firstName(spotlight)}</span>
          </span>
        </div>
      )}
      <div className="grid min-h-0 flex-1 md:grid-cols-[2fr_3fr]">
        <section aria-label="Preparando" className="flex flex-col gap-4 border-b-2 border-border-strong p-6 md:border-b-0 md:border-r-2 md:p-10">
          <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-muted-foreground">Preparando</h2>
          <ul className="grid grid-cols-3 gap-3 md:grid-cols-3">
            {preparing.map((o) => (
              <li key={o.id} className="tabular rounded-xl bg-sunken py-4 text-center font-display text-3xl font-bold text-muted-foreground">
                {o.number}
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Pronto para retirar" className="flex flex-col gap-4 p-6 md:p-10">
          <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-success">Pronto · retire no balcão</h2>
          {ready.length === 0 ? (
            <p className="text-2xl text-muted-foreground">Seu pedido aparece aqui quando estiver pronto.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {ready.map((o) => (
                <li key={o.id} className={cn('flex flex-col items-center gap-1 rounded-2xl border-2 py-5', o.id === spotlight?.id ? 'border-border-strong bg-primary text-primary-foreground shadow-hard' : 'border-success bg-success/10')}>
                  <span className="tabular font-display text-5xl font-bold">{o.number}</span>
                  <span className="text-lg font-medium">{firstName(o)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
