'use client'

import { ArrowLeft, BookOpen, CheckCircle2, LifeBuoy, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { type Ticket, type TicketPriority, TICKET_PRIORITIES } from '@/domain/crm/contracts'
import { PRIORITY_META, type Sla, slaOf, sortTicketQueue, suggestArticles, TICKET_STATUS_META, type TicketInput } from '@/domain/crm/support'
import { fmtDateTime, relative } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { Dialog, PageHeader, PageLayout, Panel, RecordDetail, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, EmptyState, Field, Input, SegmentedControl, Select, Textarea } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { useCustomerRefs, useMembers } from './crm-dialogs'
import { useCreateParam } from './use-create-param'

/** "faltam 2h 10min" / "atrasado há 35min". */
export function fmtRemaining(ms: number): string {
  const abs = Math.abs(ms)
  const h = Math.floor(abs / 3_600_000)
  const m = Math.floor((abs % 3_600_000) / 60_000)
  const txt = h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`
  return ms < 0 ? `atrasado há ${txt}` : `faltam ${txt}`
}

function SlaBadge({ sla }: { sla: Sla }) {
  if (sla.status === 'met') return <Badge tone="success">No prazo</Badge>
  if (sla.status === 'paused') return <Badge>Prazo pausado</Badge>
  if (sla.phase === 'done') return <Badge tone="danger">Fora do prazo</Badge>
  const label = `${sla.phase === 'first-response' ? '1ª resposta' : 'Solução'}: ${fmtRemaining(sla.remainingMs ?? 0)}`
  return <Badge tone={sla.status === 'breached' ? 'danger' : sla.status === 'near' ? 'warning' : 'neutral'}>{label}</Badge>
}

type QueueFilter = 'mine' | 'open' | 'pending' | 'solved'

export function CrmSupport() {
  const crm = useCrmMaybe()
  const customers = useCustomerRefs()
  const { nameOf, me } = useMembers()
  const now = useNow(30_000)
  const [creating, setCreating] = useCreateParam('novo')
  const [filter, setFilter] = useState<QueueFilter>('open')
  if (!crm) return null
  const all = crm.tickets ?? []
  const match = (t: Ticket, f: QueueFilter) => (f === 'mine' ? t.assigneeId === me && t.status !== 'solved' : t.status === f)
  const rows = sortTicketQueue(
    all.filter((t) => match(t, filter)),
    now,
  )
  const customerName = (id: string) => customers.find((c) => c.id === id)?.name ?? 'Cliente'
  const filters: { value: QueueFilter; label: string; count: number }[] = [
    { value: 'open', label: 'Abertos', count: all.filter((t) => match(t, 'open')).length },
    { value: 'mine', label: 'Comigo', count: all.filter((t) => match(t, 'mine')).length },
    { value: 'pending', label: 'Aguardando cliente', count: all.filter((t) => match(t, 'pending')).length },
    { value: 'solved', label: 'Resolvidos', count: all.filter((t) => match(t, 'solved')).length },
  ]

  return (
    <PageLayout>
      <PageHeader
        title="Atendimentos"
        description="Problemas e dúvidas de clientes, com prazo de resposta. O mais urgente aparece primeiro."
        actions={
          <>
            <MzLink href="/crm/knowledge" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-accent">
              <BookOpen className="size-4" aria-hidden="true" /> Base de conhecimento
            </MzLink>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
              Novo atendimento
            </Button>
          </>
        }
      />
      <div className="overflow-x-auto">
        <SegmentedControl label="Fila" value={filter} onValueChange={setFilter} options={filters} />
      </div>
      <Panel title={`${rows.length} atendimento${rows.length === 1 ? '' : 's'}`}>
        {rows.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="Fila vazia" description="Nenhum atendimento nesta lista." />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((t) => {
              const sla = slaOf(t, now)
              return (
                <li key={t.id}>
                  <MzLink href={`/crm/support/${t.id}`} className="flex flex-col gap-2 py-3 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-3">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 items-baseline gap-2 text-sm font-medium">
                        <span className="shrink-0 tabular-nums text-muted-foreground">{`#${t.number}`}</span>
                        <span className="truncate">{t.subject}</span>
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{`${customerName(t.customerId)} · ${relative(t.createdAt, now)} · ${t.assigneeId ? nameOf(t.assigneeId) : 'Sem responsável'}`}</span>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Badge tone={PRIORITY_META[t.priority].tone}>{PRIORITY_META[t.priority].label}</Badge>
                      <SlaBadge sla={sla} />
                    </span>
                  </MzLink>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
      {creating && <TicketDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

export function TicketDialog({ customerId = '', onClose }: { customerId?: string; onClose: () => void }) {
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { members, me } = useMembers()
  const { toast } = useToast()
  const [form, setForm] = useState<Required<Pick<TicketInput, 'customerId' | 'subject' | 'text'>> & { priority: TicketPriority; assigneeId: string }>({ customerId, subject: '', text: '', priority: 'normal', assigneeId: me })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = () => {
    if (!actions) return
    const r = actions.openTicket({ ...form, assigneeId: form.assigneeId || null })
    if (!r.ok) return setErrors(Object.keys(r.fieldErrors).length ? r.fieldErrors : { subject: r.message })
    toast({ title: 'Atendimento aberto', description: `${form.subject.trim()}. O ERP marca o cliente com "atendimento aberto".`, tone: 'success' })
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Novo atendimento"
      description={`O prazo de resposta começa a contar agora (${PRIORITY_META[form.priority].firstResponseH}h para a 1ª resposta).`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Abrir atendimento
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
        <Field label="Cliente" error={errors.customerId}>
          <Select value={form.customerId} onChange={set('customerId')} placeholder="Escolha o cliente" options={customers.map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
        <Field label="Assunto" error={errors.subject}>
          <Input value={form.subject} onChange={set('subject')} placeholder="Ex.: Pedido chegou atrasado" />
        </Field>
        <Field label="O que o cliente relatou" error={errors.text}>
          <Textarea value={form.text} onChange={set('text')} className="min-h-20" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prioridade">
            <Select value={form.priority} onChange={set('priority')} options={TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_META[p].label }))} />
          </Field>
          <Field label="Responsável">
            <Select value={form.assigneeId} onChange={set('assigneeId')} placeholder="Sem responsável" options={members.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
        </div>
      </form>
    </Dialog>
  )
}

export function CrmTicketDetail({ id }: { id: string }) {
  const crm = useCrmMaybe()
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { members, nameOf } = useMembers()
  const { toast } = useToast()
  const now = useNow(30_000)
  const [mode, setMode] = useState<'agent' | 'note'>('agent')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!crm || !actions) return null
  const t = (crm.tickets ?? []).find((x) => x.id === id)
  if (!t)
    return (
      <PageLayout width="narrow">
        <EmptyState icon={LifeBuoy} title="Atendimento não encontrado" action={<MzLink href="/crm/support" className="text-sm font-semibold underline">Ver atendimentos</MzLink>} />
      </PageLayout>
    )
  const customer = customers.find((c) => c.id === t.customerId)
  const sla = slaOf(t, now)
  const solved = t.status === 'solved'
  const lastCustomer = [...t.replies].reverse().find((r) => r.kind === 'customer')
  const suggestions = suggestArticles(crm.articles ?? [], `${t.subject} ${lastCustomer?.text ?? ''}`)
  const report = (r: { ok: boolean; message?: string }) => {
    if (!r.ok) toast({ title: r.message ?? 'Não foi possível salvar.', tone: 'error' })
  }
  const send = () => {
    const r = actions.replyTicket(t.id, mode, text)
    if (!r.ok) return setError(r.message)
    setText('')
    setError(null)
    if (mode === 'agent') toast({ title: 'Resposta registrada', description: 'O prazo fica pausado até o cliente responder.', tone: 'success' })
  }

  return (
    <PageLayout>
      <PageHeader
        eyebrow={`Atendimento #${t.number}`}
        title={t.subject}
        meta={
          <>
            <Badge tone={TICKET_STATUS_META[t.status].tone}>{TICKET_STATUS_META[t.status].label}</Badge>
            <Badge tone={PRIORITY_META[t.priority].tone}>{`Prioridade ${PRIORITY_META[t.priority].label.toLowerCase()}`}</Badge>
            <SlaBadge sla={sla} />
          </>
        }
        actions={
          <>
            <MzLink href="/crm/support" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-accent">
              <ArrowLeft className="size-4" aria-hidden="true" /> Fila
            </MzLink>
            {solved ? (
              <Button variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={() => report(actions.reopenTicket(t.id))}>
                Reabrir
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={<CheckCircle2 aria-hidden="true" />}
                onClick={() => {
                  const r = actions.solveTicket(t.id)
                  report(r)
                  if (r.ok) toast({ title: 'Atendimento resolvido', description: 'O ERP tira o selo de atendimento aberto do cliente.', tone: 'success' })
                }}
              >
                Resolver
              </Button>
            )}
          </>
        }
      />
      <RecordDetail
        aside={
          <>
            <Panel title="Cliente">
              <div className="flex items-center gap-3">
                <Avatar name={customer?.name ?? '?'} size="sm" />
                <div className="flex min-w-0 flex-col">
                  <MzLink href={`/crm/customers/${t.customerId}`} className="truncate text-sm font-semibold underline-offset-4 hover:underline">
                    {customer?.name ?? 'Cliente'}
                  </MzLink>
                  <span className="truncate text-xs text-muted-foreground">{customer ? `${customer.orderCount} pedidos no ERP` : 'Cadastro do ERP'}</span>
                </div>
              </div>
            </Panel>
            <Panel title="Andamento">
              <div className="flex flex-col gap-4">
                <Field label="Prioridade" hint="Muda o prazo de resposta.">
                  <Select value={t.priority} disabled={solved} onChange={(e) => report(actions.setTicketPriority(t.id, e.target.value as TicketPriority))} options={TICKET_PRIORITIES.map((p) => ({ value: p, label: `${PRIORITY_META[p].label} · ${PRIORITY_META[p].firstResponseH}h` }))} />
                </Field>
                <Field label="Responsável">
                  <Select value={t.assigneeId ?? ''} onChange={(e) => report(actions.assignTicket(t.id, e.target.value || null))} placeholder="Sem responsável" options={members.map((m) => ({ value: m.id, label: m.name }))} />
                </Field>
                <dl className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Aberto</dt>
                    <dd>{fmtDateTime(t.createdAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">1ª resposta</dt>
                    <dd>{t.firstResponseAt ? fmtDateTime(t.firstResponseAt) : 'ainda não'}</dd>
                  </div>
                  {sla.dueAt && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Prazo</dt>
                      <dd>{fmtDateTime(sla.dueAt)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </Panel>
            {suggestions.length > 0 && !solved && (
              <Panel title="Respostas sugeridas" description="Da base de conhecimento, pelo assunto do atendimento.">
                <ul className="flex flex-col gap-3">
                  {suggestions.map((a) => (
                    <li key={a.id} className="flex flex-col gap-1">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {a.title}
                        {a.visibility === 'internal' && <Badge>Interno</Badge>}
                      </span>
                      <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{a.body}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="self-start"
                        onClick={() => {
                          setMode(a.visibility === 'internal' ? 'note' : 'agent')
                          setText(a.body)
                          actions.markHelpful(a.id)
                        }}
                      >
                        Usar resposta
                      </Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        }
      >
        <Panel title="Conversa">
          <ol className="flex flex-col gap-3" aria-label="Mensagens do atendimento">
            {t.replies.map((r) => (
              <li
                key={r.id}
                className={cn(
                  'flex max-w-[85%] flex-col gap-1 rounded-2xl px-4 py-3 text-sm',
                  r.kind === 'customer' && 'self-start bg-muted',
                  r.kind === 'agent' && 'self-end bg-primary text-primary-foreground',
                  r.kind === 'note' && 'self-end border border-dashed border-border bg-card',
                )}
              >
                <span className={cn('text-xs', r.kind === 'agent' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                  {`${r.kind === 'customer' ? (customer?.name ?? 'Cliente') : r.kind === 'note' ? `Nota interna · ${nameOf(r.authorId ?? '')}` : nameOf(r.authorId ?? '')} · ${fmtDateTime(r.at)}`}
                </span>
                <p className="whitespace-pre-wrap text-pretty leading-relaxed">{r.text}</p>
              </li>
            ))}
          </ol>
          <form
            className="mt-5 flex flex-col gap-3 border-t border-border pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
          >
            <SegmentedControl
              label="Tipo de resposta"
              size="sm"
              value={mode}
              onValueChange={setMode}
              options={[
                { value: 'agent', label: 'Responder cliente' },
                { value: 'note', label: 'Nota interna' },
              ]}
            />
            <Field label={mode === 'agent' ? 'Resposta' : 'Nota (só a equipe vê)'} error={error ?? undefined}>
              <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" disabled={solved && mode === 'agent'} placeholder={solved && mode === 'agent' ? 'Reabra para responder o cliente.' : undefined} />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!solved ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => report(actions.replyTicket(t.id, 'customer', 'Cliente respondeu: obrigado, aguardo o retorno.'))}>
                  Simular resposta do cliente
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" variant="primary" disabled={solved && mode === 'agent'}>
                {mode === 'agent' ? 'Enviar resposta' : 'Salvar nota'}
              </Button>
            </div>
          </form>
        </Panel>
      </RecordDetail>
    </PageLayout>
  )
}
