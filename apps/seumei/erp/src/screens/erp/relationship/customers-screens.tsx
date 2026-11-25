'use client'

import { ArrowLeft, Combine, Download, Mail, MessageCircle, Pencil, Phone, Plus, ShieldCheck, ShieldQuestion, ShieldX, Upload } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmtDate, fmtDateTime, money, relative } from '@/formatters'
import { type CustomerView, derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Customer } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, CollectionToolbar, DataTable, type DataColumn, DescriptionList, Dialog, Drawer, type FilterValues, ImportWizard, PageHeader, PageLayout, Panel, SectionTabs, applyFilters, matchesSearch } from '@matriz/blocks'
import { Avatar, Badge, Button, Field, Input, Select, Textarea } from '@matriz/primitives'
import { CHANNEL, CUSTOMER_STAGE, ORDER_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, MzLink } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass, Timeline } from '@matriz/ui'

export const REL_TABS = [
  { href: '/erp/customers', label: 'Clientes' },
  { href: '/erp/crm', label: 'CRM' },
  { href: '/erp/campaigns', label: 'Campanhas' },
  { href: '/erp/automations', label: 'Automações' },
]

export function ConsentBadge({ consent }: { consent: Customer['consent'] }) {
  if (consent.marketing === true)
    return (
      <Badge tone="success" icon={<ShieldCheck aria-hidden="true" />}>
        Aceita contato
      </Badge>
    )
  if (consent.marketing === false)
    return (
      <Badge tone="neutral" icon={<ShieldX aria-hidden="true" />}>
        Não aceita
      </Badge>
    )
  return (
    <Badge tone="warning" icon={<ShieldQuestion aria-hidden="true" />}>
      Não registrado
    </Badge>
  )
}

/** Simple duplicate heuristic: same phone digits or same normalized name. */
export function duplicatePairs(customers: CustomerView[]) {
  const pairs: [CustomerView, CustomerView][] = []
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
  for (let i = 0; i < customers.length; i++)
    for (let j = i + 1; j < customers.length; j++) {
      const a = customers[i]
      const b = customers[j]
      const phone = a.phone && b.phone && a.phone.replace(/\D/g, '') === b.phone.replace(/\D/g, '')
      if (phone || norm(a.name) === norm(b.name)) pairs.push([a, b])
    }
  return pairs
}

/* ====================== List ====================== */

export function CustomersList() {
  return (
    <ModuleGate module="customers">
      <ListInner />
    </ModuleGate>
  )
}

function ListInner() {
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('all')
  const [filters, setFilters] = useState<FilterValues>({})
  const [creating, setCreating] = useState(false)
  const [merging, setMerging] = useState<[CustomerView, CustomerView] | null>(null)
  const dupes = duplicatePairs(d.customers)
  const rows = applyFilters(
    d.customers.filter((c) => (view === 'consent' ? c.consent.marketing === true : view === 'risk' ? c.stage === 'at_risk' : view === 'unknown' ? c.consent.marketing === null : true)).filter((c) => matchesSearch(search, c.name, c.phone ?? '', c.email ?? '', ...c.tags)),
    filters,
    { stage: (c) => c.stage, channel: (c) => c.preferredChannel, source: (c) => c.source },
  )
  const columns: DataColumn<CustomerView>[] = [
    {
      id: 'name',
      header: 'Cliente',
      sortValue: (c) => c.name,
      cell: (c) => (
        <span className="flex items-center gap-3">
          <Avatar name={c.name} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{c.name}</span>
            <span className="truncate text-xs text-muted-foreground">{c.phone ?? c.email ?? 'sem contato'}</span>
          </span>
        </span>
      ),
    },
    { id: 'stage', header: 'Estágio', sortValue: (c) => c.stage, cell: (c) => <VocabBadge meta={CUSTOMER_STAGE[c.stage]} /> },
    { id: 'orders', header: 'Pedidos', align: 'right', sortValue: (c) => c.orderCount, cell: (c) => <span className="tabular">{c.orderCount}</span> },
    { id: 'total', header: 'Total gasto', align: 'right', sortValue: (c) => c.totalCents, cell: (c) => <span className="tabular font-semibold">{money(c.totalCents)}</span> },
    { id: 'last', header: 'Última compra', hideBelow: 'lg', sortValue: (c) => c.lastOrderAt ?? '', cell: (c) => <span className="text-sm">{c.lastOrderAt ? relative(c.lastOrderAt) : '—'}</span> },
    { id: 'consent', header: 'Contato de marketing', hideBelow: 'xl', cell: (c) => <ConsentBadge consent={c.consent} /> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Clientes"
        description="Quem compra de você, quanto e quando. Consentimento de contato só existe se foi registrado: nada é presumido."
        actions={
          <>
            <LinkButton href="/erp/customers/import" variant="ghost" icon={<Upload aria-hidden="true" />}>
              Importar
            </LinkButton>
            <LinkButton href="/erp/customers/export" variant="ghost" icon={<Download aria-hidden="true" />}>
              Exportar
            </LinkButton>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
              Novo cliente
            </Button>
          </>
        }
        tabs={<SectionTabs items={REL_TABS} active="/erp/customers" label="Relacionamento" />}
      />
      <section aria-label="Resumo" className={statGridClass(4)}>
        <StatCard label="Clientes" value={String(d.customers.length)} footer={<span>{d.customers.filter((c) => c.stage === 'new').length} novos</span>} />
        <StatCard label="Fiéis" value={String(d.customers.filter((c) => c.stage === 'loyal').length)} footer={<span>compram com frequência</span>} />
        <StatCard label="Em risco" value={String(d.customers.filter((c) => c.stage === 'at_risk').length)} tone={d.customers.some((c) => c.stage === 'at_risk') ? 'attention' : 'default'} footer={<span>sumiram há um tempo</span>} href="/erp/crm" />
        <StatCard label="Aceitam contato" value={String(d.customers.filter((c) => c.consent.marketing === true).length)} provenance="confirmed" footer={<span>público válido para campanhas</span>} />
      </section>
      {dupes.length > 0 && (
        <Callout
          tone="warning"
          icon={<Combine aria-hidden="true" />}
          title={dupes.length === 1 ? '1 possível cadastro duplicado' : `${dupes.length} possíveis cadastros duplicados`}
          action={
            <span className="flex gap-2">
              <Button size="sm" variant="ink" onClick={() => setMerging(dupes[0])}>
                Revisar este
              </Button>
              {dupes.length > 1 && (
                <LinkButton href="/erp/customers/duplicates" size="sm" variant="secondary">
                  Ver todos
                </LinkButton>
              )}
            </span>
          }
        >
          {dupes[0][0].name} e {dupes[0][1].name} têm o mesmo telefone ou nome.
        </Callout>
      )}
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Nome, telefone, e-mail ou tag"
            views={[
              { id: 'all', label: 'Todos', count: d.customers.length },
              { id: 'consent', label: 'Aceitam contato', count: d.customers.filter((c) => c.consent.marketing === true).length },
              { id: 'unknown', label: 'Sem consentimento', count: d.customers.filter((c) => c.consent.marketing === null).length },
              { id: 'risk', label: 'Em risco', count: d.customers.filter((c) => c.stage === 'at_risk').length },
            ]}
            activeView={view}
            onViewChange={setView}
            filters={[
              { id: 'stage', label: 'Estágio', multiple: true, options: Object.entries(CUSTOMER_STAGE).map(([value, m]) => ({ value, label: m.label })) },
              { id: 'channel', label: 'Canal preferido', options: ['whatsapp', 'email', 'phone', 'none'].map((value) => ({ value, label: CHANNEL[value] ?? value })) },
              { id: 'source', label: 'Origem', options: [{ value: 'order', label: 'Pedido' }, { value: 'manual', label: 'Manual' }, { value: 'import', label: 'Importação' }] },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
            trailing={
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    'clientes.csv',
                    ['Nome', 'Telefone', 'E-mail', 'Estágio', 'Pedidos', 'Total', 'Consentimento'],
                    rows.map((c) => [c.name, c.phone ?? '', c.email ?? '', CUSTOMER_STAGE[c.stage].label, c.orderCount, (c.totalCents / 100).toFixed(2).replace('.', ','), c.consent.marketing === null ? 'não registrado' : c.consent.marketing ? 'sim' : 'não']),
                  )
                }
              >
                CSV
              </Button>
            }
          />
        </div>
        <DataTable rows={rows} columns={columns} getRowId={(c) => c.id} caption="Clientes" rowHref={(c) => `/erp/customers/${c.id}`} defaultSort={{ id: 'total', dir: 'desc' }} empty={<EmptyState variant="no-results" title="Nenhum cliente nesta visão" />} />
      </Panel>
      {creating && <CustomerDrawer customer={null} onClose={() => setCreating(false)} />}
      {merging && <MergeDialog pair={merging} onClose={() => setMerging(null)} />}
    </PageLayout>
  )
}

function CustomerDrawer({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const actions = useErpActions()
  const router = useRouter()
  const undoToast = useUndoToast()
  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [channel, setChannel] = useState<Customer['preferredChannel']>(customer?.preferredChannel ?? 'whatsapp')
  const [tags, setTags] = useState(customer?.tags.join(', ') ?? '')
  const [consent, setConsent] = useState<'yes' | 'no' | 'unknown'>(customer ? (customer.consent.marketing === null ? 'unknown' : customer.consent.marketing ? 'yes' : 'no') : 'unknown')
  const [tried, setTried] = useState(false)
  const emailBad = email && !/^\S+@\S+\.\S+$/.test(email)
  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={customer ? 'Editar' : 'Novo'}
      title={customer?.name ?? 'Cliente'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setTried(true)
              if (!name.trim() || emailBad) return
              const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean)
              const c = consent === 'unknown' ? null : consent === 'yes'
              if (customer) {
                const changed = c !== customer.consent.marketing
                actions.updateCustomer(customer.id, { name: name.trim(), phone: phone || null, email: email || null, preferredChannel: channel, tags: tagList, ...(changed ? { consent: { marketing: c, updatedAt: new Date().toISOString(), source: 'Alterado manualmente na ficha' } } : {}) }, changed ? `Consentimento: ${consent}` : undefined)
                undoToast('Cliente atualizado')
              } else {
                const id = actions.createCustomer({ name: name.trim(), phone: phone || null, email: email || null, preferredChannel: channel, tags: tagList, consent: c })
                undoToast('Cliente cadastrado')
                router.push(`/erp/customers/${id}`)
              }
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome" required error={tried && !name.trim() ? 'Obrigatório' : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telefone / WhatsApp">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="(11) 98888-7777" />
          </Field>
          <Field label="E-mail" error={tried && emailBad ? 'E-mail inválido' : undefined}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Canal preferido">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as Customer['preferredChannel'])} options={['whatsapp', 'email', 'phone', 'none'].map((value) => ({ value, label: CHANNEL[value] }))} />
          </Field>
          <Field label="Tags" hint="Separe por vírgula.">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="vegano, encomendas" />
          </Field>
        </div>
        <Field label="Aceita receber marketing?" hint="Registre só o que o cliente declarou. Em dúvida, deixe “não registrado”.">
          <Select
            value={consent}
            onChange={(e) => setConsent(e.target.value as typeof consent)}
            options={[
              { value: 'unknown', label: 'Não registrado' },
              { value: 'yes', label: 'Sim, declarou que aceita' },
              { value: 'no', label: 'Não, recusou' },
            ]}
          />
        </Field>
      </div>
    </Drawer>
  )
}

export function MergeDialog({ pair, onClose }: { pair: [CustomerView, CustomerView]; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [primary, setPrimary] = useState<0 | 1>(pair[0].orderCount >= pair[1].orderCount ? 0 : 1)
  const p = pair[primary]
  const dup = pair[primary === 0 ? 1 : 0]
  const [fields, setFields] = useState({ name: p.id, phone: (p.phone ? p : dup).id, email: (p.email ? p : dup).id })
  const pick = (k: 'name' | 'phone' | 'email') => (fields[k] === p.id ? p[k] : dup[k])
  // Consent: an explicit "no" always wins; otherwise keep the most recent explicit record.
  const consent = p.consent.marketing === false || dup.consent.marketing === false ? (p.consent.marketing === false ? p.consent : dup.consent) : p.consent.marketing !== null ? p.consent : dup.consent
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Mesclar cadastros"
      description="Escolha qual registro fica e de onde vem cada dado. Pedidos dos dois passam para o principal."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Não são a mesma pessoa
          </Button>
          <Button
            variant="primary"
            icon={<Combine aria-hidden="true" />}
            onClick={() => {
              actions.mergeCustomers(p.id, dup.id, { name: pick('name') ?? p.name, phone: pick('phone'), email: pick('email'), consent })
              undoToast('Cadastros mesclados', 'O duplicado fica preservado na auditoria.')
              onClose()
            }}
          >
            Mesclar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Registro principal">
        {pair.map((c, i) => (
          <button key={c.id} type="button" role="radio" aria-checked={primary === i} onClick={() => setPrimary(i as 0 | 1)} className={cn('flex flex-col gap-1 rounded-xl border p-4 text-left', primary === i ? 'border-2 border-border-strong bg-primary/10' : 'border-border')}>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{primary === i ? 'Principal' : 'Duplicado'}</span>
            <span className="font-medium">{c.name}</span>
            <span className="text-sm text-muted-foreground">
              {c.orderCount} pedidos · {money(c.totalCents)} · desde {fmtDate(c.createdAt)}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {(['name', 'phone', 'email'] as const).map((k) => (
          <Field key={k} label={k === 'name' ? 'Nome' : k === 'phone' ? 'Telefone' : 'E-mail'}>
            <Select value={fields[k]} onChange={(e) => setFields((f) => ({ ...f, [k]: e.target.value }))} options={pair.map((c) => ({ value: c.id, label: c[k] || '(vazio)' }))} />
          </Field>
        ))}
        <Callout tone="info">
          Consentimento resultante: <ConsentBadge consent={consent} /> Uma recusa explícita sempre prevalece.
        </Callout>
      </div>
    </Dialog>
  )
}

/* ====================== Detail ====================== */

export function CustomerDetail({ customerId }: { customerId: string }) {
  const state = useErp()
  const c = derive(state).customerById.get(customerId)
  const merged = state.customers.find((x) => x.id === customerId)?.mergedInto
  return (
    <ModuleGate module="customers">
      {c ? (
        <DetailInner c={c} />
      ) : merged ? (
        <PageLayout width="narrow">
          <Callout tone="info" title="Este cadastro foi mesclado" action={<LinkButton href={`/erp/customers/${merged}`} size="sm" variant="ink">Abrir cadastro principal</LinkButton>}>
            Os pedidos e notas agora vivem no registro principal.
          </Callout>
        </PageLayout>
      ) : (
        <RecordNotFound entity="Cliente" backHref="/erp/customers" backLabel="Voltar para clientes" />
      )}
    </ModuleGate>
  )
}

function DetailInner({ c }: { c: CustomerView }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const orders = state.orders.filter((o) => o.customerId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const favorite = new Map<string, number>()
  for (const o of orders) for (const it of o.items) favorite.set(it.variantId, (favorite.get(it.variantId) ?? 0) + it.quantity)
  const top = [...favorite.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const tasks = state.crmTasks.filter((t) => t.customerId === c.id)
  const digits = c.phone?.replace(/\D/g, '')
  return (
    <PageLayout>
      <PageHeader
        leading={<Avatar name={c.name} size="lg" />}
        eyebrow="Cliente"
        title={c.name}
        description={`Cliente desde ${fmtDate(c.createdAt)} · origem ${c.source === 'order' ? 'pedido' : c.source === 'import' ? 'importação' : 'cadastro manual'}`}
        meta={
          <>
            <VocabBadge meta={CUSTOMER_STAGE[c.stage]} />
            <ConsentBadge consent={c.consent} />
            {c.tags.map((t) => (
              <Badge key={t} tone="neutral">
                {t}
              </Badge>
            ))}
          </>
        }
        actions={
          <>
            <LinkButton href="/erp/customers" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Clientes
            </LinkButton>
            <Button variant="secondary" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(true)}>
              Editar
            </Button>
            <LinkButton href="/erp/orders/new" variant="primary" icon={<Plus aria-hidden="true" />}>
              Nova venda
            </LinkButton>
          </>
        }
      />
      <section aria-label="Indicadores" className={statGridClass()}>
        <StatCard label="Total gasto" value={money(c.totalCents)} provenance="confirmed" footer={<span>{c.orderCount} pedidos</span>} />
        <StatCard label="Ticket médio" value={money(c.avgTicketCents)} footer={<span>por pedido</span>} />
        <StatCard label="Última compra" value={c.lastOrderAt ? relative(c.lastOrderAt) : '—'} footer={<span>{c.lastOrderAt ? fmtDateTime(c.lastOrderAt) : 'nenhuma ainda'}</span>} />
      </section>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Pedidos" flush>
            {orders.length === 0 ? (
              <div className="p-5">
                <EmptyState title="Nenhum pedido" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {orders.slice(0, 12).map((o) => (
                  <li key={o.id}>
                    <MzLink href={`/erp/orders/${o.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-accent/50">
                      <span className="tabular font-semibold">#{o.number}</span>
                      <span className="flex-1 truncate text-sm text-muted-foreground">{o.items.map((it) => `${it.quantity}× ${itemLabel(it, d)}`).join(', ')}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">{fmtDate(o.createdAt)}</span>
                      <VocabBadge meta={ORDER_STATUS[o.status]} />
                      <span className="tabular w-20 text-right font-semibold">{money(d.orderTotal.get(o.id) ?? 0)}</span>
                    </MzLink>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Notas internas" description="Visíveis só para a equipe.">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!note.trim()) return
                actions.addCustomerNote(c.id, note.trim())
                setNote('')
                undoToast('Nota registrada')
              }}
            >
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Ex.: prefere pão bem assado; alérgica a nozes" aria-label="Nova nota" className="flex-1" />
              <Button type="submit" variant="secondary" disabled={!note.trim()}>
                Salvar
              </Button>
            </form>
            {c.notes.length > 0 && <Timeline className="mt-5" items={c.notes.map((n) => ({ id: n.id, title: n.text, time: fmtDateTime(n.at), actor: d.memberName.get(n.actorId) }))} />}
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel title="Contato">
            <DescriptionList
              columns={1}
              items={[
                { label: 'Telefone', value: c.phone ? <a href={`tel:${digits}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"><Phone className="size-3.5" aria-hidden="true" />{c.phone}</a> : '—' },
                { label: 'E-mail', value: c.email ? <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 break-all underline-offset-4 hover:underline"><Mail className="size-3.5" aria-hidden="true" />{c.email}</a> : '—' },
                { label: 'Prefere', value: CHANNEL[c.preferredChannel] },
                { label: 'Consentimento', value: <span className="flex flex-col items-start gap-1"><ConsentBadge consent={c.consent} />{c.consent.source && <span className="text-xs text-muted-foreground">{c.consent.source}{c.consent.updatedAt ? ` · ${fmtDate(c.consent.updatedAt)}` : ''}</span>}</span> },
              ]}
            />
            {digits && c.consent.marketing !== false && (
              <a href={`https://wa.me/55${digits}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2 text-sm font-medium hover:bg-accent">
                <MessageCircle className="size-4" aria-hidden="true" />
                Abrir conversa no WhatsApp
              </a>
            )}
          </Panel>
          {top.length > 0 && (
            <Panel title="Mais pede">
              <ol className="flex flex-col gap-1.5 text-sm">
                {top.map(([variantId, n]) => {
                  const pv = d.variantById.get(variantId)
                  return (
                    <li key={variantId} className="flex justify-between gap-2">
                      <span className="truncate">{pv ? itemLabel({ productId: pv.product.id, variantId }, d) : '?'}</span>
                      <span className="tabular text-muted-foreground">{n}×</span>
                    </li>
                  )
                })}
              </ol>
            </Panel>
          )}
          <Panel title="Próximos passos">
            {c.nextAction && (
              <p className="mb-3 rounded-xl bg-primary/12 px-3 py-2 text-sm">
                {c.nextAction.text} <span className="text-muted-foreground">até {fmtDate(c.nextAction.dueAt)}</span>
              </p>
            )}
            {tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem tarefas. Crie no CRM.</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm">
                {tasks.map((t) => (
                  <li key={t.id} className={cn('flex justify-between gap-2', t.done && 'text-muted-foreground line-through')}>
                    <span className="truncate">{t.title}</span>
                    <span className="text-xs">{fmtDate(t.dueAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
      {editing && <CustomerDrawer customer={c} onClose={() => setEditing(false)} />}
    </PageLayout>
  )
}

/* ====================== Import ====================== */

export function CustomersImport() {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const phones = new Set(state.customers.map((c) => c.phone?.replace(/\D/g, '')).filter(Boolean))
  return (
    <ModuleGate module="customers">
      <PageLayout width="narrow">
        <PageHeader
          title="Importar clientes"
          description="Traga contatos de outra planilha. A coluna de consentimento só vale com “sim” ou “não” explícitos."
          actions={
            <LinkButton href="/erp/customers" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Clientes
            </LinkButton>
          }
        />
        <Panel>
          <ImportWizard
            entity="clientes"
            sample={{
              fileName: 'clientes-antigos.csv',
              rows: [
                ['nome', 'telefone', 'email', 'aceita_marketing'],
                ['Beatriz Lacerda', '(11) 97777-1234', 'bia@exemplo.com', 'sim'],
                ['Otávio Ramos', '(11) 96666-4321', '', ''],
                ['', '(11) 95555-0000', 'semnome@exemplo.com', 'não'],
                ['Luana Pires', '(11) 94444-9876', 'luana@exemplo', 'talvez'],
              ],
            }}
            fields={[
              { id: 'name', label: 'Nome', required: true, aliases: ['nome', 'cliente', 'name'] },
              { id: 'phone', label: 'Telefone', aliases: ['telefone', 'celular', 'whatsapp', 'phone'] },
              { id: 'email', label: 'E-mail', aliases: ['email', 'e-mail'] },
              { id: 'consent', label: 'Consentimento', aliases: ['aceita_marketing', 'consentimento', 'opt-in'] },
            ]}
            validate={(row) => {
              if (!row.name?.trim()) return { status: 'error', message: 'Sem nome', field: 'name' }
              if (row.email && !/^\S+@\S+\.\S+$/.test(row.email)) return { status: 'error', message: 'E-mail inválido', field: 'email' }
              if (row.consent && !['sim', 'não', 'nao'].includes(row.consent.toLowerCase())) return { status: 'error', message: 'Consentimento deve ser sim ou não', field: 'consent' }
              if (row.phone && phones.has(row.phone.replace(/\D/g, ''))) return { status: 'duplicate', message: 'Telefone já cadastrado' }
              return { status: 'ok' }
            }}
            confirmNotice={<Callout tone="info">Linhas sem consentimento explícito entram como “não registrado” e ficam fora das campanhas.</Callout>}
            onConfirm={(rows) => {
              actions.importCustomers(rows)
              return { accepted: rows.length, skipped: 0, rejected: 0 }
            }}
            onDone={() => router.push('/erp/customers')}
          />
        </Panel>
      </PageLayout>
    </ModuleGate>
  )
}
