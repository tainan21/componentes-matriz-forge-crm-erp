'use client'

import { ArrowLeft, ArrowUpRight, CalendarPlus, CheckSquare, FileText, Handshake, LifeBuoy, MessageCircle, PhoneCall, Plus, Receipt, Search, UserRoundCheck } from 'lucide-react'
import { type ReactNode, useDeferredValue, useState } from 'react'
import { customerHistoryFromErp } from '@/adapters/erp-crm-port'
import { ACTIVITY_SOURCES, type ActivitySourceId, customerActivity } from '@/domain/crm/activity'
import { customerSummary } from '@/domain/crm/pipeline'
import { fmtDate, fmtDateTime, money, relative } from '@/formatters'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useErp } from '@/mocks/store'
import { ActivityTimeline, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Avatar, Badge, Button, buttonVariants, SegmentedControl } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'
import { CustomFieldsPanel } from './crm-custom-fields'
import { DealDialog, InteractionForm, TaskDialog, useCustomerRefs } from './crm-dialogs'

const ACTIVITY_ICON: Record<ActivitySourceId, ReactNode> = {
  conversa: <MessageCircle />,
  contato: <PhoneCall />,
  negocio: <Handshake />,
  tarefa: <CheckSquare />,
  atendimento: <LifeBuoy />,
  lead: <UserRoundCheck />,
  pedido: <Receipt />,
  erp: <FileText />,
}
import { DealCard } from './crm-pipeline'
import { TaskList } from './crm-tasks'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function CrmCustomers() {
  const crm = useCrmMaybe()
  const customers = useCustomerRefs()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<'all' | 'pf' | 'pj'>('all')
  const q = norm(useDeferredValue(query).trim())
  if (!crm) return null
  const rows = customers.filter((c) => (kind === 'all' || c.kind === kind) && (!q || norm(`${c.name} ${c.phone ?? ''} ${c.email ?? ''}`).includes(q)))
  const count = (k: 'pf' | 'pj') => customers.filter((c) => c.kind === k).length
  return (
    <PageLayout>
      <PageHeader
        title="Clientes"
        description="O cadastro é do ERP (um só para a empresa inteira). Aqui você vê o relacionamento de cada um."
        actions={
          <MzLink href="/erp/customers/duplicates" className={buttonVariants({ variant: 'outline' })}>
            <UserRoundCheck aria-hidden="true" />
            Juntar duplicados
          </MzLink>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SegmentedControl
          label="Tipo de cliente"
          value={kind}
          onValueChange={setKind}
          options={[
            { value: 'all', label: 'Todos', count: customers.length },
            { value: 'pf', label: 'Pessoas', count: count('pf') },
            { value: 'pj', label: 'Empresas', count: count('pj') },
          ]}
        />
      <label className="relative flex max-w-md flex-1 items-center">
        <span className="sr-only">Buscar cliente</span>
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome, telefone ou e-mail"
          className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      </div>
      <Panel title={`${rows.length} cliente${rows.length === 1 ? '' : 's'}`}>
        {rows.length === 0 ? (
          <EmptyState icon={<Search aria-hidden="true" />} title="Ninguém encontrado" description="Clientes novos são cadastrados no ERP e aparecem aqui na hora." />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((c) => {
              const s = customerSummary(crm, c.id)
              return (
                <li key={c.id}>
                  <MzLink href={`/crm/customers/${c.id}`} className="flex items-center gap-3 py-3 hover:bg-accent/40">
                    <Avatar name={c.name} size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{c.name}</span>
                        {c.kind === 'pj' && <Badge tone="info">Empresa</Badge>}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {c.orderCount} pedidos no ERP · {s.openDeals.length} oportunidade{s.openDeals.length === 1 ? '' : 's'} aberta{s.openDeals.length === 1 ? '' : 's'}
                      </span>
                    </span>
                    {s.nextTask && <Badge tone="info" className="hidden sm:inline-flex">{`Tarefa ${fmtDate(s.nextTask.dueAt)}`}</Badge>}
                  </MzLink>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </PageLayout>
  )
}

export function CrmCustomerDetail({ id }: { id: string }) {
  const crm = useCrmMaybe()
  const customers = useCustomerRefs()
  const erp = useErp()
  const [dialog, setDialog] = useState<'deal' | 'task' | null>(null)
  const c = customers.find((x) => x.id === id)
  if (!crm) return null
  if (!c)
    return (
      <PageLayout width="narrow">
        <EmptyState icon={<Search aria-hidden="true" />} title="Cliente não encontrado" description="Ele pode ter sido unificado com outro cadastro no ERP." action={<MzLink href="/crm/customers" className="text-sm font-semibold underline">Ver clientes</MzLink>} />
      </PageLayout>
    )
  const s = customerSummary(crm, c.id)
  const deals = crm.deals.filter((d) => d.customerId === c.id)
  const tasks = crm.tasks.filter((t) => t.customerId === c.id).sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt))
  const activity = customerActivity(crm, c.id, customerHistoryFromErp(erp, c.id))
  return (
    <PageLayout>
      <PageHeader
        leading={<Avatar name={c.name} size="lg" />}
        eyebrow={c.kind === 'pj' ? 'Cliente · Empresa' : 'Cliente'}
        title={c.name}
        meta={
          <>
            <Badge tone="neutral">{`${c.orderCount} pedidos · ${money(c.totalCents)} no ERP`}</Badge>
            {s.lastOrderAt && <Badge tone="info">{`Última compra ${new Date(s.lastOrderAt).toLocaleDateString('pt-BR')} · LTV ${money(s.ltvCents ?? 0)}`}</Badge>}
            {c.consentMarketing === true ? <Badge tone="success">Aceita contato</Badge> : c.consentMarketing === false ? <Badge tone="warning">Não aceita marketing</Badge> : <Badge>Consentimento não registrado</Badge>}
          </>
        }
        actions={
          <>
            <MzLink href="/crm/customers" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-accent">
              <ArrowLeft className="size-4" aria-hidden="true" /> Clientes
            </MzLink>
            <Button variant="secondary" icon={<CalendarPlus aria-hidden="true" />} onClick={() => setDialog('task')}>
              Tarefa
            </Button>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setDialog('deal')}>
              Oportunidade
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Oportunidades" description={s.wonCents ? `${money(s.wonCents)} já ganhos com este cliente.` : undefined}>
            {deals.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {deals.map((d) => (
                  <DealCard key={d.id} deal={d} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma oportunidade ainda.</p>
            )}
          </Panel>
          <Panel title="Histórico 360" description="Conversas, contatos, negócios e atendimentos do CRM junto com os pedidos e notas do ERP.">
            <InteractionForm customerId={c.id} />
            <div className="mt-5">
              <ActivityTimeline
                label="Histórico do cliente"
                sources={ACTIVITY_SOURCES.map((s) => ({ id: s.id, label: s.label }))}
                items={activity.map((a) => ({ id: a.id, at: a.at, time: fmtDateTime(a.at), source: a.source, title: a.title, body: a.body, href: a.href, icon: ACTIVITY_ICON[a.source] }))}
                empty={<p className="text-sm text-muted-foreground">Nenhum registro ainda. Registre um contato acima.</p>}
              />
            </div>
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Cadastro (do ERP)" description="Para editar nome, telefone ou consentimento, use o ERP: é o cadastro único.">
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Telefone</dt>
                <dd>{c.phone ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">E-mail</dt>
                <dd className="truncate">{c.email ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Última compra</dt>
                <dd>{c.lastOrderAt ? relative(c.lastOrderAt) : 'sem compra'}</dd>
              </div>
            </dl>
            <MzLink href={`/erp/customers/${c.id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
              Abrir no ERP <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </MzLink>
          </Panel>
          <CustomFieldsPanel customerId={c.id} />
          <Panel title="Tarefas">
            <TaskList tasks={tasks} empty="Nenhuma tarefa para este cliente." />
          </Panel>
          {s.updatedAt && <p className="text-xs text-muted-foreground">{`Relacionamento atualizado em ${fmtDateTime(s.updatedAt)}.`}</p>}
        </div>
      </div>
      {dialog === 'deal' && <DealDialog customerId={c.id} onClose={() => setDialog(null)} />}
      {dialog === 'task' && <TaskDialog customerId={c.id} onClose={() => setDialog(null)} />}
    </PageLayout>
  )
}
