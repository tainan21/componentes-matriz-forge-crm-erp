'use client'

import { CalendarPlus, Megaphone, Pause, Play, Plus, RotateCw, Workflow } from 'lucide-react'
import { useState } from 'react'
import { fmtDate, fmtDateTime, integer, money, relative } from '@/formatters'
import { type CustomerView, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Campaign, CustomerStage } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, Drawer, PageHeader, PageLayout, Panel, SectionTabs, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, CurrencyInput, Field, Input, Select, Textarea } from '@matriz/primitives'
import { AUTOMATION_STATUS, CAMPAIGN_STATUS, CHANNEL, CUSTOMER_STAGE, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge, StatCard, statGridClass, Timeline } from '@matriz/ui'
import { ConsentBadge, REL_TABS } from './customers-screens'

const STAGES: CustomerStage[] = ['new', 'active', 'loyal', 'at_risk', 'inactive']
const STAGE_HINT: Record<CustomerStage, string> = {
  new: 'Primeira compra recente',
  active: 'Compra com regularidade',
  loyal: 'Volta sempre, ticket alto',
  at_risk: 'Sumiu: hora de chamar de volta',
  inactive: 'Sem compras há muito tempo',
}

/* ====================== CRM ====================== */

/** `/erp/growth` reuses this same workspace with a growth-oriented framing instead of a parallel product. */
export function CrmScreen({ entry = 'crm' }: { entry?: 'crm' | 'growth' }) {
  return (
    <ModuleGate module="customers">
      <CrmInner entry={entry} />
    </ModuleGate>
  )
}

function GrowthStrip({ customers }: { customers: CustomerView[] }) {
  const now = useNow()
  const monthAgo = now - 30 * 86400_000
  const fresh = customers.filter((c) => Date.parse(c.createdAt) >= monthAgo).length
  const buyers = customers.filter((c) => c.orderCount > 0)
  const returning = buyers.filter((c) => c.orderCount > 1).length
  const reachable = customers.filter((c) => c.consent.marketing === true && (c.stage === 'at_risk' || c.stage === 'inactive')).length
  const steps = [
    { label: 'Novos em 30 dias', value: fresh, hint: 'chegaram por pedidos' },
    { label: 'Voltaram a comprar', value: buyers.length ? `${Math.round((returning / buyers.length) * 100)}%` : '—', hint: `${returning} de ${buyers.length} compradores` },
    { label: 'Dá para reconquistar', value: reachable, hint: 'em risco ou inativos que aceitam contato' },
  ]
  return (
    <section aria-label="Funil de crescimento" className="grid overflow-hidden rounded-2xl border-2 border-border-strong sm:grid-cols-3">
      {steps.map((st, i) => (
        <div key={st.label} className={cn('flex flex-col gap-1 p-5', i === 2 ? 'bg-primary/15' : 'bg-card', i > 0 && 'border-t-2 border-border-strong sm:border-l-2 sm:border-t-0')}>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {i + 1}. {st.label}
          </span>
          <span className="tabular font-display text-3xl font-bold">{st.value}</span>
          <span className="text-sm text-muted-foreground">{st.hint}</span>
        </div>
      ))}
    </section>
  )
}

function CrmInner({ entry }: { entry: 'crm' | 'growth' }) {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [taskFor, setTaskFor] = useState<CustomerView | null | 'free'>(null)
  const [showDone, setShowDone] = useState(false)
  const byStage = new Map(STAGES.map((s) => [s, d.customers.filter((c) => c.stage === s).sort((a, b) => b.totalCents - a.totalCents)]))
  const tasks = state.crmTasks.filter((t) => showDone || !t.done).sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt))
  const overdue = state.crmTasks.filter((t) => !t.done && Date.parse(t.dueAt) < now)
  const atRiskValue = (byStage.get('at_risk') ?? []).reduce((a, c) => a + c.avgTicketCents, 0)
  return (
    <PageLayout width="full">
      <PageHeader
        eyebrow={entry === 'growth' ? 'Workspace de relacionamento' : undefined}
        title={entry === 'growth' ? 'Crescimento' : 'CRM'}
        description={entry === 'growth' ? 'Trazer gente nova, fazer voltar e reconquistar quem sumiu. É o mesmo workspace do CRM, com foco em crescer.' : 'Seus clientes por momento de relacionamento. O estágio é calculado pela frequência de compra; as ações são suas.'}
        actions={
          <>
            {entry === 'growth' && (
              <MzLink href="/erp/campaigns" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-accent">
                <Megaphone className="size-4" aria-hidden="true" />
                Campanhas
              </MzLink>
            )}
            <Button variant="primary" icon={<CalendarPlus aria-hidden="true" />} onClick={() => setTaskFor('free')}>
              Nova tarefa
            </Button>
          </>
        }
        tabs={<SectionTabs items={REL_TABS} active="/erp/crm" label="Relacionamento" />}
      />
      {entry === 'growth' && <GrowthStrip customers={d.customers} />}
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Para reconquistar" value={String(byStage.get('at_risk')?.length ?? 0)} tone={(byStage.get('at_risk')?.length ?? 0) > 0 ? 'attention' : 'default'} footer={<span>clientes em risco</span>} />
        <StatCard label="Potencial por visita" value={money(atRiskValue)} provenance="estimate" footer={<span>se cada um voltar uma vez</span>} />
        <StatCard label="Tarefas atrasadas" value={String(overdue.length)} footer={<span>de {state.crmTasks.filter((t) => !t.done).length} abertas</span>} />
      </section>
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2 scrollbar-thin">
          {STAGES.map((s) => (
            <section key={s} aria-label={CUSTOMER_STAGE[s].label} className="flex w-72 shrink-0 snap-start flex-col gap-3 rounded-2xl bg-sunken/60 p-3">
              <header className="flex flex-col gap-0.5 px-1">
                <span className="flex items-center gap-2">
                  <VocabBadge meta={CUSTOMER_STAGE[s]} />
                  <span className="tabular text-sm text-muted-foreground">{byStage.get(s)?.length}</span>
                </span>
                <span className="text-xs text-muted-foreground">{STAGE_HINT[s]}</span>
              </header>
              <ul className="flex flex-col gap-2">
                {(byStage.get(s) ?? []).slice(0, 8).map((c) => (
                  <li key={c.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-elev-1">
                    <MzLink href={`/erp/customers/${c.id}`} className="flex items-center gap-2.5">
                      <Avatar name={c.name} size="sm" />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium">{c.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {c.orderCount} pedidos · {c.lastOrderAt ? relative(c.lastOrderAt) : 'sem compra'}
                        </span>
                      </span>
                    </MzLink>
                    <div className="flex items-center justify-between gap-2">
                      <ConsentBadge consent={c.consent} />
                      <Button variant="ghost" size="xs" onClick={() => setTaskFor(c)}>
                        + tarefa
                      </Button>
                    </div>
                  </li>
                ))}
                {(byStage.get(s)?.length ?? 0) > 8 && (
                  <li>
                    <MzLink href="/erp/customers" className="block rounded-lg px-2 py-1 text-center text-xs font-medium text-muted-foreground hover:bg-accent">
                      ver mais {(byStage.get(s)?.length ?? 0) - 8}
                    </MzLink>
                  </li>
                )}
                {byStage.get(s)?.length === 0 && <li className="px-1 py-4 text-center text-xs text-muted-foreground">Ninguém aqui.</li>}
              </ul>
            </section>
          ))}
        </div>
        <Panel
          title="Tarefas"
          actions={<Checkbox label="Mostrar concluídas" checked={showDone} onCheckedChange={setShowDone} />}
          className="2xl:sticky 2xl:top-20 2xl:self-start"
        >
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma tarefa aberta.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {tasks.map((t) => {
                const late = !t.done && Date.parse(t.dueAt) < now
                return (
                  <li key={t.id} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-accent/50">
                    <Checkbox
                      checked={t.done}
                      onCheckedChange={() => {
                        actions.toggleTask(t.id)
                        if (!t.done) undoToast('Tarefa concluída', t.title)
                      }}
                      aria-label={`Concluir: ${t.title}`}
                      className="mt-0.5"
                    />
                    <div className={cn('min-w-0 flex-1 text-sm', t.done && 'text-muted-foreground line-through')}>
                      <p className="font-medium">{t.title}</p>
                      <p className={cn('text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                        {late ? 'Atrasada · ' : ''}
                        {fmtDate(t.dueAt)} · {d.memberName.get(t.assigneeId)}
                        {t.customerId ? ` · ${d.customerById.get(t.customerId)?.name ?? ''}` : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>
      {taskFor && <TaskDialog customer={taskFor === 'free' ? null : taskFor} onClose={() => setTaskFor(null)} />}
    </PageLayout>
  )
}

function TaskDialog({ customer, onClose }: { customer: CustomerView | null; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const [title, setTitle] = useState(customer ? (customer.stage === 'at_risk' ? `Chamar ${customer.name.split(' ')[0]} de volta` : `Falar com ${customer.name.split(' ')[0]}`) : '')
  const [customerId, setCustomerId] = useState(customer?.id ?? '')
  const [due, setDue] = useState(() => new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10))
  const [assignee, setAssignee] = useState(state.currentMemberId)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova tarefa"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={() => {
              actions.createTask({ customerId: customerId || null, title: title.trim(), dueAt: new Date(due + 'T12:00:00-03:00').toISOString(), assigneeId: assignee })
              toast({ title: 'Tarefa criada', tone: 'success' })
              onClose()
            }}
          >
            Criar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="O que fazer">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </Field>
        <Field label="Cliente" optional>
          <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} options={[{ value: '', label: 'Nenhum' }, ...d.customers.map((c) => ({ value: c.id, label: c.name }))]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prazo">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Responsável">
            <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} options={state.members.filter((m) => m.status === 'active').map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}

/* ====================== Campaigns ====================== */

export function CampaignsScreen() {
  return (
    <ModuleGate module="customers">
      <CampaignsInner />
    </ModuleGate>
  )
}

function CampaignsInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<Campaign | null>(null)
  const running = state.campaigns.filter((c) => c.status === 'running')
  const finished = state.campaigns.filter((c) => c.actual)
  const revenue = finished.reduce((a, c) => a + (c.actual?.revenueCents ?? 0), 0)
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Campanhas"
        description="Planeje, acompanhe e compare previsto com realizado. Público conta só quem aceitou contato."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova campanha
          </Button>
        }
        tabs={<SectionTabs items={REL_TABS} active="/erp/campaigns" label="Relacionamento" />}
      />
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Em andamento" value={String(running.length)} footer={<span>{state.campaigns.filter((c) => c.status === 'scheduled').length} agendadas</span>} />
        <StatCard label="Receita atribuída" value={money(revenue)} provenance="estimate" footer={<span>pedidos com cupom ou origem da campanha</span>} />
        <StatCard label="Público com consentimento" value={String(derive(state).customers.filter((c) => c.consent.marketing === true).length)} provenance="confirmed" footer={<span>máximo alcançável hoje</span>} />
      </section>
      {state.campaigns.length === 0 ? (
        <EmptyState icon={<Megaphone aria-hidden="true" />} title="Nenhuma campanha" action={<Button onClick={() => setCreating(true)}>Criar a primeira</Button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.campaigns.map((c) => {
            const reachPct = c.actual ? Math.min(100, (c.actual.reach / Math.max(1, c.planned.reach)) * 100) : 0
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setOpen(c)} className="flex h-full w-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-left shadow-elev-1 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-foreground/30">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-display text-lg font-semibold leading-snug">{c.name}</span>
                    <VocabBadge meta={CAMPAIGN_STATUS[c.status]} pulse={c.status === 'running'} />
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{c.objective}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="neutral">{CHANNEL[c.channel]}</Badge>
                    <Badge tone="neutral">
                      {fmtDate(c.startAt)} – {fmtDate(c.endAt)}
                    </Badge>
                  </div>
                  <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Alcance</dt>
                      <dd className="tabular text-sm font-semibold">
                        {c.actual ? integer(c.actual.reach) : '—'}
                        <span className="font-normal text-muted-foreground">/{integer(c.planned.reach)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Pedidos</dt>
                      <dd className="tabular text-sm font-semibold">
                        {c.actual ? c.actual.orders : '—'}
                        <span className="font-normal text-muted-foreground">/{c.planned.orders}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Receita</dt>
                      <dd className="tabular text-sm font-semibold">{c.actual ? money(c.actual.revenueCents) : '—'}</dd>
                    </div>
                  </dl>
                  {c.actual && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${reachPct}%` }} />
                    </div>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {creating && <CampaignDialog onClose={() => setCreating(false)} />}
      {open && (
        <Drawer
          open
          onOpenChange={(o) => !o && setOpen(null)}
          eyebrow="Campanha"
          title={open.name}
          description={open.objective}
          width="lg"
          footer={
            <>
              {(open.status === 'draft' || open.status === 'paused') && (
                <Button
                  variant="primary"
                  icon={<Play aria-hidden="true" />}
                  onClick={() => {
                    actions.setCampaignStatus(open.id, open.status === 'draft' ? 'scheduled' : 'running')
                    undoToast(open.status === 'draft' ? 'Campanha agendada' : 'Campanha retomada')
                    setOpen(null)
                  }}
                >
                  {open.status === 'draft' ? 'Agendar' : 'Retomar'}
                </Button>
              )}
              {(open.status === 'running' || open.status === 'scheduled') && (
                <Button
                  variant="secondary"
                  icon={<Pause aria-hidden="true" />}
                  onClick={() => {
                    actions.setCampaignStatus(open.id, 'paused')
                    undoToast('Campanha pausada')
                    setOpen(null)
                  }}
                >
                  Pausar
                </Button>
              )}
              {open.status === 'running' && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    actions.setCampaignStatus(open.id, 'finished')
                    undoToast('Campanha encerrada')
                    setOpen(null)
                  }}
                >
                  Encerrar
                </Button>
              )}
            </>
          }
        >
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              <VocabBadge meta={CAMPAIGN_STATUS[open.status]} />
              <Badge tone="neutral">{CHANNEL[open.channel]}</Badge>
              <Badge tone="neutral">Público: {open.audience}</Badge>
            </div>
            <table className="w-full text-sm">
              <caption className="sr-only">Previsto versus realizado</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 font-medium">Métrica</th>
                  <th className="py-2 text-right font-medium">Previsto</th>
                  <th className="py-2 text-right font-medium">Realizado</th>
                </tr>
              </thead>
              <tbody className="tabular">
                <tr className="border-b border-border">
                  <td className="py-2">Alcance</td>
                  <td className="py-2 text-right">{integer(open.planned.reach)}</td>
                  <td className="py-2 text-right font-semibold">{open.actual ? integer(open.actual.reach) : '—'}</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2">Pedidos</td>
                  <td className="py-2 text-right">{open.planned.orders}</td>
                  <td className="py-2 text-right font-semibold">{open.actual ? open.actual.orders : '—'}</td>
                </tr>
                <tr>
                  <td className="py-2">Investimento / Receita</td>
                  <td className="py-2 text-right">{money(open.planned.budgetCents)}</td>
                  <td className="py-2 text-right font-semibold">{open.actual ? money(open.actual.revenueCents) : '—'}</td>
                </tr>
              </tbody>
            </table>
            {open.actual && open.planned.budgetCents > 0 && (
              <p className="rounded-xl bg-sunken/70 px-4 py-3 text-sm">
                Retorno estimado: <span className="tabular font-display text-lg font-bold">{(open.actual.revenueCents / open.planned.budgetCents).toFixed(1).replace('.', ',')}×</span> o investido <ProvenanceBadge kind="estimate" compact />
              </p>
            )}
            <Callout tone="info">Envios são simulados neste protótipo. Em produção, o disparo respeita consentimento e horário de silêncio.</Callout>
          </div>
        </Drawer>
      )}
    </PageLayout>
  )
}

function CampaignDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const [name, setName] = useState('')
  const [objective, setObjective] = useState('')
  const [channel, setChannel] = useState<Campaign['channel']>('whatsapp')
  const [audience, setAudience] = useState('at_risk')
  const [start, setStart] = useState(() => new Date(Date.now() + 86400_000).toISOString().slice(0, 10))
  const [end, setEnd] = useState(() => new Date(Date.now() + 8 * 86400_000).toISOString().slice(0, 10))
  const [budget, setBudget] = useState<number | null>(0)
  const consenting = d.customers.filter((c) => c.consent.marketing === true)
  const pool = audience === 'all' ? consenting : consenting.filter((c) => c.stage === audience)
  const label = audience === 'all' ? 'Todos com consentimento' : `${CUSTOMER_STAGE[audience as CustomerStage].label} com consentimento`
  const valid = name.trim() && end >= start
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova campanha"
      description="Começa como rascunho. Você agenda quando estiver pronta."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!valid}
            onClick={() => {
              actions.createCampaign({ name: name.trim(), objective: objective.trim(), channel, status: 'draft', startAt: new Date(start + 'T09:00:00-03:00').toISOString(), endAt: new Date(end + 'T20:00:00-03:00').toISOString(), audience: label, audienceSize: pool.length, planned: { reach: pool.length, budgetCents: budget ?? 0, orders: Math.max(1, Math.round(pool.length * 0.18)) } })
              toast({ title: 'Campanha criada como rascunho', tone: 'success' })
              onClose()
            }}
          >
            Criar rascunho
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Volta do café da tarde" autoFocus />
        </Field>
        <Field label="Objetivo" className="sm:col-span-2">
          <Textarea value={objective} onChange={(e) => setObjective(e.target.value)} rows={2} placeholder="Ex.: trazer de volta quem não compra há 30 dias com um combo" />
        </Field>
        <Field label="Canal">
          <Select value={channel} onChange={(e) => setChannel(e.target.value as Campaign['channel'])} options={(['whatsapp', 'email', 'instagram', 'loja', 'balcao'] as const).map((v) => ({ value: v, label: CHANNEL[v] }))} />
        </Field>
        <Field label="Público" hint={`${pool.length} pessoa(s) com consentimento explícito`}>
          <Select value={audience} onChange={(e) => setAudience(e.target.value)} options={[{ value: 'all', label: 'Todos' }, ...(['new', 'active', 'loyal', 'at_risk', 'inactive'] as const).map((s) => ({ value: s, label: CUSTOMER_STAGE[s].label }))]} />
        </Field>
        <Field label="Início">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Fim" error={end < start ? 'Termina antes de começar' : undefined}>
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Field label="Investimento previsto" optional>
          <CurrencyInput valueCents={budget} onValueChange={setBudget} />
        </Field>
      </div>
    </Dialog>
  )
}

/* ====================== Automations ====================== */

export function AutomationsScreen() {
  return (
    <ModuleGate module="customers">
      <AutomationsInner />
    </ModuleGate>
  )
}

function AutomationsInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [open, setOpen] = useState<string | null>(null)
  const current = state.automations.find((a) => a.id === open)
  return (
    <PageLayout>
      <PageHeader
        title="Automações"
        description="Regras que trabalham sozinhas: quando algo acontece, o SeuMei faz uma ação. Tudo com registro de execução."
        tabs={<SectionTabs items={REL_TABS} active="/erp/automations" label="Relacionamento" />}
      />
      {state.automations.some((a) => a.status === 'error') && <Callout tone="danger" title="Uma automação está com erro">Abra para ver a última execução e corrigir.</Callout>}
      <ul className="flex flex-col gap-3">
        {state.automations.map((a) => (
          <li key={a.id} className={cn('flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 shadow-elev-1', a.status === 'error' ? 'border-destructive/50' : 'border-border')}>
            <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl border-2', a.status === 'active' ? 'border-border-strong bg-primary text-primary-foreground' : 'border-border bg-muted text-muted-foreground')}>
              <Workflow className="size-5" aria-hidden="true" />
            </span>
            <button type="button" onClick={() => setOpen(a.id)} className="min-w-0 flex-1 text-left">
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {a.name} <VocabBadge meta={AUTOMATION_STATUS[a.status]} />
              </span>
              <span className="block text-sm text-muted-foreground">
                Quando <span className="font-medium text-foreground">{a.trigger}</span> → {a.action}
              </span>
              <span className="block text-xs text-muted-foreground">
                {a.schedule ? `${a.schedule} · ` : ''}
                {a.lastRunAt ? `última execução ${relative(a.lastRunAt)}` : 'nunca executou'}
              </span>
            </button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<RotateCw aria-hidden="true" />}
                onClick={() => {
                  actions.runAutomation(a.id)
                  undoToast('Execução registrada', a.status === 'error' ? 'Falhou de novo: veja o detalhe.' : 'Simulação concluída.')
                }}
              >
                Executar agora
              </Button>
              <Button
                variant={a.status === 'active' ? 'secondary' : 'primary'}
                size="sm"
                icon={a.status === 'active' ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                onClick={() => {
                  actions.toggleAutomation(a.id)
                  undoToast(a.status === 'active' ? 'Automação pausada' : 'Automação ativada', a.name)
                }}
              >
                {a.status === 'active' ? 'Pausar' : 'Ativar'}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {current && (
        <Drawer open onOpenChange={(o) => !o && setOpen(null)} eyebrow="Automação" title={current.name} description={current.description} width="lg">
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-sunken/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quando</p>
                <p className="mt-1 text-sm font-medium">{current.trigger}</p>
              </div>
              <div className="rounded-xl bg-sunken/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Então</p>
                <p className="mt-1 text-sm font-medium">{current.action}</p>
              </div>
            </div>
            <Panel title="Execuções" as="div">
              {current.runs.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma execução registrada.</p>
              ) : (
                <Timeline items={current.runs.map((r) => ({ id: r.id, title: r.result === 'success' ? 'Sucesso' : r.result === 'skipped' ? 'Pulada' : 'Falhou', description: r.note, time: fmtDateTime(r.at), tone: r.result === 'success' ? 'success' : r.result === 'failed' ? 'danger' : 'neutral' }))} />
              )}
            </Panel>
          </div>
        </Drawer>
      )}
    </PageLayout>
  )
}
