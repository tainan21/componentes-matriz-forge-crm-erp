'use client'

import { Ban, Bell, ChefHat, Flag, MoreHorizontal, PackageCheck, Printer, RotateCcw, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { fmtDateTime, fmtTime, minutesSince, money, relative } from '@/formatters'
import { customerLabel, derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Order, OrderStatus } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, DescriptionList, Dialog, Menu, PageHeader, PageLayout, Panel, Stepper, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, CurrencyInput, Field, Select, Switch, Textarea } from '@matriz/primitives'
import { CHANNEL, FULFILLMENT, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, PriorityTag, ProductThumb, RETURN_STATUS, SimulationTag, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink } from '@matriz/react-utils'
import { Timeline } from '@matriz/ui'

const FLOW: OrderStatus[] = ['confirmed', 'preparing', 'ready', 'completed']
const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; icon: React.ReactNode }>> = {
  pending: { to: 'confirmed', label: 'Confirmar pedido', icon: <PackageCheck aria-hidden="true" /> },
  confirmed: { to: 'preparing', label: 'Enviar à cozinha', icon: <ChefHat aria-hidden="true" /> },
  preparing: { to: 'ready', label: 'Marcar pronto', icon: <Bell aria-hidden="true" /> },
  ready: { to: 'completed', label: 'Entregar ao cliente', icon: <PackageCheck aria-hidden="true" /> },
}
export const CANCEL_REASONS = ['Cliente desistiu', 'Item indisponível', 'Pedido duplicado', 'Erro no lançamento', 'Pagamento não aprovado', 'Outro motivo']

export function OrderDetail({ orderId }: { orderId: string }) {
  const state = useErp()
  const order = state.orders.find((o) => o.id === orderId)
  return (
    <ModuleGate module="orders">
      {order ? <OrderDetailInner order={order} /> : <RecordNotFound entity="Pedido" backHref="/erp/orders" backLabel="Voltar para pedidos" />}
    </ModuleGate>
  )
}

function OrderDetailInner({ order }: { order: Order }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(30_000)
  const d = derive(state)
  const [canceling, setCanceling] = useState(false)
  const [returning, setReturning] = useState(false)
  const total = d.orderTotal.get(order.id) ?? 0
  const subtotal = total + order.discountCents
  const next = NEXT[order.status]
  const customer = order.customerId ? d.customerById.get(order.customerId) : null
  const returns = state.returns.filter((r) => r.orderId === order.id)
  const cats = new Map(state.categories.map((c) => [c.id, c.color]))
  const stepIdx = order.status === 'pending' ? -1 : FLOW.indexOf(order.status)
  const open = !['completed', 'canceled'].includes(order.status)
  const unavailable = order.items.filter((it) => {
    const v = d.variantById.get(it.variantId)?.variant
    return open && v && !v.available
  })

  return (
    <PageLayout>
      <PageHeader
        eyebrow={`${CHANNEL[order.channel]} · ${FULFILLMENT[order.fulfillment]}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Pedido <span className="tabular">#{order.number}</span>
          </span>
        }
        description={`${customerLabel(order, d)} · criado ${relative(order.createdAt, now)} (${fmtDateTime(order.createdAt)})`}
        meta={
          <>
            <VocabBadge meta={ORDER_STATUS[order.status]} pulse={order.status === 'preparing'} />
            <VocabBadge meta={PAYMENT_STATUS[order.payment.status]} />
            {order.simulated && <SimulationTag />}
            {order.priority && <PriorityTag />}
            {order.status === 'preparing' && <Badge tone="neutral">{minutesSince(order.updatedAt, now)} min na cozinha</Badge>}
          </>
        }
        actions={
          <>
            <LinkButton href={`/erp/orders/${order.id}/comanda`} variant="ghost" icon={<Printer aria-hidden="true" />}>
              Comanda
            </LinkButton>
            {next && (
              <Button
                variant="primary"
                icon={next.icon}
                onClick={() => {
                  actions.setOrderStatus(order.id, next.to)
                  undoToast(`#${order.number}: ${ORDER_STATUS[next.to].label.toLowerCase()}`)
                }}
              >
                {next.label}
              </Button>
            )}
            <Menu
              label="Mais ações do pedido"
              trigger={(p) => (
                <Button variant="secondary" size="icon" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" aria-controls={p['aria-controls']} aria-label="Mais ações">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              )}
              items={[
                { label: order.priority ? 'Remover prioridade' : 'Marcar como prioridade', icon: <Flag aria-hidden="true" />, onSelect: () => actions.togglePriority(order.id), disabled: !open },
                { label: 'Chamar no display', icon: <Bell aria-hidden="true" />, onSelect: () => { actions.callOrder(order.id); undoToast(`#${order.number} chamado no display`) }, disabled: order.status !== 'ready' },
                { label: 'Abrir devolução', icon: <RotateCcw aria-hidden="true" />, onSelect: () => setReturning(true), disabled: order.payment.status !== 'paid' || order.simulated },
                { label: 'Cancelar pedido', icon: <Ban aria-hidden="true" />, onSelect: () => setCanceling(true), disabled: !open, tone: 'danger' },
              ]}
            />
          </>
        }
      />

      {order.status !== 'canceled' && (
        <Stepper steps={['Confirmado', 'Em preparo', 'Pronto', 'Entregue']} current={order.status === 'completed' ? 4 : Math.max(0, stepIdx)} />
      )}
      {order.status === 'canceled' && (
        <Callout tone="danger" title="Pedido cancelado" icon={<Ban aria-hidden="true" />}>
          Motivo: {order.canceledReason ?? 'não informado'}.{order.payment.status === 'paid' && ' O pagamento continua registrado; abra uma devolução para estornar.'}
        </Callout>
      )}
      {unavailable.length > 0 && (
        <Callout tone="warning" title="Item indisponível agora">
          {unavailable.map((it) => itemLabel(it, d)).join(', ')} foi pausado depois do pedido. Combine uma troca com o cliente antes de preparar.
        </Callout>
      )}
      {order.simulated && (
        <Callout tone="simulation" title="Pedido de simulação">
          Serve para treinar. Não entra em receita, estoque, caixa ou CRM.
        </Callout>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Itens" flush>
            <ul className="divide-y divide-border">
              {order.items.map((it, i) => {
                const p = d.productById.get(it.productId)
                return (
                  <li key={`${it.variantId}-${i}`} className="flex items-center gap-4 px-5 py-3">
                    <ProductThumb name={p?.name ?? '?'} image={p?.image} color={cats.get(p?.categoryId ?? '')} />
                    <div className="min-w-0 flex-1">
                      {p ? (
                        <MzLink href={`/erp/products/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                          {itemLabel(it, d)}
                        </MzLink>
                      ) : (
                        <span className="font-medium">Produto removido</span>
                      )}
                      {it.notes && <p className="text-sm text-muted-foreground">Obs.: {it.notes}</p>}
                    </div>
                    <span className="tabular text-sm text-muted-foreground">
                      {it.quantity} × {money(it.unitPriceCents)}
                    </span>
                    <span className="tabular w-24 text-right font-semibold">{money(it.quantity * it.unitPriceCents)}</span>
                  </li>
                )
              })}
            </ul>
            <dl className="flex flex-col gap-1.5 border-t border-border bg-sunken/40 px-5 py-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd className="tabular">{money(subtotal)}</dd>
              </div>
              {order.discountCents > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <dt>Desconto</dt>
                  <dd className="tabular">−{money(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between font-display text-lg font-bold">
                <dt>Total</dt>
                <dd className="tabular">{money(total)}</dd>
              </div>
            </dl>
          </Panel>
          {order.notes && (
            <Panel title="Observação do pedido">
              <p className="text-sm leading-relaxed">{order.notes}</p>
            </Panel>
          )}
          <Panel title="Linha do tempo">
            <Timeline
              items={[...order.timeline].reverse().map((t, i) => ({
                id: `${t.at}-${i}`,
                title: t.text,
                time: fmtTime(t.at),
                actor: t.actorId ? d.memberName.get(t.actorId) : 'Sistema',
                tone: t.tone ?? 'neutral',
              }))}
            />
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel title="Pagamento">
            <DescriptionList
              columns={1}
              items={[
                { label: 'Forma', value: PAYMENT_METHOD[order.payment.method] },
                { label: 'Situação', value: <VocabBadge meta={PAYMENT_STATUS[order.payment.status]} /> },
                { label: 'Pago em', value: order.payment.paidAt ? fmtDateTime(order.payment.paidAt) : '—' },
              ]}
            />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Dados de pagamento são demonstrativos. Nenhuma cobrança real é feita no protótipo.</p>
          </Panel>
          <Panel title="Cliente">
            {customer ? (
              <div className="flex flex-col gap-3">
                <MzLink href={`/erp/customers/${customer.id}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-accent">
                  <Avatar name={customer.name} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{customer.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {customer.orderCount} pedidos · {money(customer.totalCents)}
                    </span>
                  </span>
                </MzLink>
                {customer.consent.marketing === null && <p className="text-xs text-muted-foreground">Consentimento de contato não registrado.</p>}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{order.customerName ? `${order.customerName} (sem cadastro)` : 'Cliente não identificado.'}</p>
            )}
          </Panel>
          {returns.length > 0 && (
            <Panel title="Devoluções">
              <ul className="flex flex-col gap-2 text-sm">
                {returns.map((r) => (
                  <li key={r.id}>
                    <MzLink href="/erp/returns" className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-accent">
                      <span className="tabular font-medium">{r.code}</span>
                      <span className="tabular">{money(r.amountCents)}</span>
                      <VocabBadge meta={RETURN_STATUS[r.status]} />
                    </MzLink>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
      {canceling && <CancelOrderDialog order={order} onClose={() => setCanceling(false)} />}
      {returning && <ReturnDialog order={order} total={total} onClose={() => setReturning(false)} />}
    </PageLayout>
  )
}

export function CancelOrderDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [reason, setReason] = useState(CANCEL_REASONS[0])
  const [other, setOther] = useState('')
  const final = reason === 'Outro motivo' ? other.trim() : reason
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Cancelar pedido #${order.number}?`}
      description="O pedido sai da fila e da cozinha. O motivo fica no histórico."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Manter pedido
          </Button>
          <Button
            variant="danger"
            disabled={!final}
            onClick={() => {
              actions.cancelOrder(order.id, final)
              undoToast(`Pedido #${order.number} cancelado`)
              onClose()
            }}
          >
            Cancelar pedido
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Motivo">
          <Select value={reason} onChange={(e) => setReason(e.target.value)} options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} />
        </Field>
        {reason === 'Outro motivo' && (
          <Field label="Descreva">
            <Textarea value={other} onChange={(e) => setOther(e.target.value)} rows={2} autoFocus />
          </Field>
        )}
        {order.payment.status === 'paid' && <Callout tone="warning">Este pedido já foi pago. Cancelar não estorna: abra uma devolução depois.</Callout>}
      </div>
    </Dialog>
  )
}

function ReturnDialog({ order, total, onClose }: { order: Order; total: number; onClose: () => void }) {
  const actions = useErpActions()
  const { toast } = useToast()
  const [amount, setAmount] = useState<number | null>(total)
  const [reason, setReason] = useState('Produto com problema')
  const [restock, setRestock] = useState(false)
  const invalid = !amount || amount <= 0 || amount > total
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Devolução do pedido #${order.number}`}
      description="Abre uma solicitação. O estorno só é registrado quando alguém aprovar na tela de devoluções."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<Undo2 aria-hidden="true" />}
            disabled={invalid}
            onClick={() => {
              actions.createReturn({ orderId: order.id, reason, amountCents: amount ?? 0, restock })
              toast({ title: 'Devolução aberta', description: 'Acompanhe em Devoluções.', tone: 'success' })
              onClose()
            }}
          >
            Abrir devolução
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Motivo">
          <Select value={reason} onChange={(e) => setReason(e.target.value)} options={['Produto com problema', 'Item errado', 'Atraso na entrega', 'Cobrança em duplicidade', 'Outro'].map((r) => ({ value: r, label: r }))} />
        </Field>
        <Field label="Valor a devolver" hint={`Máximo ${money(total)}`} error={amount !== null && amount > total ? 'Maior que o total do pedido' : undefined}>
          <CurrencyInput valueCents={amount} onValueChange={setAmount} />
        </Field>
        <Switch checked={restock} onCheckedChange={setRestock} label="Itens voltam para a vitrine" description="Use só para revenda lacrada. Preparados não voltam ao estoque." />
      </div>
    </Dialog>
  )
}

/* ====================== Comanda (print) ====================== */

export function OrderComanda({ orderId }: { orderId: string }) {
  const state = useErp()
  const d = derive(state)
  const order = state.orders.find((o) => o.id === orderId)
  if (!order) return <RecordNotFound entity="Pedido" backHref="/erp/orders" backLabel="Voltar para pedidos" />
  const total = d.orderTotal.get(order.id) ?? 0
  return (
    <PageLayout width="narrow">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <LinkButton href={`/erp/orders/${order.id}`} variant="ghost">
          Voltar ao pedido
        </LinkButton>
        <Button variant="primary" icon={<Printer aria-hidden="true" />} onClick={() => window.print()}>
          Imprimir comanda
        </Button>
      </div>
      <article aria-label={`Comanda do pedido ${order.number}`} className="mx-auto w-full max-w-[22rem] rounded-sm border border-dashed border-border-strong bg-card p-6 font-mono text-[13px] leading-relaxed shadow-elev-2 print:max-w-none print:border-0 print:shadow-none">
        <header className="flex flex-col items-center gap-1 border-b border-dashed border-border-strong pb-4 text-center">
          <span className="text-xs uppercase tracking-[0.25em]">Comanda</span>
          <span className="font-display text-5xl font-bold tracking-tight">#{order.number}</span>
          <span className="text-sm font-bold uppercase">{FULFILLMENT[order.fulfillment]}</span>
          {order.priority && <span className="mt-1 rounded border-2 border-current px-2 text-xs font-bold uppercase">Prioridade</span>}
          {order.simulated && <span className="mt-1 text-xs font-bold uppercase">*** Simulação ***</span>}
        </header>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 border-b border-dashed border-border-strong py-3 text-xs">
          <dt>Cliente</dt>
          <dd className="text-right font-bold">{customerLabel(order, d)}</dd>
          <dt>Hora</dt>
          <dd className="text-right">{fmtDateTime(order.createdAt)}</dd>
          <dt>Canal</dt>
          <dd className="text-right">{CHANNEL[order.channel]}</dd>
        </dl>
        <ul className="flex flex-col gap-2 border-b border-dashed border-border-strong py-3">
          {order.items.map((it, i) => (
            <li key={i}>
              <div className="flex gap-2 text-base font-bold">
                <span className="tabular">{it.quantity}×</span>
                <span className="flex-1">{itemLabel(it, d)}</span>
              </div>
              {it.notes && <p className="pl-7 text-xs">{'>'} {it.notes}</p>}
            </li>
          ))}
        </ul>
        {order.notes && <p className="border-b border-dashed border-border-strong py-3 text-sm font-bold">OBS: {order.notes}</p>}
        <footer className="flex flex-col gap-1 pt-3 text-xs">
          <div className="flex justify-between">
            <span>Pagamento</span>
            <span>
              {PAYMENT_METHOD[order.payment.method]} · {PAYMENT_STATUS[order.payment.status].label}
            </span>
          </div>
          <div className={cn('flex justify-between text-base font-bold')}>
            <span>Total</span>
            <span className="tabular">{money(total)}</span>
          </div>
          <p className="mt-3 text-center text-[11px]">Documento interno · sem valor fiscal</p>
        </footer>
      </article>
    </PageLayout>
  )
}
