'use client'

import { ArrowRight, Bike, MapPin, Pencil, Plus, RotateCcw, TriangleAlert } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { isDeliveryOpen, nextDeliveryStep } from '@/domain/operations/rules'
import { centsToInput, fmtTime, minutesSince, money, parseMoney, relative } from '@/formatters'
import { derive, itemLabel, orderTotalOf } from '@/mocks/selectors'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Courier, Delivery, DeliveryStatus, DeliveryZone } from '@/mocks/types'
import { ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, Select, Switch, Textarea } from '@matriz/primitives'
import { DELIVERY_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { Timeline } from '@matriz/ui'
import { cn, MzLink } from '@matriz/react-utils'

const BOARD: DeliveryStatus[] = ['awaiting_pick', 'ready', 'assigned', 'en_route']
const NEXT_LABEL: Partial<Record<DeliveryStatus, string>> = { awaiting_pick: 'Liberar p/ despacho', ready: 'Atribuir', assigned: 'Saiu para entrega', en_route: 'Marcar entregue' }
const VEHICLE: Record<Courier['vehicle'], string> = { moto: 'Moto', bike: 'Bicicleta', car: 'Carro' }

export function DeliveryScreen() {
  return (
    <ModuleGate requires="fulfillment.delivery">
      <DeliveryHome />
    </ModuleGate>
  )
}

function DeliveryHome() {
  const state = useErp()
  const params = useSearchParams()
  const initial = params.get('tab')
  const [tab, setTab] = useState<'board' | 'zones' | 'couriers'>(initial === 'zones' || initial === 'couriers' ? initial : 'board')
  const open = state.deliveries.filter((d) => isDeliveryOpen(d.status))
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Delivery"
        description="Do pedido à porta do cliente. A taxa de entrega fica separada do valor dos itens."
        tabs={
          <Tabs
            label="Delivery"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'board', label: 'Despacho', count: open.length },
              { value: 'zones', label: 'Regiões e taxas', count: state.deliveryZones.length },
              { value: 'couriers', label: 'Entregadores', count: state.couriers.length },
            ]}
          />
        }
      />
      <Callout tone="simulation">Entregador, rastreio e previsão de chegada são demonstrativos: não há GPS nem app de entrega conectado.</Callout>
      {tab === 'board' ? <Board /> : tab === 'zones' ? <Zones /> : <Couriers />}
    </PageLayout>
  )
}

function Board() {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const router = useRouter()
  const now = useNow(30_000)
  const d = derive(state)
  const zone = new Map(state.deliveryZones.map((z) => [z.id, z]))
  const order = new Map(state.orders.map((o) => [o.id, o]))
  const available = state.couriers.filter((c) => c.status !== 'off')
  const closedToday = state.deliveries.filter((x) => !isDeliveryOpen(x.status) && now - new Date(x.timeline[0]?.at ?? x.createdAt).getTime() < 24 * 3600_000)
  const advance = (x: Delivery) => {
    const r = actions.advanceDelivery(x.id)
    if (!r.ok) toast({ title: 'Ainda não dá', description: r.error, tone: 'warning', action: { label: 'Abrir entrega', onClick: () => router.push(`/erp/delivery/${x.id}`) } })
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-4">
        {BOARD.map((status) => {
          const list = state.deliveries.filter((x) => x.status === status).toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
          return (
            <section key={status} className="flex flex-col gap-3 rounded-2xl bg-sunken/60 p-3" aria-label={DELIVERY_STATUS[status].label}>
              <h2 className="flex items-center justify-between px-1 text-sm font-semibold">
                {DELIVERY_STATUS[status].label}
                <span className="tabular text-muted-foreground">{list.length}</span>
              </h2>
              {list.length === 0 && <p className="px-1 pb-2 text-sm text-muted-foreground">Nada aqui.</p>}
              {list.map((x) => {
                const o = order.get(x.orderId)
                const z = x.zoneId ? zone.get(x.zoneId) : null
                const mins = minutesSince(x.createdAt, now)
                const late = z ? mins > z.etaMin + 15 : false
                const step = nextDeliveryStep(x)
                return (
                  <article key={x.id} className={cn('flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-elev-1', late ? 'border-destructive/50' : 'border-border')}>
                    <div className="flex items-start justify-between gap-2">
                      <MzLink href={`/erp/delivery/${x.id}`} className="font-semibold underline-offset-4 hover:underline">
                        Pedido #{o?.number}
                      </MzLink>
                      <span className={cn('tabular text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{mins} min</span>
                    </div>
                    <p className="text-sm">{o ? (o.customerName ?? 'Cliente sem cadastro') : '—'}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {x.address.street ? `${x.address.neighborhood || z?.name}` : <span className="font-medium text-warning">Endereço pendente</span>}
                      {z && <span>· taxa {money(x.feeCents)}</span>}
                    </p>
                    {o && <p className="truncate text-xs text-muted-foreground">{o.items.map((it) => `${it.quantity}× ${itemLabel(it, d)}`).join(', ')}</p>}
                    {status === 'ready' ? (
                      <Select
                        size="sm"
                        aria-label={`Entregador do pedido ${o?.number}`}
                        value=""
                        placeholder="Atribuir entregador…"
                        onChange={(e) => {
                          const r = actions.assignCourier(x.id, e.target.value)
                          if (!r.ok) toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                        }}
                        options={available.map((c) => ({ value: c.id, label: `${c.name}${c.status === 'busy' ? ' (em rota)' : ''}` }))}
                      />
                    ) : (
                      step && (
                        <Button size="sm" variant={'blocked' in step ? 'secondary' : 'primary'} icon={<ArrowRight aria-hidden="true" />} onClick={() => advance(x)}>
                          {NEXT_LABEL[status]}
                        </Button>
                      )
                    )}
                    {x.courierId && <p className="text-xs text-muted-foreground">Com {state.couriers.find((c) => c.id === x.courierId)?.name}</p>}
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>
      <Panel title="Encerradas nas últimas 24 h" flush>
        {closedToday.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Nenhuma ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {closedToday.map((x) => (
              <li key={x.id}>
                <MzLink href={`/erp/delivery/${x.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-accent">
                  <span className="font-medium">Pedido #{order.get(x.orderId)?.number}</span>
                  <span className="flex-1 truncate text-sm text-muted-foreground">{x.address.street || 'Sem endereço'}</span>
                  {x.failReason && <span className="text-sm text-destructive">{x.failReason}</span>}
                  <VocabBadge meta={DELIVERY_STATUS[x.status]} />
                </MzLink>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function Zones() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [editing, setEditing] = useState<DeliveryZone | 'new' | null>(null)
  return (
    <Panel
      flush
      title="Regiões"
      description="Cada região tem taxa e prazo próprios. Pausar uma região impede novos endereços nela."
      actions={
        <Button size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing('new')}>
          Nova região
        </Button>
      }
    >
      <ul className="divide-y divide-border">
        {state.deliveryZones.map((z) => (
          <li key={z.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{z.name}</p>
              <p className="truncate text-sm text-muted-foreground">{z.neighborhoods.join(', ')}</p>
            </div>
            <span className="tabular text-sm">{money(z.feeCents)}</span>
            <span className="text-sm text-muted-foreground">~{z.etaMin} min</span>
            <Switch
              checked={z.active}
              onCheckedChange={() => {
                actions.toggleZone(z.id)
                undoToast(z.active ? 'Região pausada' : 'Região reativada', z.name)
              }}
              label={z.active ? 'Atendendo' : 'Pausada'}
            />
            <Button variant="ghost" size="icon-sm" onClick={() => setEditing(z)} aria-label={`Editar ${z.name}`}>
              <Pencil aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {editing && <ZoneDialog zone={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Panel>
  )
}

function ZoneDialog({ zone, onClose }: { zone: DeliveryZone | null; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [name, setName] = useState(zone?.name ?? '')
  const [hoods, setHoods] = useState(zone?.neighborhoods.join(', ') ?? '')
  const [fee, setFee] = useState(zone ? centsToInput(zone.feeCents) : '')
  const [eta, setEta] = useState(zone?.etaMin ?? 30)
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={zone ? `Editar ${zone.name}` : 'Nova região'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const cents = parseMoney(fee)
              if (cents === null) return setError('Taxa inválida.')
              const r = actions.saveZone({ id: zone?.id, name: name.trim(), neighborhoods: hoods.split(',').map((h) => h.trim()).filter(Boolean), feeCents: cents, etaMin: eta, active: zone?.active ?? true })
              if (!r.ok) return setError(r.error)
              undoToast(zone ? 'Região atualizada' : 'Região criada', name.trim())
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <Field label="Nome" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Bairros" hint="Separe por vírgula.">
          <Input value={hoods} onChange={(e) => setHoods(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Taxa de entrega" required>
            <Input value={fee} onChange={(e) => setFee(e.target.value)} prefix="R$" inputMode="decimal" />
          </Field>
          <Field label="Prazo estimado">
            <Input type="number" min={5} value={eta} onChange={(e) => setEta(Number(e.target.value) || 0)} suffix="min" />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}

function Couriers() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [vehicle, setVehicle] = useState<Courier['vehicle']>('moto')
  const [error, setError] = useState<string | null>(null)
  return (
    <Panel
      flush
      title="Entregadores"
      description="Disponibilidade é manual. “Parceiro de app” é só um rótulo: nenhuma plataforma está conectada."
      actions={
        <Button size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
          Cadastrar
        </Button>
      }
    >
      <ul className="divide-y divide-border">
        {state.couriers.map((c) => {
          const active = state.deliveries.filter((x) => x.courierId === c.id && ['assigned', 'en_route'].includes(x.status)).length
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
              <Bike className="size-5 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-medium">
                  {c.name}
                  {c.partner && <Badge tone="simulation">Demonstração</Badge>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {VEHICLE[c.vehicle]} · {c.phone} · {active} em andamento
                </p>
              </div>
              <Select
                size="sm"
                aria-label={`Disponibilidade de ${c.name}`}
                value={c.status}
                onChange={(e) => {
                  actions.setCourierStatus(c.id, e.target.value as Courier['status'])
                  undoToast('Disponibilidade atualizada', c.name)
                }}
                options={[
                  { value: 'available', label: 'Disponível' },
                  { value: 'busy', label: 'Em rota' },
                  { value: 'off', label: 'Fora de serviço' },
                ]}
              />
            </li>
          )
        })}
      </ul>
      <Dialog
        open={adding}
        onOpenChange={setAdding}
        title="Cadastrar entregador"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const r = actions.saveCourier({ name, phone, vehicle, partner: false })
                if (!r.ok) return setError(r.error)
                undoToast('Entregador cadastrado', name.trim())
                setAdding(false)
                setName('')
                setPhone('')
                setError(null)
              }}
            >
              Cadastrar
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {error && <Callout tone="danger">{error}</Callout>}
          <Field label="Nome" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Telefone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
            </Field>
            <Field label="Veículo">
              <Select value={vehicle} onChange={(e) => setVehicle(e.target.value as Courier['vehicle'])} options={Object.entries(VEHICLE).map(([value, label]) => ({ value, label }))} />
            </Field>
          </div>
        </div>
      </Dialog>
    </Panel>
  )
}

/* ====================================================================== */
/* Detail                                                                 */
/* ====================================================================== */

export function DeliveryDetail({ id }: { id: string }) {
  return (
    <ModuleGate requires="fulfillment.delivery">
      <Detail id={id} />
    </ModuleGate>
  )
}

function Detail({ id }: { id: string }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const x = state.deliveries.find((v) => v.id === id)
  const [street, setStreet] = useState(x?.address.street ?? '')
  const [neighborhood, setNeighborhood] = useState(x?.address.neighborhood ?? '')
  const [reference, setReference] = useState(x?.address.reference ?? '')
  const [zoneId, setZoneId] = useState(x?.zoneId ?? '')
  const [failing, setFailing] = useState(false)
  const [reason, setReason] = useState('')
  if (!x) return <RecordNotFound entity="Entrega" backHref="/erp/delivery" backLabel="Voltar para o delivery" />
  const d = derive(state)
  const o = state.orders.find((v) => v.id === x.orderId)
  const itemsTotal = o ? orderTotalOf(o) : 0
  const step = nextDeliveryStep(x)
  const open = isDeliveryOpen(x.status)
  const memberName = (mid: string | null) => (mid ? state.members.find((m) => m.id === mid)?.name : 'Sistema')
  const zoneOptions = state.deliveryZones.filter((z) => z.active || z.id === x.zoneId).map((z) => ({ value: z.id, label: `${z.name} · ${money(z.feeCents)}${z.active ? '' : ' (pausada)'}` }))
  const addressDirty = street !== x.address.street || neighborhood !== x.address.neighborhood || reference !== x.address.reference || zoneId !== (x.zoneId ?? '')
  return (
    <PageLayout>
      <PageHeader
        title={`Entrega do pedido #${o?.number ?? '—'}`}
        description={o ? `${o.customerName ?? 'Cliente sem cadastro'} · pedido às ${fmtTime(o.createdAt)}` : undefined}
        meta={<VocabBadge meta={DELIVERY_STATUS[x.status]} />}
        actions={
          <>
            {o && (
              <MzLink href={`/erp/orders/${o.id}`} className="text-sm font-medium underline-offset-4 hover:underline">
                Ver pedido
              </MzLink>
            )}
            {x.status === 'failed' && (
              <Button variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={() => { actions.retryDelivery(x.id); undoToast('Voltou para despacho') }}>
                Nova tentativa
              </Button>
            )}
            {open && step && !('blocked' in step) && x.status !== 'ready' && (
              <Button
                variant="primary"
                icon={<ArrowRight aria-hidden="true" />}
                onClick={() => {
                  const r = actions.advanceDelivery(x.id)
                  if (!r.ok) return toast({ title: 'Ainda não dá', description: r.error, tone: 'warning' })
                  undoToast(NEXT_LABEL[x.status] ?? 'Atualizado')
                }}
              >
                {NEXT_LABEL[x.status]}
              </Button>
            )}
          </>
        }
      />
      {step && 'blocked' in step && <Callout tone="warning" icon={<TriangleAlert aria-hidden="true" />}>{step.blocked}</Callout>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Endereço" description="Precisa estar completo antes do despacho.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Rua e número" required>
                <Input value={street} onChange={(e) => setStreet(e.target.value)} disabled={!open} />
              </Field>
              <Field label="Bairro">
                <Input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} disabled={!open} />
              </Field>
              <Field label="Região de entrega" required>
                <Select value={zoneId} placeholder="Escolha…" onChange={(e) => setZoneId(e.target.value)} options={zoneOptions} disabled={!open} />
              </Field>
              <Field label="Referência" optional>
                <Input value={reference} onChange={(e) => setReference(e.target.value)} disabled={!open} />
              </Field>
            </div>
            {open && (
              <div className="mt-4 flex justify-end">
                <Button
                  variant="secondary"
                  disabled={!addressDirty}
                  onClick={() => {
                    const r = actions.updateDeliveryAddress(x.id, { street, neighborhood, reference, zoneId })
                    if (!r.ok) return toast({ title: 'Confira o endereço', description: r.error, tone: 'error' })
                    undoToast('Endereço salvo')
                  }}
                >
                  Salvar endereço
                </Button>
              </div>
            )}
          </Panel>
          <Panel title="Linha do tempo">
            <Timeline items={x.timeline.map((h, i) => ({ id: String(i), title: h.text, time: relative(h.at), actor: memberName(h.actorId), tone: h.tone }))} />
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Valores">
            <dl className="flex flex-col gap-2 text-sm">
              {o?.items.map((it) => (
                <div key={it.variantId} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">
                    {it.quantity}× {itemLabel(it, d)}
                  </dt>
                  <dd className="tabular">{money(it.quantity * it.unitPriceCents)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-border pt-2">
                <dt>Itens</dt>
                <dd className="tabular font-medium">{money(itemsTotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Taxa de entrega</dt>
                <dd className="tabular font-medium">{x.zoneId ? money(x.feeCents) : 'a definir'}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
                <dt>Total a cobrar</dt>
                <dd className="tabular">{money(itemsTotal + x.feeCents)}</dd>
              </div>
            </dl>
            {itemsTotal < state.operations.deliveryMinOrderCents && <p className="mt-3 text-xs text-warning">Abaixo do pedido mínimo de {money(state.operations.deliveryMinOrderCents)} para entrega.</p>}
          </Panel>
          <Panel title="Entregador">
            {open ? (
              <Select
                aria-label="Entregador"
                value={x.courierId ?? ''}
                placeholder="Escolha…"
                onChange={(e) => {
                  const r = actions.assignCourier(x.id, e.target.value)
                  if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                  undoToast('Entregador atribuído')
                }}
                options={state.couriers.filter((c) => c.status !== 'off' || c.id === x.courierId).map((c) => ({ value: c.id, label: c.name }))}
              />
            ) : (
              <p className="text-sm">{state.couriers.find((c) => c.id === x.courierId)?.name ?? 'Nenhum'}</p>
            )}
            {open && ['assigned', 'en_route'].includes(x.status) && (
              <Button variant="danger-ghost" size="sm" className="mt-3" onClick={() => { setReason(''); setFailing(true) }}>
                Registrar falha na entrega
              </Button>
            )}
          </Panel>
        </div>
      </div>
      <Dialog
        open={failing}
        onOpenChange={setFailing}
        title="Registrar falha"
        description="O pedido não é cancelado. Você pode tentar de novo depois."
        footer={
          <>
            <Button variant="ghost" onClick={() => setFailing(false)}>
              Voltar
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              onClick={() => {
                const r = actions.failDelivery(x.id, reason)
                if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                setFailing(false)
                undoToast('Falha registrada')
              }}
            >
              Registrar
            </Button>
          </>
        }
      >
        <Field label="O que aconteceu?" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: ninguém atendeu no endereço" />
        </Field>
      </Dialog>
    </PageLayout>
  )
}
