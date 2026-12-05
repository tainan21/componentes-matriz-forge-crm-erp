'use client'

import { ArrowLeft, Building2, CheckCircle2, Trash2, UserPlus, UserRoundCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { LEAD_SOURCE_LABEL, LEAD_SOURCES, LEAD_STATUS_META, type Lead, type LeadSource, type LeadStatus } from '@/domain/crm/contracts'
import { leadCounts, matchCustomer, scoreLead } from '@/domain/crm/leads'
import { fmtDateTime, relative } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { SelectionActionBar, Callout, Dialog, PageHeader, PageLayout, Panel, RecordDetail, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, EmptyState, Field, Input, Progress, Select, Textarea } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { useCustomerRefs, useMembers } from './crm-dialogs'
import { useCreateParam } from './use-create-param'

type LeadFilter = 'open' | LeadStatus

const FILTERS: { id: LeadFilter; label: string }[] = [
  { id: 'open', label: 'Em aberto' },
  { id: 'new', label: 'Novos' },
  { id: 'contacted', label: 'Em contato' },
  { id: 'qualified', label: 'Qualificados' },
  { id: 'converted', label: 'Viraram clientes' },
  { id: 'discarded', label: 'Descartados' },
]

const isOpenLead = (l: Lead) => l.status !== 'converted' && l.status !== 'discarded'

export function CrmLeads() {
  const crm = useCrmMaybe()
  const { nameOf, me } = useMembers()
  const actions = useCrmActions()
  const { toast } = useToast()
  const now = useNow(60_000)
  const [creating, setCreating] = useCreateParam('novo')
  const [filter, setFilter] = useState<LeadFilter>('open')
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  if (!crm) return null
  const leads = crm.leads ?? []
  const counts = leadCounts(leads)
  const rows = leads.filter((l) => (filter === 'open' ? isOpenLead(l) : l.status === filter)).sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt))
  const selectedOpen = rows.filter((l) => selected.has(l.id) && isOpenLead(l))

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const changeFilter = (f: LeadFilter) => {
    setFilter(f)
    setSelected(new Set())
  }
  const runOnSelection = (label: string, apply: (id: string) => unknown) => {
    if (!actions || selectedOpen.length === 0) return
    for (const l of selectedOpen) apply(l.id)
    toast({ title: label, description: `${selectedOpen.length} lead${selectedOpen.length === 1 ? '' : 's'} atualizado${selectedOpen.length === 1 ? '' : 's'}.`, tone: 'success' })
    setSelected(new Set())
  }

  return (
    <PageLayout>
      <PageHeader
        title="Leads"
        description="Pessoas interessadas que ainda não são clientes. Ao converter, o cadastro vai para o ERP uma única vez."
        actions={
          <Button variant="primary" icon={<UserPlus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Novo lead
          </Button>
        }
      />
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar leads">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => changeFilter(f.id)}
            className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring', filter === f.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
          >
            {f.label}
            <span className="tabular-nums opacity-80">{counts[f.id]}</span>
          </button>
        ))}
      </div>
      <Panel title={`${rows.length} lead${rows.length === 1 ? '' : 's'}`} description="Ordenados pela pontuação: quem tem mais chance de fechar aparece primeiro.">
        {rows.length === 0 ? (
          <EmptyState icon={UserPlus} title="Nenhum lead aqui" description="Cadastre quem pediu informação no WhatsApp, no Instagram ou no balcão." action={<Button onClick={() => setCreating(true)}>Novo lead</Button>} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((l) => (
              <li key={l.id} className="flex items-center gap-3">
                {isOpenLead(l) ? (
                  <Checkbox checked={selected.has(l.id)} onCheckedChange={(on) => toggle(l.id, on)} aria-label={`Selecionar ${l.name}`} />
                ) : (
                  <span className="size-[18px] shrink-0" aria-hidden="true" />
                )}
                <MzLink href={`/crm/leads/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar name={l.name} size="sm" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{l.name}</span>
                      {l.companyName && <Building2 className="size-3.5 shrink-0 text-muted-foreground" aria-label="Empresa" />}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">{`${LEAD_SOURCE_LABEL[l.source]} · ${relative(l.createdAt, now)} · ${l.ownerId ? nameOf(l.ownerId) : 'Sem responsável'}`}</span>
                  </span>
                  <span className="hidden w-28 flex-col gap-1 sm:flex">
                    <span className="text-right text-xs font-semibold tabular-nums" aria-hidden="true">
                      {l.score}
                    </span>
                    <Progress value={l.score} label={`Pontuação ${l.score} de 100`} tone={l.score >= 60 ? 'success' : l.score >= 35 ? 'brand' : 'neutral'} />
                  </span>
                  <span className="flex shrink-0 justify-end sm:w-28">
                    <Badge tone={LEAD_STATUS_META[l.status].tone}>{LEAD_STATUS_META[l.status].label}</Badge>
                  </span>
                </MzLink>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <SelectionActionBar count={selectedOpen.length} onClear={() => setSelected(new Set())} noun="lead selecionado">
        <Button size="sm" variant="outline" icon={<CheckCircle2 aria-hidden="true" />} onClick={() => runOnSelection('Marcados em contato', (id) => actions?.setLeadStatus(id, 'contacted'))}>
          Em contato
        </Button>
        {me && (
          <Button size="sm" variant="outline" icon={<UserRoundCheck aria-hidden="true" />} onClick={() => runOnSelection('Atribuídos a você', (id) => actions?.assignLead(id, me))}>
            Atribuir a mim
          </Button>
        )}
        <Button size="sm" variant="outline" icon={<Trash2 aria-hidden="true" />} onClick={() => runOnSelection('Leads descartados', (id) => actions?.discardLead(id, 'Descartado em lote'))}>
          Descartar
        </Button>
      </SelectionActionBar>
      {creating && <LeadDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

function LeadDialog({ onClose }: { onClose: () => void }) {
  const actions = useCrmActions()
  const { members, me } = useMembers()
  const { toast } = useToast()
  const [form, setForm] = useState({ name: '', phone: '', email: '', companyName: '', source: 'whatsapp' as LeadSource, interest: '', ownerId: me })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = () => {
    if (!actions) return
    const r = actions.createLead({ ...form, ownerId: form.ownerId || null })
    if (!r.ok) {
      setErrors(Object.keys(r.fieldErrors).length ? r.fieldErrors : { name: r.message })
      return
    }
    toast({ title: 'Lead cadastrado', description: form.name.trim(), tone: 'success' })
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Novo lead"
      description="Ainda não é cliente: nada vai para o ERP até você converter."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Cadastrar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Nome" error={errors.name}>
          <Input value={form.name} onChange={set('name')} autoFocus autoComplete="off" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp ou telefone" error={errors.phone} optional>
            <Input value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="(11) 90000-0000" />
          </Field>
          <Field label="E-mail" error={errors.email} optional>
            <Input value={form.email} onChange={set('email')} type="email" inputMode="email" />
          </Field>
        </div>
        <Field label="Empresa" hint="Preencha se for um cliente PJ." optional error={errors.companyName}>
          <Input value={form.companyName} onChange={set('companyName')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Como chegou">
            <Select value={form.source} onChange={set('source')} options={LEAD_SOURCES.map((s) => ({ value: s, label: LEAD_SOURCE_LABEL[s] }))} />
          </Field>
          <Field label="Responsável">
            <Select value={form.ownerId} onChange={set('ownerId')} placeholder="Sem responsável" options={members.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
        </div>
        <Field label="O que procura" optional error={errors.interest}>
          <Textarea value={form.interest} onChange={set('interest')} className="min-h-20" />
        </Field>
      </form>
    </Dialog>
  )
}

export function CrmLeadDetail({ id }: { id: string }) {
  const crm = useCrmMaybe()
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { members } = useMembers()
  const { toast } = useToast()
  const router = useRouter()
  const [discarding, setDiscarding] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  if (!crm || !actions) return null
  const lead = (crm.leads ?? []).find((l) => l.id === id)
  if (!lead)
    return (
      <PageLayout width="narrow">
        <EmptyState icon={UserPlus} title="Lead não encontrado" description="Ele pode ter sido removido." action={<MzLink href="/crm/leads" className="text-sm font-semibold underline">Ver leads</MzLink>} />
      </PageLayout>
    )
  const { reasons } = scoreLead(lead)
  const match = lead.customerId ? null : matchCustomer(lead, customers)
  const converted = lead.status === 'converted'
  const discarded = lead.status === 'discarded'
  const report = (r: { ok: boolean; message?: string }) => {
    if (!r.ok) toast({ title: r.message ?? 'Não foi possível salvar.', tone: 'error' })
  }

  const convert = () => {
    const r = actions.convertLead(lead.id)
    if (!r.ok) return report(r)
    toast({ title: r.matchedExisting ? 'Lead ligado ao cliente que já existia' : 'Lead virou cliente no ERP', description: lead.name, tone: 'success', action: r.customerId ? { label: 'Abrir ficha', onClick: () => router.push(`/crm/customers/${r.customerId}`) } : undefined })
  }

  return (
    <PageLayout>
      <PageHeader
        leading={<Avatar name={lead.name} size="lg" />}
        eyebrow={lead.companyName ? 'Lead · Empresa' : 'Lead'}
        title={lead.name}
        meta={
          <>
            <Badge tone={LEAD_STATUS_META[lead.status].tone}>{LEAD_STATUS_META[lead.status].label}</Badge>
            <Badge>{`Pontuação ${lead.score}`}</Badge>
            <Badge>{LEAD_SOURCE_LABEL[lead.source]}</Badge>
          </>
        }
        actions={
          <>
            <MzLink href="/crm/leads" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-accent">
              <ArrowLeft className="size-4" aria-hidden="true" /> Leads
            </MzLink>
            {!converted && !discarded && (
              <>
                <Button variant="ghost" icon={<Trash2 aria-hidden="true" />} onClick={() => setDiscarding(true)}>
                  Descartar
                </Button>
                <Button variant="primary" icon={<UserRoundCheck aria-hidden="true" />} onClick={convert}>
                  Converter em cliente
                </Button>
              </>
            )}
            {discarded && (
              <Button variant="secondary" onClick={() => report(actions.setLeadStatus(lead.id, 'contacted'))}>
                Reabrir lead
              </Button>
            )}
          </>
        }
      />
      {converted && lead.customerId && (
        <Callout tone="success" title="Este lead virou cliente" icon={<CheckCircle2 aria-hidden="true" />}>
          {`Convertido em ${fmtDateTime(lead.convertedAt ?? lead.updatedAt)}. O cadastro agora é do ERP. `}
          <MzLink href={`/crm/customers/${lead.customerId}`} className="font-semibold underline underline-offset-4">
            Abrir ficha do cliente
          </MzLink>
        </Callout>
      )}
      {match && !converted && (
        <Callout tone="info" title="Já existe um cliente com este contato">
          {`${match.name} está no cadastro do ERP com o mesmo telefone ou e-mail. Ao converter, o lead é ligado a esse cadastro: nada é duplicado.`}
        </Callout>
      )}
      <RecordDetail
        aside={
          <>
            <Panel title="Contato">
              <dl className="flex flex-col gap-2 text-sm">
                <Row label="Telefone" value={lead.phone ?? '—'} />
                <Row label="E-mail" value={lead.email ?? '—'} />
                <Row label="Empresa" value={lead.companyName ?? 'Pessoa física'} />
                <Row label="Chegou em" value={fmtDateTime(lead.createdAt)} />
              </dl>
            </Panel>
            {!converted && (
              <Panel title="Andamento">
                <div className="flex flex-col gap-4">
                  <Field label="Responsável">
                    <Select value={lead.ownerId ?? ''} onChange={(e) => report(actions.assignLead(lead.id, e.target.value || null))} placeholder="Sem responsável" options={members.map((m) => ({ value: m.id, label: m.name }))} />
                  </Field>
                  {!discarded && (
                    <Field label="Situação">
                      <Select
                        value={lead.status}
                        onChange={(e) => report(actions.setLeadStatus(lead.id, e.target.value as 'new' | 'contacted' | 'qualified'))}
                        options={(['new', 'contacted', 'qualified'] as const).map((s) => ({ value: s, label: LEAD_STATUS_META[s].label }))}
                      />
                    </Field>
                  )}
                </div>
              </Panel>
            )}
          </>
        }
      >
        <Panel title="O que procura">
          <p className="text-pretty text-sm leading-relaxed">{lead.interest || 'Ainda não registrado.'}</p>
          {lead.discardReason && <p className="mt-3 text-sm text-muted-foreground">{`Motivo do descarte: ${lead.discardReason}`}</p>}
        </Panel>
        <Panel title="Por que essa pontuação" description="A conta é simples e aberta: cada sinal soma pontos, até 100.">
          <ul className="flex flex-col gap-2">
            {reasons.map((r) => (
              <li key={r.label} className="flex items-center justify-between gap-3 text-sm">
                <span>{r.label}</span>
                <span className="font-semibold tabular-nums">{`+${r.points}`}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </RecordDetail>
      {discarding && (
        <Dialog
          open
          onOpenChange={(o) => !o && setDiscarding(false)}
          title="Descartar lead"
          description="O lead sai da lista em aberto, mas continua guardado."
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setDiscarding(false)}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const r = actions.discardLead(lead.id, reason)
                  if (!r.ok) return setReasonError(r.fieldErrors.reason ?? r.message)
                  setDiscarding(false)
                }}
              >
                Descartar
              </Button>
            </>
          }
        >
          <Field label="Motivo" error={reasonError ?? undefined}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus placeholder="Ex.: Procurava outro serviço" />
          </Field>
        </Dialog>
      )}
    </PageLayout>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right">{value}</dd>
    </div>
  )
}
