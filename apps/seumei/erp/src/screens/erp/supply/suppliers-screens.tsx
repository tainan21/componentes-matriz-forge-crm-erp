'use client'

import { ArrowLeft, Mail, Pencil, Phone, Plus, ShoppingBag } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmtDate, money, qty } from '@/formatters'
import { derive, purchaseTotalOf } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Supplier } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { CollectionToolbar, DataTable, type DataColumn, DescriptionList, Drawer, PageHeader, PageLayout, Panel, matchesSearch } from '@matriz/blocks'
import { Badge, Button, Checkbox, Field, Input, Switch, Textarea } from '@matriz/primitives'
import { PURCHASE_STATUS, STOCK_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { MzLink, useUnsavedChangesGuard } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

export function SuppliersList() {
  return (
    <ModuleGate module="stock">
      <ListInner />
    </ModuleGate>
  )
}

function ListInner() {
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('active')
  const spend = new Map<string, number>()
  for (const p of state.purchases) if (p.status !== 'canceled' && p.status !== 'draft') spend.set(p.supplierId, (spend.get(p.supplierId) ?? 0) + purchaseTotalOf(p))
  const itemCount = new Map<string, number>()
  for (const i of d.ingredients) if (i.supplierId) itemCount.set(i.supplierId, (itemCount.get(i.supplierId) ?? 0) + 1)
  const rows = state.suppliers.filter((s) => (view === 'active' ? s.active : !s.active)).filter((s) => matchesSearch(search, s.name, s.contactName, s.document, ...s.categories))
  const columns: DataColumn<Supplier>[] = [
    { id: 'name', header: 'Fornecedor', sortValue: (s) => s.name, cell: (s) => <span className="flex flex-col"><span className="font-medium">{s.name}</span><span className="text-xs text-muted-foreground">{s.contactName}</span></span> },
    { id: 'cats', header: 'Fornece', hideBelow: 'lg', cell: (s) => <span className="flex flex-wrap gap-1">{s.categories.map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}</span> },
    { id: 'lead', header: 'Prazo', sortValue: (s) => s.leadDays, cell: (s) => <span className="tabular text-sm">{s.leadDays} dia(s)</span> },
    { id: 'terms', header: 'Condição', hideBelow: 'xl', cell: (s) => <span className="text-sm">{s.paymentTerms}</span> },
    { id: 'items', header: 'Itens', align: 'right', sortValue: (s) => itemCount.get(s.id) ?? 0, cell: (s) => <span className="tabular">{itemCount.get(s.id) ?? 0}</span> },
    { id: 'spend', header: 'Comprado', align: 'right', sortValue: (s) => spend.get(s.id) ?? 0, cell: (s) => <span className="tabular font-semibold">{money(spend.get(s.id) ?? 0)}</span> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Fornecedores"
        description="Quem abastece a sua cozinha: prazo, condição de pagamento e o que cada um entrega."
        actions={
          <LinkButton href="/erp/suppliers/new" variant="primary" icon={<Plus aria-hidden="true" />}>
            Novo fornecedor
          </LinkButton>
        }
      />
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Nome, contato, CNPJ ou categoria"
            views={[
              { id: 'active', label: 'Ativos', count: state.suppliers.filter((s) => s.active).length },
              { id: 'inactive', label: 'Inativos', count: state.suppliers.filter((s) => !s.active).length },
            ]}
            activeView={view}
            onViewChange={setView}
            resultCount={rows.length}
          />
        </div>
        <DataTable rows={rows} columns={columns} getRowId={(s) => s.id} caption="Fornecedores" rowHref={(s) => `/erp/suppliers/${s.id}`} defaultSort={{ id: 'spend', dir: 'desc' }} empty={<EmptyState variant="no-results" title="Nenhum fornecedor aqui" />} />
      </Panel>
    </PageLayout>
  )
}

function SupplierDrawer({ supplier, onClose }: { supplier: Supplier | null; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [f, setF] = useState(() => ({
    name: supplier?.name ?? '',
    contactName: supplier?.contactName ?? '',
    phone: supplier?.phone ?? '',
    email: supplier?.email ?? '',
    document: supplier?.document ?? '',
    categories: supplier?.categories.join(', ') ?? '',
    leadDays: String(supplier?.leadDays ?? 2),
    paymentTerms: supplier?.paymentTerms ?? '28 dias',
    notes: supplier?.notes ?? '',
    active: supplier?.active ?? true,
  }))
  const [tried, setTried] = useState(false)
  const emailBad = f.email && !/^\S+@\S+\.\S+$/.test(f.email)
  const ok = f.name.trim() && !emailBad && Number(f.leadDays) >= 0
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((cur) => ({ ...cur, [k]: v }))
  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={supplier ? 'Editar' : 'Novo'}
      title={supplier?.name ?? 'Fornecedor'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setTried(true)
              if (!ok) return
              const payload = { name: f.name.trim(), contactName: f.contactName, phone: f.phone, email: f.email, document: f.document, categories: f.categories.split(',').map((c) => c.trim()).filter(Boolean), leadDays: Number(f.leadDays), paymentTerms: f.paymentTerms, notes: f.notes }
              if (supplier) actions.updateSupplier(supplier.id, { ...payload, active: f.active })
              else actions.createSupplier(payload)
              undoToast(supplier ? 'Fornecedor atualizado' : 'Fornecedor cadastrado', payload.name)
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Razão social ou nome" required error={tried && !f.name.trim() ? 'Obrigatório' : undefined}>
          <Input value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contato">
            <Input value={f.contactName} onChange={(e) => set('contactName', e.target.value)} />
          </Field>
          <Field label="CNPJ / CPF" optional>
            <Input value={f.document} onChange={(e) => set('document', e.target.value)} inputMode="numeric" />
          </Field>
          <Field label="Telefone">
            <Input value={f.phone} onChange={(e) => set('phone', e.target.value)} inputMode="tel" />
          </Field>
          <Field label="E-mail" error={tried && emailBad ? 'E-mail inválido' : undefined}>
            <Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Prazo de entrega">
            <Input type="number" min={0} value={f.leadDays} onChange={(e) => set('leadDays', e.target.value)} suffix="dias" />
          </Field>
          <Field label="Condição de pagamento">
            <Input value={f.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)} placeholder="Ex.: 28 dias, à vista" />
          </Field>
        </div>
        <Field label="O que fornece" hint="Separe por vírgula.">
          <Input value={f.categories} onChange={(e) => set('categories', e.target.value)} placeholder="Laticínios, Frios" />
        </Field>
        <Field label="Observações" optional>
          <Textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} />
        </Field>
        {supplier && <Switch checked={f.active} onCheckedChange={(v) => set('active', v)} label="Fornecedor ativo" description="Inativos não aparecem em novas compras." />}
      </div>
    </Drawer>
  )
}

export function SupplierDetail({ supplierId }: { supplierId: string }) {
  const state = useErp()
  const s = state.suppliers.find((x) => x.id === supplierId)
  return <ModuleGate module="stock">{s ? <DetailInner s={s} /> : <RecordNotFound entity="Fornecedor" backHref="/erp/suppliers" backLabel="Voltar para fornecedores" />}</ModuleGate>
}

function DetailInner({ s }: { s: Supplier }) {
  const state = useErp()
  const d = derive(state)
  const [editing, setEditing] = useState(false)
  const purchases = state.purchases.filter((p) => p.supplierId === s.id)
  const items = d.ingredients.filter((i) => i.supplierId === s.id)
  const received = purchases.filter((p) => p.status === 'received' && p.receivedAt)
  const onTime = received.filter((p) => Date.parse(p.receivedAt!) <= Date.parse(p.expectedAt) + 86400_000).length
  const spend = purchases.filter((p) => p.status !== 'canceled' && p.status !== 'draft').reduce((a, p) => a + purchaseTotalOf(p), 0)
  return (
    <PageLayout>
      <PageHeader
        eyebrow="Fornecedor"
        title={s.name}
        description={s.categories.join(' · ')}
        meta={!s.active && <Badge tone="neutral">Inativo</Badge>}
        actions={
          <>
            <LinkButton href="/erp/suppliers" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Fornecedores
            </LinkButton>
            <Button variant="secondary" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(true)}>
              Editar
            </Button>
            <LinkButton href={`/erp/purchases/new?fornecedor=${s.id}&sugerir=1`} variant="primary" icon={<ShoppingBag aria-hidden="true" />}>
              Nova compra
            </LinkButton>
          </>
        }
      />
      <section aria-label="Indicadores" className={statGridClass()}>
        <StatCard label="Total comprado" value={money(spend)} provenance="confirmed" footer={<span>{purchases.length} compras</span>} />
        <StatCard label="Entregas no prazo" value={received.length ? `${Math.round((onTime / received.length) * 100)}%` : '—'} footer={<span>{received.length} recebidas (tolerância de 1 dia)</span>} />
        <StatCard label="Itens fornecidos" value={String(items.length)} footer={<span>{items.filter((i) => i.status !== 'ok').length} abaixo do limite</span>} tone={items.some((i) => i.status !== 'ok') ? 'attention' : 'default'} />
      </section>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Compras" flush>
            {purchases.length === 0 ? (
              <div className="p-5">
                <EmptyState title="Nenhuma compra ainda" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {purchases.map((p) => (
                  <li key={p.id}>
                    <MzLink href={`/erp/purchases/${p.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-accent/50">
                      <span className="tabular font-semibold">{p.code}</span>
                      <span className="flex-1 text-sm text-muted-foreground">{fmtDate(p.createdAt)}</span>
                      <VocabBadge meta={PURCHASE_STATUS[p.status]} />
                      <span className="tabular w-24 text-right font-semibold">{money(purchaseTotalOf(p))}</span>
                    </MzLink>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Ingredientes deste fornecedor" flush>
            <ul className="divide-y divide-border">
              {items.map((i) => (
                <li key={i.id}>
                  <MzLink href={`/erp/stock/${i.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-accent/50">
                    <span className="flex-1 font-medium">{i.name}</span>
                    <span className="tabular text-sm">{qty(i.balance, i.unit)}</span>
                    <VocabBadge meta={STOCK_STATUS[i.status]} />
                  </MzLink>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel title="Contato">
            <DescriptionList
              columns={1}
              items={[
                { label: 'Pessoa', value: s.contactName || '—' },
                { label: 'Telefone', value: s.phone ? <a href={`tel:${s.phone.replace(/\D/g, '')}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"><Phone className="size-3.5" aria-hidden="true" />{s.phone}</a> : '—' },
                { label: 'E-mail', value: s.email ? <a href={`mailto:${s.email}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"><Mail className="size-3.5" aria-hidden="true" />{s.email}</a> : '—' },
                { label: 'Documento', value: s.document || '—' },
                { label: 'Prazo', value: `${s.leadDays} dia(s)` },
                { label: 'Condição', value: s.paymentTerms },
              ]}
            />
          </Panel>
          {s.notes && (
            <Panel title="Observações">
              <p className="text-sm leading-relaxed">{s.notes}</p>
            </Panel>
          )}
        </aside>
      </div>
      {editing && <SupplierDrawer supplier={s} onClose={() => setEditing(false)} />}
    </PageLayout>
  )
}

/* ====================== New ====================== */

export function SupplierNew() {
  return (
    <ModuleGate module="stock">
      <NewInner />
    </ModuleGate>
  )
}

function NewInner() {
  const state = useErp()
  const d = derive(state)
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const router = useRouter()
  const [f, setF] = useState({ name: '', contactName: '', phone: '', email: '', document: '', categories: '', leadDays: '2', paymentTerms: '28 dias', notes: '' })
  const [linked, setLinked] = useState<Set<string>>(new Set())
  const [tried, setTried] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((cur) => ({ ...cur, [k]: v }))
  const dirty = Boolean(f.name || f.contactName || f.phone || f.email || linked.size)
  useUnsavedChangesGuard(dirty)
  const emailBad = Boolean(f.email) && !/^\S+@\S+\.\S+$/.test(f.email)
  const dupe = state.suppliers.find((s) => s.name.trim().toLowerCase() === f.name.trim().toLowerCase() || (f.document && s.document.replace(/\D/g, '') === f.document.replace(/\D/g, '')))
  const errors = { name: !f.name.trim() ? 'Obrigatório' : undefined, email: emailBad ? 'E-mail inválido' : undefined, lead: Number(f.leadDays) < 0 || f.leadDays === '' ? 'Informe o prazo' : undefined }
  const candidates = d.ingredients.filter((i) => i.active).sort((a, b) => Number(Boolean(a.supplierId)) - Number(Boolean(b.supplierId)) || a.name.localeCompare(b.name))
  const save = () => {
    setTried(true)
    if (errors.name || errors.email || errors.lead) return
    const id = actions.createSupplier({ name: f.name.trim(), contactName: f.contactName, phone: f.phone, email: f.email, document: f.document, categories: f.categories.split(',').map((c) => c.trim()).filter(Boolean), leadDays: Number(f.leadDays), paymentTerms: f.paymentTerms, notes: f.notes })
    for (const ingId of linked) actions.updateIngredient(ingId, { supplierId: id })
    undoToast('Fornecedor cadastrado', linked.size ? `${linked.size} ingrediente(s) vinculados.` : f.name.trim())
    router.push(`/erp/suppliers/${id}`)
  }
  return (
    <PageLayout>
      <PageHeader
        title="Novo fornecedor"
        description="Cadastre uma vez e use em compras, compra sugerida e fichas de ingrediente."
        actions={
          <LinkButton href="/erp/suppliers" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
            Fornecedores
          </LinkButton>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Dados">
            <div className="flex flex-col gap-4">
              <Field label="Razão social ou nome" required error={tried ? errors.name : undefined}>
                <Input value={f.name} onChange={(e) => set('name', e.target.value)} autoFocus autoComplete="off" />
              </Field>
              {dupe && (
                <p className="text-sm text-warning-foreground">
                  Já existe <LinkButton href={`/erp/suppliers/${dupe.id}`} variant="link" size="sm" className="h-auto p-0">{dupe.name}</LinkButton> com esse nome ou documento.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Contato">
                  <Input value={f.contactName} onChange={(e) => set('contactName', e.target.value)} autoComplete="off" />
                </Field>
                <Field label="CNPJ / CPF" optional>
                  <Input value={f.document} onChange={(e) => set('document', e.target.value)} inputMode="numeric" />
                </Field>
                <Field label="Telefone">
                  <Input value={f.phone} onChange={(e) => set('phone', e.target.value)} inputMode="tel" autoComplete="off" />
                </Field>
                <Field label="E-mail" error={tried ? errors.email : undefined}>
                  <Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} spellCheck={false} autoComplete="off" />
                </Field>
              </div>
            </div>
          </Panel>
          <Panel title="Condições">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Prazo de entrega" error={tried ? errors.lead : undefined} hint="Usado para prever quando a compra chega.">
                <Input type="number" min={0} value={f.leadDays} onChange={(e) => set('leadDays', e.target.value)} suffix="dias" />
              </Field>
              <Field label="Condição de pagamento">
                <Input value={f.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)} placeholder="Ex.: 28 dias, à vista" />
              </Field>
              <Field label="O que fornece" hint="Separe por vírgula." className="sm:col-span-2">
                <Input value={f.categories} onChange={(e) => set('categories', e.target.value)} placeholder="Laticínios, Frios" />
              </Field>
              <Field label="Observações" optional className="sm:col-span-2">
                <Textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} placeholder="Pedido mínimo, dia de entrega, etc." />
              </Field>
            </div>
          </Panel>
        </div>
        <aside className="flex flex-col gap-6" aria-label="Ingredientes fornecidos">
          <Panel title="Ingredientes que entrega" description="Vira o fornecedor principal deles. Sem fornecedor aparecem primeiro." flush>
            <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
              {candidates.map((i) => (
                <li key={i.id} className="px-4 py-2.5">
                  <Checkbox
                    checked={linked.has(i.id)}
                    onCheckedChange={(v) =>
                      setLinked((s) => {
                        const n = new Set(s)
                        if (v) n.add(i.id)
                        else n.delete(i.id)
                        return n
                      })
                    }
                    label={i.name}
                    description={i.supplierId ? `Hoje: ${d.supplierName.get(i.supplierId)}` : 'Sem fornecedor'}
                  />
                </li>
              ))}
            </ul>
          </Panel>
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={save}>
            Cadastrar fornecedor
          </Button>
        </aside>
      </div>
    </PageLayout>
  )
}
