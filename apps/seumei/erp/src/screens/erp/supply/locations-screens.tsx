'use client'

import { ArrowLeftRight, ArrowRight, MapPin, Plus, Send, Trash2, Warehouse } from 'lucide-react'
import { useState } from 'react'
import { locationBalances } from '@/domain/operations/rules'
import { decimal, relative } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { ErpState, StockLocation } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, Select, Switch, Textarea } from '@matriz/primitives'
import { TRANSFER_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { EmptyState, Timeline } from '@matriz/ui'
import { cn, MzLink } from '@matriz/react-utils'

const KIND: Record<StockLocation['kind'], string> = { store: 'Loja', warehouse: 'Depósito', kitchen: 'Cozinha central' }

function useBalances(state: ErpState) {
  const d = derive(state)
  const totals = new Map([...d.ingredientById.values()].map((i) => [i.id, i.balance]))
  return { d, balances: locationBalances(state, totals) }
}

/* ====================================================================== */
/* Locais                                                                 */
/* ====================================================================== */

export function LocationsScreen() {
  return (
    <ModuleGate requires="stock.locations">
      <Locations />
    </ModuleGate>
  )
}

function Locations() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const { d, balances } = useBalances(state)
  const [selected, setSelected] = useState(state.locations.find((l) => l.main)?.id ?? state.locations[0]?.id ?? '')
  const [adding, setAdding] = useState(false)
  const sel = state.locations.find((l) => l.id === selected)
  const rows = [...d.ingredientById.values()].map((i) => ({ i, q: balances.byLocation.get(selected)?.get(i.id) ?? 0 })).filter((r) => r.q !== 0).toSorted((a, b) => a.i.name.localeCompare(b.i.name))
  const inTransit = [...balances.inTransit.entries()].filter(([, q]) => q > 0)
  return (
    <PageLayout>
      <PageHeader
        title="Locais"
        description="Lojas e depósitos da mesma empresa. O saldo total não muda com transferências; só muda onde ele está."
        actions={
          <>
            <LinkButton href="/erp/transfers" variant="ghost" icon={<ArrowLeftRight aria-hidden="true" />}>
              Transferências
            </LinkButton>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
              Novo local
            </Button>
          </>
        }
      />
      <ul className="grid gap-3 md:grid-cols-3">
        {state.locations.map((l) => {
          const items = [...(balances.byLocation.get(l.id)?.values() ?? [])].filter((q) => q > 0).length
          const devices = state.devices.filter((x) => x.locationId === l.id).length
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => setSelected(l.id)}
                aria-pressed={selected === l.id}
                className={cn('flex h-full w-full flex-col gap-2 rounded-2xl border bg-card p-4 text-left transition-colors', selected === l.id ? 'border-2 border-border-strong' : 'border-border hover:border-foreground/30', !l.active && 'opacity-60')}
              >
                <span className="flex items-center gap-2">
                  {l.kind === 'warehouse' ? <Warehouse className="size-4" aria-hidden="true" /> : <MapPin className="size-4" aria-hidden="true" />}
                  <span className="font-semibold">{l.name}</span>
                </span>
                <span className="text-sm text-muted-foreground">{l.address}</span>
                <span className="flex flex-wrap gap-1.5">
                  <Badge>{KIND[l.kind]}</Badge>
                  {l.main && <Badge tone="brand">Principal</Badge>}
                  {!l.active && <Badge>Desativado</Badge>}
                </span>
                <span className="text-xs text-muted-foreground">
                  {items} itens com saldo · {devices} dispositivos
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {sel && (
        <Panel
          flush
          title={`Saldo em ${sel.name}`}
          description={sel.main ? 'Principal: tudo que não foi transferido para outro local.' : 'Soma do que chegou por transferência menos o que saiu.'}
          actions={
            !sel.main && (
              <Switch
                checked={sel.active}
                onCheckedChange={() => {
                  const r = actions.toggleLocation(sel.id)
                  if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                  undoToast(sel.active ? 'Local desativado' : 'Local reativado', sel.name)
                }}
                label="Ativo"
              />
            )
          }
        >
          {rows.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">Nenhum item com saldo aqui.</p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">Saldo por item</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 40).map(({ i, q }) => (
                  <tr key={i.id} className="border-b border-border last:border-0">
                    <th scope="row" className="px-5 py-2 text-left font-normal">
                      <MzLink href={`/erp/stock/${i.id}`} className="underline-offset-4 hover:underline">{i.name}</MzLink>
                    </th>
                    <td className={cn('tabular px-5 py-2 text-right', q < 0 && 'text-destructive')}>
                      {decimal(q)} {i.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}
      {inTransit.length > 0 && (
        <Callout tone="warning" title="Em trânsito">
          {inTransit.map(([id, q]) => `${decimal(q)} ${d.ingredientById.get(id)?.unit ?? ''} de ${d.ingredientById.get(id)?.name ?? id}`).join(' · ')}. Entra no destino quando o recebimento for registrado.
        </Callout>
      )}
      {adding && <LocationDialog onClose={() => setAdding(false)} />}
    </PageLayout>
  )
}

function LocationDialog({ onClose }: { onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [kind, setKind] = useState<StockLocation['kind']>('store')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Novo local"
      description="Locais pertencem a esta empresa. Multiempresa real fica para a integração."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.saveLocation({ name, address, kind })
              if (!r.ok) return setError(r.error)
              undoToast('Local criado', name.trim())
              onClose()
            }}
          >
            Criar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <Field label="Nome" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Endereço">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="Tipo">
          <Select value={kind} onChange={(e) => setKind(e.target.value as StockLocation['kind'])} options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
        </Field>
      </div>
    </Dialog>
  )
}

/* ====================================================================== */
/* Transferências                                                         */
/* ====================================================================== */

export function TransfersScreen() {
  return (
    <ModuleGate requires="stock.locations">
      <Transfers />
    </ModuleGate>
  )
}

function Transfers() {
  const state = useErp()
  const [creating, setCreating] = useState(false)
  const loc = new Map(state.locations.map((l) => [l.id, l.name]))
  return (
    <PageLayout>
      <PageHeader
        title="Transferências"
        description="Enviar tira da origem; receber coloca no destino. Divergências viram perda registrada."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova transferência
          </Button>
        }
      />
      {state.transfers.length === 0 ? (
        <EmptyState title="Nenhuma transferência" description="Mova itens entre seus locais." action={<Button variant="primary" onClick={() => setCreating(true)}>Nova transferência</Button>} />
      ) : (
        <Panel flush>
          <ul className="divide-y divide-border">
            {state.transfers.map((t) => (
              <li key={t.id}>
                <MzLink href={`/erp/transfers/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-accent">
                  <span className="tabular w-20 font-semibold">{t.code}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                    {loc.get(t.fromId)} <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> {loc.get(t.toId)}
                  </span>
                  <span className="text-sm text-muted-foreground">{t.items.length} itens · {relative(t.createdAt)}</span>
                  <VocabBadge meta={TRANSFER_STATUS[t.status]} />
                </MzLink>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {creating && <TransferDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

function TransferDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { d, balances } = useBalances(state)
  const active = state.locations.filter((l) => l.active)
  const [fromId, setFrom] = useState(active.find((l) => l.main)?.id ?? active[0]?.id ?? '')
  const [toId, setTo] = useState(active.find((l) => !l.main)?.id ?? '')
  const [lines, setLines] = useState<{ ingredientId: string; quantity: string }[]>([{ ingredientId: '', quantity: '' }])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const origin = balances.byLocation.get(fromId)
  const options = [...d.ingredientById.values()].filter((i) => (origin?.get(i.id) ?? 0) > 0).map((i) => ({ value: i.id, label: `${i.name} · ${decimal(origin?.get(i.id) ?? 0)} ${i.unit} disponíveis` }))
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova transferência"
      description="Fica como rascunho até você enviar."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.createTransfer({ fromId, toId, notes, items: lines.map((l) => ({ ingredientId: l.ingredientId, quantity: Number(l.quantity.replace(',', '.')) || 0 })) })
              if (!r.ok) return setError(r.error)
              undoToast('Transferência criada como rascunho')
              onClose()
            }}
          >
            Criar rascunho
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Origem">
            <Select value={fromId} onChange={(e) => { setFrom(e.target.value); setError(null) }} options={active.map((l) => ({ value: l.id, label: l.name }))} />
          </Field>
          <Field label="Destino">
            <Select value={toId} placeholder="Escolha…" onChange={(e) => { setTo(e.target.value); setError(null) }} options={active.filter((l) => l.id !== fromId).map((l) => ({ value: l.id, label: l.name }))} />
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Itens</legend>
          {lines.map((l, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label={`Item ${i + 1}`} className="flex-1">
                <Select value={l.ingredientId} placeholder="Escolha…" onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value } : x)))} options={options} />
              </Field>
              <Field label="Qtd." className="w-28">
                <Input value={l.quantity} inputMode="decimal" onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} suffix={d.ingredientById.get(l.ingredientId)?.unit} />
              </Field>
              <Button variant="ghost" size="icon-sm" className="mb-1" aria-label={`Remover item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" icon={<Plus aria-hidden="true" />} className="self-start" onClick={() => setLines((ls) => [...ls, { ingredientId: '', quantity: '' }])}>
            Adicionar item
          </Button>
        </fieldset>
        <Field label="Observação" optional>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}

export function TransferDetail({ id }: { id: string }) {
  return (
    <ModuleGate requires="stock.locations">
      <Detail id={id} />
    </ModuleGate>
  )
}

function Detail({ id }: { id: string }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const t = state.transfers.find((x) => x.id === id)
  const [received, setReceived] = useState<Record<string, string>>(() => Object.fromEntries((t?.items ?? []).map((it) => [it.ingredientId, String(it.quantity)])))
  const [note, setNote] = useState('')
  if (!t) return <RecordNotFound entity="Transferência" backHref="/erp/transfers" backLabel="Voltar para transferências" />
  const d = derive(state)
  const loc = new Map(state.locations.map((l) => [l.id, l.name]))
  const memberName = (mid: string | null) => (mid ? state.members.find((m) => m.id === mid)?.name : 'Sistema')
  const parsed = Object.fromEntries(Object.entries(received).map(([k, v]) => [k, Number(v.replace(',', '.'))]))
  const divergent = t.items.some((it) => parsed[it.ingredientId] !== it.quantity)
  const run = (fn: () => { ok: true } | { ok: false; error: string }, msg: string) => {
    const r = fn()
    if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
    undoToast(msg, t.code)
  }
  return (
    <PageLayout>
      <PageHeader
        title={t.code}
        description={`${loc.get(t.fromId)} → ${loc.get(t.toId)}`}
        meta={<VocabBadge meta={TRANSFER_STATUS[t.status]} />}
        actions={
          t.status === 'draft' && (
            <>
              <Button variant="ghost" onClick={() => run(() => actions.cancelTransfer(t.id), 'Transferência cancelada')}>
                Cancelar
              </Button>
              <Button variant="primary" icon={<Send aria-hidden="true" />} onClick={() => run(() => actions.sendTransfer(t.id), 'Transferência enviada')}>
                Enviar
              </Button>
            </>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel flush title={t.status === 'sent' ? 'Conferir recebimento' : 'Itens'} description={t.status === 'sent' ? 'Informe o que realmente chegou. Diferença exige explicação e vira perda no estoque.' : undefined}>
          <table className="w-full text-sm">
            <caption className="sr-only">Itens da transferência</caption>
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Enviado</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Recebido</th>
              </tr>
            </thead>
            <tbody>
              {t.items.map((it) => {
                const ing = d.ingredientById.get(it.ingredientId)
                const short = it.received !== null && it.received < it.quantity
                return (
                  <tr key={it.ingredientId} className="border-b border-border last:border-0">
                    <th scope="row" className="px-5 py-2.5 text-left font-normal">{ing?.name ?? it.ingredientId}</th>
                    <td className="tabular px-5 py-2.5 text-right">{decimal(it.quantity)} {ing?.unit}</td>
                    <td className="px-5 py-2.5 text-right">
                      {t.status === 'sent' ? (
                        <Input aria-label={`Recebido de ${ing?.name}`} className="ml-auto w-28" inputMode="decimal" value={received[it.ingredientId] ?? ''} onChange={(e) => setReceived((r) => ({ ...r, [it.ingredientId]: e.target.value }))} suffix={ing?.unit} />
                      ) : it.received === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className={cn('tabular', short && 'font-semibold text-destructive')}>{decimal(it.received)} {ing?.unit}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {t.status === 'sent' && (
            <div className="flex flex-col gap-3 border-t border-border px-5 py-4">
              {divergent && (
                <Field label="O que aconteceu?" required>
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: 1 caixa chegou amassada e foi descartada" />
                </Field>
              )}
              <Button variant="primary" className="self-end" onClick={() => run(() => actions.receiveTransfer(t.id, parsed, note), divergent ? 'Recebido com divergência' : 'Recebimento conferido')}>
                Registrar recebimento
              </Button>
            </div>
          )}
        </Panel>
        <Panel title="Histórico">
          {t.notes && <p className="mb-4 text-sm text-muted-foreground">{t.notes}</p>}
          <Timeline items={t.history.map((h, i) => ({ id: String(i), title: h.text, time: relative(h.at), actor: memberName(h.actorId), tone: h.tone }))} />
        </Panel>
      </div>
    </PageLayout>
  )
}
