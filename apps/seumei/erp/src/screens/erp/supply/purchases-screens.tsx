'use client'

import { suggestPurchase } from '@/domain/supply/intelligence'
import { ArrowLeft, Ban, PackageCheck, Plus, Send, Sparkles, Trash2 } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { fmtDate, fmtDateTime, money, qty } from '@/formatters'
import { derive, purchaseTotalOf } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Purchase, PurchaseStatus } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, CollectionToolbar, ConfirmDialog, DataTable, type DataColumn, DescriptionList, Dialog, PageHeader, PageLayout, Panel, Stepper, matchesSearch, useToast } from '@matriz/blocks'
import { Button, CurrencyInput, Field, Input, Select, Textarea } from '@matriz/primitives'
import { PURCHASE_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass, Timeline } from '@matriz/ui'

const OPEN: PurchaseStatus[] = ['draft', 'planned', 'ordered', 'partial']

export function PurchasesList() {
  return (
    <ModuleGate module="stock">
      <ListInner />
    </ModuleGate>
  )
}

function ListInner() {
  const now = useNow()
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('open')
  const rows = state.purchases
    .filter((p) => (view === 'open' ? OPEN.includes(p.status) : view === 'done' ? p.status === 'received' : view === 'canceled' ? p.status === 'canceled' : true))
    .filter((p) => matchesSearch(search, p.code, d.supplierName.get(p.supplierId) ?? '', ...p.items.map((i) => d.ingredientById.get(i.ingredientId)?.name ?? '')))
  const late = state.purchases.filter((p) => (p.status === 'ordered' || p.status === 'partial') && Date.parse(p.expectedAt) < now)
  const committed = state.purchases.filter((p) => p.status === 'ordered' || p.status === 'partial').reduce((a, p) => a + purchaseTotalOf(p), 0)
  const reorder = d.ingredients.filter((i) => i.active && i.status !== 'ok' && i.incoming === 0)
  const columns: DataColumn<Purchase>[] = [
    { id: 'code', header: 'Compra', sortValue: (p) => p.createdAt, cell: (p) => <span className="flex flex-col"><span className="tabular font-semibold">{p.code}</span><span className="text-xs text-muted-foreground">criada {fmtDate(p.createdAt)}</span></span> },
    { id: 'supplier', header: 'Fornecedor', sortValue: (p) => d.supplierName.get(p.supplierId) ?? '', cell: (p) => d.supplierName.get(p.supplierId) ?? '—' },
    { id: 'items', header: 'Itens', hideBelow: 'lg', cell: (p) => <span className="block max-w-72 truncate text-muted-foreground">{p.items.map((i) => d.ingredientById.get(i.ingredientId)?.name).join(', ')}</span> },
    { id: 'expected', header: 'Previsão', sortValue: (p) => p.expectedAt, cell: (p) => <span className={cn('text-sm', late.includes(p) && 'font-semibold text-destructive')}>{fmtDate(p.expectedAt)}{late.includes(p) ? ' · atrasada' : ''}</span> },
    { id: 'total', header: 'Total', align: 'right', sortValue: (p) => purchaseTotalOf(p), cell: (p) => <span className="tabular font-semibold">{money(purchaseTotalOf(p))}</span> },
    { id: 'status', header: 'Status', sortValue: (p) => p.status, cell: (p) => <VocabBadge meta={PURCHASE_STATUS[p.status]} /> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Compras"
        description="Do rascunho ao recebimento conferido. Ao receber, o saldo entra no estoque automaticamente."
        actions={
          <LinkButton href="/erp/purchases/new" variant="primary" icon={<Plus aria-hidden="true" />}>
            Nova compra
          </LinkButton>
        }
      />
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Comprometido" value={money(committed)} provenance="pending" footer={<span>pedidas, ainda não recebidas</span>} />
        <StatCard label="Atrasadas" value={String(late.length)} tone={late.length ? 'attention' : 'default'} footer={<span>passaram da data prevista</span>} />
        <StatCard label="Sem reposição" value={String(reorder.length)} footer={<span>abaixo do mínimo e sem compra aberta</span>} href="/erp/purchases/new?sugerir=1" />
      </section>
      {reorder.length > 0 && (
        <Callout tone="warning" icon={<Sparkles aria-hidden="true" />} title={`${reorder.length} ingrediente(s) precisam de compra`} action={<LinkButton href="/erp/purchases/new?sugerir=1" size="sm" variant="ink">Montar compra sugerida</LinkButton>}>
          {reorder.slice(0, 4).map((i) => i.name).join(', ')}
          {reorder.length > 4 ? ` e mais ${reorder.length - 4}` : ''}.
        </Callout>
      )}
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Código, fornecedor ou item"
            views={[
              { id: 'open', label: 'Em aberto', count: state.purchases.filter((p) => OPEN.includes(p.status)).length },
              { id: 'done', label: 'Recebidas', count: state.purchases.filter((p) => p.status === 'received').length },
              { id: 'canceled', label: 'Canceladas', count: state.purchases.filter((p) => p.status === 'canceled').length },
              { id: 'all', label: 'Todas', count: state.purchases.length },
            ]}
            activeView={view}
            onViewChange={setView}
            resultCount={rows.length}
          />
        </div>
        <DataTable rows={rows} columns={columns} getRowId={(p) => p.id} caption="Compras" rowHref={(p) => `/erp/purchases/${p.id}`} defaultSort={{ id: 'code', dir: 'desc' }} empty={<EmptyState variant="no-results" title="Nenhuma compra nesta visão" />} />
      </Panel>
    </PageLayout>
  )
}

/* ====================== New purchase ====================== */

type Line = { ingredientId: string; quantity: string; unitCostCents: number | null }

export function PurchaseNew() {
  return (
    <ModuleGate module="stock">
      <NewInner />
    </ModuleGate>
  )
}

function NewInner() {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const params = useSearchParams()
  const { toast } = useToast()
  const d = derive(state)
  const reorder = d.ingredients.filter((i) => i.active && i.status !== 'ok' && i.incoming === 0)
  const firstSupplier = reorder[0]?.supplierId ?? state.suppliers[0]?.id ?? ''
  const [supplierId, setSupplierId] = useState(params.get('fornecedor') ?? firstSupplier)
  // ?consumo=N (from Inteligência de estoque): quantities by consumption pace for N days of coverage.
  const coverage = Number(params.get('consumo')) || 0
  const suggestFor = (sid: string): Line[] =>
    coverage > 0
      ? d.ingredients.flatMap((i) => {
          if (i.supplierId !== sid) return []
          const s = suggestPurchase(i, state.suppliers.find((x) => x.id === sid)?.leadDays ?? 2, coverage)
          return s ? [{ ingredientId: i.id, quantity: String(s.quantity).replace('.', ','), unitCostCents: i.costCents }] : []
        })
      : reorder.filter((i) => i.supplierId === sid).map((i) => ({ ingredientId: i.id, quantity: String(Math.max(1, Math.ceil(i.minimum * 2 - i.balance))), unitCostCents: i.costCents }))
  const [lines, setLines] = useState<Line[]>(() => (params.get('sugerir') === '1' || coverage > 0 ? suggestFor(params.get('fornecedor') ?? firstSupplier) : []))
  const supplier = state.suppliers.find((s) => s.id === supplierId)
  const [expected, setExpected] = useState(() => new Date(Date.now() + (supplier?.leadDays ?? 2) * 86400_000).toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const parsed = lines.map((l) => ({ ...l, q: Number(l.quantity.replace(',', '.')) }))
  const invalid = parsed.some((l) => !(l.q > 0) || l.unitCostCents === null)
  const total = parsed.reduce((a, l) => a + (l.q > 0 ? l.q * (l.unitCostCents ?? 0) : 0), 0)
  const options = d.ingredients.filter((i) => i.active && !lines.some((l) => l.ingredientId === i.id))
  const save = (status: 'draft' | 'planned') => {
    setTried(true)
    if (!supplierId || lines.length === 0 || invalid) return
    const id = actions.createPurchase({ supplierId, items: parsed.map((l) => ({ ingredientId: l.ingredientId, quantity: l.q, unitCostCents: l.unitCostCents ?? 0 })), expectedAt: new Date(expected + 'T12:00:00-03:00').toISOString(), notes, status })
    toast({ title: status === 'draft' ? 'Rascunho salvo' : 'Compra planejada', tone: 'success' })
    router.push(`/erp/purchases/${id}`)
  }
  const suggestions = suggestFor(supplierId).filter((s) => !lines.some((l) => l.ingredientId === s.ingredientId))
  return (
    <PageLayout>
      <PageHeader
        title="Nova compra"
        description="Monte o pedido ao fornecedor. Enviar e receber acontecem depois, na própria compra."
        actions={
          <LinkButton href="/erp/purchases" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
            Compras
          </LinkButton>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Fornecedor e prazo">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fornecedor" required>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} options={state.suppliers.filter((s) => s.active).map((s) => ({ value: s.id, label: s.name }))} />
              </Field>
              <Field label="Chegada prevista" hint={supplier ? `Prazo habitual: ${supplier.leadDays} dia(s) · ${supplier.paymentTerms}` : undefined}>
                <Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
              </Field>
            </div>
          </Panel>
          <Panel
            title="Itens"
            flush
            actions={
              <Select
                size="sm"
                aria-label="Adicionar ingrediente"
                value=""
                onChange={(e) => {
                  const ing = d.ingredientById.get(e.target.value)
                  if (ing) setLines((ls) => [...ls, { ingredientId: ing.id, quantity: '', unitCostCents: ing.costCents }])
                }}
                options={[{ value: '', label: '+ Adicionar ingrediente' }, ...options.map((i) => ({ value: i.id, label: i.name }))]}
              />
            }
          >
            {lines.length === 0 ? (
              <div className="p-5">
                <EmptyState title="Nenhum item ainda" description="Adicione ingredientes pelo seletor acima ou use as sugestões ao lado." />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {parsed.map((l, idx) => {
                  const ing = d.ingredientById.get(l.ingredientId)!
                  return (
                    <li key={l.ingredientId} className="grid items-end gap-3 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_9rem_7rem_auto]">
                      <div className="flex flex-col self-center">
                        <span className="font-medium">{ing.name}</span>
                        <span className="text-xs text-muted-foreground">saldo {qty(ing.balance, ing.unit)} · mín. {qty(ing.minimum, ing.unit)}</span>
                      </div>
                      <Field label="Qtd." error={tried && !(l.q > 0) ? 'Obrigatório' : undefined}>
                        <Input type="number" min={0} step={ing.unit === 'un' ? 1 : 0.1} value={l.quantity} onChange={(e) => setLines((ls) => ls.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))} suffix={ing.unit} />
                      </Field>
                      <Field label={`R$/${ing.unit}`}>
                        <CurrencyInput valueCents={l.unitCostCents} onValueChange={(c) => setLines((ls) => ls.map((x, i) => (i === idx ? { ...x, unitCostCents: c } : x)))} />
                      </Field>
                      <p className="tabular pb-2.5 text-right text-sm font-semibold">{money(l.q > 0 ? Math.round(l.q * (l.unitCostCents ?? 0)) : 0)}</p>
                      <Button variant="ghost" size="icon-sm" className="mb-1" onClick={() => setLines((ls) => ls.filter((_, i) => i !== idx))} aria-label={`Remover ${ing.name}`}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
          <Panel title="Observação para o fornecedor">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Ex.: entregar antes das 8h pela porta lateral" aria-label="Observação" />
          </Panel>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Panel title="Resumo">
            <p className="tabular font-display text-3xl font-bold">{money(Math.round(total))}</p>
            <p className="text-sm text-muted-foreground">{lines.length} item(ns)</p>
            {tried && lines.length === 0 && <p className="mt-2 text-sm text-destructive">Adicione pelo menos um item.</p>}
            <div className="mt-4 flex flex-col gap-2">
              <Button variant="primary" icon={<Send aria-hidden="true" />} onClick={() => save('planned')}>
                Planejar compra
              </Button>
              <Button variant="secondary" onClick={() => save('draft')}>
                Salvar rascunho
              </Button>
            </div>
          </Panel>
          {suggestions.length > 0 && (
            <Panel title="Sugestões deste fornecedor" description="Abaixo do mínimo e sem compra aberta.">
              <ul className="flex flex-col gap-1.5 text-sm">
                {suggestions.map((s) => (
                  <li key={s.ingredientId} className="flex items-center justify-between gap-2">
                    <span className="truncate">{d.ingredientById.get(s.ingredientId)?.name}</span>
                    <Button variant="ghost" size="xs" onClick={() => setLines((ls) => [...ls, s])}>
                      + {s.quantity} {d.ingredientById.get(s.ingredientId)?.unit}
                    </Button>
                  </li>
                ))}
              </ul>
              <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => setLines((ls) => [...ls, ...suggestions])}>
                Adicionar todas
              </Button>
            </Panel>
          )}
        </aside>
      </div>
    </PageLayout>
  )
}

/* ====================== Purchase detail ====================== */

export function PurchaseDetail({ purchaseId }: { purchaseId: string }) {
  const state = useErp()
  const p = state.purchases.find((x) => x.id === purchaseId)
  return <ModuleGate module="stock">{p ? <DetailInner p={p} /> : <RecordNotFound entity="Compra" backHref="/erp/purchases" backLabel="Voltar para compras" />}</ModuleGate>
}

function DetailInner({ p }: { p: Purchase }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [receiving, setReceiving] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const total = purchaseTotalOf(p)
  const supplier = state.suppliers.find((s) => s.id === p.supplierId)
  const steps = ['Planejada', 'Pedida', 'Recebida']
  const current = p.status === 'draft' || p.status === 'planned' ? 0 : p.status === 'ordered' ? 1 : p.status === 'partial' ? 1 : 3
  return (
    <PageLayout>
      <PageHeader
        eyebrow="Compra"
        title={<span className="tabular">{p.code}</span>}
        description={`${supplier?.name ?? 'Fornecedor'} · previsão ${fmtDate(p.expectedAt)}`}
        meta={<VocabBadge meta={PURCHASE_STATUS[p.status]} />}
        actions={
          <>
            <LinkButton href="/erp/purchases" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Compras
            </LinkButton>
            {(p.status === 'draft' || p.status === 'planned' || p.status === 'ordered') && (
              <Button variant="ghost" icon={<Ban aria-hidden="true" />} onClick={() => setCanceling(true)}>
                Cancelar
              </Button>
            )}
            {(p.status === 'draft' || p.status === 'planned') && (
              <Button
                variant="primary"
                icon={<Send aria-hidden="true" />}
                onClick={() => {
                  actions.setPurchaseStatus(p.id, 'ordered', 'Pedido enviado ao fornecedor')
                  undoToast('Compra pedida', 'Uma despesa agendada foi criada no Financeiro.')
                }}
              >
                Marcar como pedida
              </Button>
            )}
            {(p.status === 'ordered' || p.status === 'partial') && (
              <Button variant="primary" icon={<PackageCheck aria-hidden="true" />} onClick={() => setReceiving(true)}>
                Receber e conferir
              </Button>
            )}
          </>
        }
      />
      {p.status !== 'canceled' && <Stepper steps={steps} current={current} />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Itens" flush>
            <ul className="divide-y divide-border">
              {p.items.map((it) => {
                const ing = d.ingredientById.get(it.ingredientId)
                const pct = Math.min(100, (it.received / it.quantity) * 100)
                return (
                  <li key={it.ingredientId} className="flex flex-wrap items-center gap-4 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <MzLink href={`/erp/stock/${it.ingredientId}`} className="font-medium underline-offset-4 hover:underline">
                        {ing?.name ?? 'Ingrediente removido'}
                      </MzLink>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="tabular text-xs text-muted-foreground">
                          {ing ? `${qty(it.received, ing.unit)} de ${qty(it.quantity, ing.unit)} recebidos` : ''}
                        </span>
                      </div>
                    </div>
                    <span className="tabular text-sm text-muted-foreground">{money(it.unitCostCents)}/{ing?.unit}</span>
                    <span className="tabular w-24 text-right font-semibold">{money(Math.round(it.quantity * it.unitCostCents))}</span>
                  </li>
                )
              })}
            </ul>
            <div className="flex justify-between border-t border-border bg-sunken/40 px-5 py-4 font-display text-lg font-bold">
              <span>Total</span>
              <span className="tabular">{money(total)}</span>
            </div>
          </Panel>
          <Panel title="Histórico">
            <Timeline items={p.history.map((h, i) => ({ id: `${h.at}-${i}`, title: h.text, time: fmtDateTime(h.at), actor: d.memberName.get(h.actorId) }))} />
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel title="Fornecedor">
            {supplier ? (
              <DescriptionList
                columns={1}
                items={[
                  { label: 'Nome', value: <MzLink href={`/erp/suppliers/${supplier.id}`} className="font-medium underline-offset-4 hover:underline">{supplier.name}</MzLink> },
                  { label: 'Contato', value: `${supplier.contactName} · ${supplier.phone}` },
                  { label: 'Condição', value: supplier.paymentTerms },
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Fornecedor removido.</p>
            )}
          </Panel>
          {p.notes && (
            <Panel title="Observação">
              <p className="text-sm">{p.notes}</p>
            </Panel>
          )}
        </aside>
      </div>
      {receiving && <ReceiveDialog p={p} onClose={() => setReceiving(false)} />}
      <ConfirmDialog
        open={canceling}
        onOpenChange={setCanceling}
        tone="danger"
        title={`Cancelar ${p.code}?`}
        consequences={['A compra sai das previsões de estoque.', p.status === 'ordered' ? 'Avise o fornecedor: o protótipo não envia mensagens.' : 'Nada foi enviado ao fornecedor.']}
        confirmLabel="Cancelar compra"
        cancelLabel="Manter"
        onConfirm={() => {
          actions.setPurchaseStatus(p.id, 'canceled', 'Compra cancelada')
          setCanceling(false)
          undoToast('Compra cancelada')
        }}
      />
    </PageLayout>
  )
}

function ReceiveDialog({ p, onClose }: { p: Purchase; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const pending = p.items.filter((it) => it.received < it.quantity)
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(pending.map((it) => [it.ingredientId, String(Math.round((it.quantity - it.received) * 1000) / 1000)])))
  const parsed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Math.max(0, Number(v.replace(',', '.')) || 0)]))
  const any = Object.values(parsed).some((n) => n > 0)
  const partial = pending.some((it) => (parsed[it.ingredientId] ?? 0) < it.quantity - it.received)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Receber ${p.code}`}
      description="Confira o que chegou de fato. Faltou algo? Diminua a quantidade; a compra fica como recebida em parte."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!any}
            icon={<PackageCheck aria-hidden="true" />}
            onClick={() => {
              actions.receivePurchase(p.id, parsed)
              undoToast(partial ? 'Recebimento parcial registrado' : 'Compra recebida', 'O saldo já entrou no estoque.')
              onClose()
            }}
          >
            {partial ? 'Registrar parcial' : 'Confirmar recebimento'}
          </Button>
        </>
      }
    >
      <ul className="flex flex-col gap-3">
        {pending.map((it) => {
          const ing = d.ingredientById.get(it.ingredientId)!
          const missing = it.quantity - it.received
          const v = parsed[it.ingredientId] ?? 0
          return (
            <li key={it.ingredientId} className="grid items-center gap-3 rounded-xl border border-border px-4 py-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <div>
                <p className="font-medium">{ing.name}</p>
                <p className="text-xs text-muted-foreground">faltam {qty(missing, ing.unit)}</p>
              </div>
              <Input type="number" min={0} step={ing.unit === 'un' ? 1 : 0.1} value={values[it.ingredientId]} onChange={(e) => setValues((cur) => ({ ...cur, [it.ingredientId]: e.target.value }))} suffix={ing.unit} aria-label={`Quantidade recebida de ${ing.name}`} aria-invalid={v > missing || undefined} />
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
