'use client'

import { ArrowLeft, Check, Combine, Download, EyeOff, FlaskConical, ShieldAlert, UserPlus, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmtDate, fmtDateTime, money } from '@/formatters'
import { type CustomerView, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Customer } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, Field, Input, Progress, SegmentedControl, Select, Textarea } from '@matriz/primitives'
import { CHANNEL, CUSTOMER_STAGE, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, useUnsavedChangesGuard } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'
import { ConsentBadge, MergeDialog, duplicatePairs } from './customers-screens'

const back = (
  <LinkButton href="/erp/customers" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
    Clientes
  </LinkButton>
)

/* ====================== New (proposed evolution) ====================== */

export function CustomerNew() {
  return (
    <ModuleGate module="customers">
      <NewInner />
    </ModuleGate>
  )
}

function NewInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const router = useRouter()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [channel, setChannel] = useState<Customer['preferredChannel']>('whatsapp')
  const [tags, setTags] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState<'unknown' | 'yes' | 'no'>('unknown')
  const [tried, setTried] = useState(false)
  const dirty = Boolean(name || phone || email || tags || note)
  useUnsavedChangesGuard(dirty)
  const digits = phone.replace(/\D/g, '')
  const emailBad = Boolean(email) && !/^\S+@\S+\.\S+$/.test(email)
  const phoneBad = Boolean(phone) && (digits.length < 10 || digits.length > 11)
  const match = state.customers.find((c) => !c.mergedInto && ((digits.length >= 10 && c.phone?.replace(/\D/g, '') === digits) || (email && c.email?.toLowerCase() === email.toLowerCase())))
  const errors = { name: !name.trim() ? 'Obrigatório' : undefined, phone: phoneBad ? 'Telefone com DDD: 10 ou 11 dígitos' : undefined, email: emailBad ? 'E-mail inválido' : undefined }
  const save = () => {
    setTried(true)
    if (errors.name || errors.phone || errors.email) return
    const id = actions.createCustomer({ name: name.trim(), phone: phone || null, email: email || null, preferredChannel: channel, tags: tags.split(',').map((t) => t.trim()).filter(Boolean), consent: consent === 'unknown' ? null : consent === 'yes' })
    if (note.trim()) actions.addCustomerNote(id, note.trim())
    undoToast('Cliente cadastrado', name.trim())
    router.push(`/erp/customers/${id}`)
  }
  return (
    <PageLayout width="narrow">
      <PageHeader
        title="Novo cliente"
        description="Para quem ainda não comprou pela loja ou balcão, como encomendas por telefone."
        meta={
          <Badge tone="simulation" icon={<FlaskConical aria-hidden="true" />}>
            Proposta de evolução
          </Badge>
        }
        actions={back}
      />
      <Callout tone="info">Hoje clientes nascem de pedidos. Este cadastro manual é uma proposta: o registro fica marcado com origem “manual” para não se misturar com quem veio de vendas.</Callout>
      <Panel title="Quem é">
        <div className="flex flex-col gap-4">
          <Field label="Nome" required error={tried ? errors.name : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus autoComplete="off" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Telefone / WhatsApp" error={tried ? errors.phone : undefined}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="(11) 98888-7777" autoComplete="off" />
            </Field>
            <Field label="E-mail" error={tried ? errors.email : undefined}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" spellCheck={false} />
            </Field>
          </div>
          {match && (
            <Callout tone="warning" title="Parece que essa pessoa já existe" action={<LinkButton href={`/erp/customers/${match.id}`} size="sm" variant="secondary">Abrir {match.name.split(' ')[0]}</LinkButton>}>
              {match.name} tem o mesmo {match.phone?.replace(/\D/g, '') === digits ? 'telefone' : 'e-mail'}. Prefira atualizar o cadastro existente.
            </Callout>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Canal preferido">
              <Select value={channel} onChange={(e) => setChannel(e.target.value as Customer['preferredChannel'])} options={['whatsapp', 'email', 'phone', 'none'].map((value) => ({ value, label: CHANNEL[value] }))} />
            </Field>
            <Field label="Tags" hint="Separe por vírgula.">
              <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="encomendas, vegano" />
            </Field>
          </div>
          <Field label="Primeira nota" optional>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Ex.: pediu bolo de aniversário para o dia 20." />
          </Field>
        </div>
      </Panel>
      <Panel title="Consentimento de marketing" description="Registre exatamente o que a pessoa declarou. Na dúvida, não registre.">
        <SegmentedControl
          label="Consentimento"
          value={consent}
          onValueChange={setConsent}
          options={[
            { value: 'unknown', label: 'Não registrado' },
            { value: 'yes', label: 'Aceitou' },
            { value: 'no', label: 'Recusou' },
          ]}
        />
        <p className="mt-3 text-sm text-muted-foreground">{consent === 'yes' ? 'Entra no público de campanhas. A data e a origem “cadastro manual” ficam registradas.' : consent === 'no' ? 'Nunca entra em campanhas, mesmo se mesclado com outro cadastro.' : 'Não entra em campanhas até alguém registrar o aceite.'}</p>
      </Panel>
      <div className="flex justify-end gap-2">
        <LinkButton href="/erp/customers" variant="ghost">
          Cancelar
        </LinkButton>
        <Button variant="primary" icon={<UserPlus aria-hidden="true" />} onClick={save}>
          Cadastrar cliente
        </Button>
      </div>
    </PageLayout>
  )
}

/* ====================== Export ====================== */

const FIELDS = [
  { id: 'name', label: 'Nome', personal: false, get: (c: CustomerView) => c.name },
  { id: 'phone', label: 'Telefone', personal: true, get: (c: CustomerView) => c.phone ?? '' },
  { id: 'email', label: 'E-mail', personal: true, get: (c: CustomerView) => c.email ?? '' },
  { id: 'stage', label: 'Estágio', personal: false, get: (c: CustomerView) => CUSTOMER_STAGE[c.stage].label },
  { id: 'orders', label: 'Pedidos', personal: false, get: (c: CustomerView) => String(c.orderCount) },
  { id: 'total', label: 'Total gasto', personal: false, get: (c: CustomerView) => (c.totalCents / 100).toFixed(2).replace('.', ',') },
  { id: 'last', label: 'Última compra', personal: false, get: (c: CustomerView) => (c.lastOrderAt ? fmtDate(c.lastOrderAt) : '') },
  { id: 'tags', label: 'Tags', personal: false, get: (c: CustomerView) => c.tags.join('; ') },
  { id: 'consent', label: 'Consentimento', personal: false, get: (c: CustomerView) => (c.consent.marketing === null ? 'não registrado' : c.consent.marketing ? 'sim' : 'não') },
  { id: 'source', label: 'Origem', personal: false, get: (c: CustomerView) => ({ order: 'pedido', manual: 'manual', import: 'importação' })[c.source] },
] as const

type FieldId = (typeof FIELDS)[number]['id']

const mask = (v: string) => (v.includes('@') ? v.replace(/^(.).*(@.*)$/, '$1***$2') : v.replace(/\d(?=\d{2})/g, '•'))

export function CustomersExport() {
  return (
    <ModuleGate module="customers">
      <ExportInner />
    </ModuleGate>
  )
}

function ExportInner() {
  const state = useErp()
  const d = derive(state)
  const actions = useErpActions()
  const [scope, setScope] = useState<'all' | 'consent' | 'stage'>('all')
  const [stages, setStages] = useState<Set<string>>(new Set(['loyal', 'regular']))
  const [fields, setFields] = useState<Set<FieldId>>(new Set(['name', 'stage', 'orders', 'total', 'last', 'consent']))
  const [masked, setMasked] = useState(true)
  const [progress, setProgress] = useState<number | null>(null)
  const rows = d.customers.filter((c) => (scope === 'consent' ? c.consent.marketing === true : scope === 'stage' ? stages.has(c.stage) : true))
  const chosen = FIELDS.filter((f) => fields.has(f.id))
  const personal = chosen.some((f) => f.personal)
  const withoutConsent = personal ? rows.filter((c) => c.consent.marketing !== true).length : 0
  const value = (f: (typeof FIELDS)[number], c: CustomerView) => (f.personal && (masked || c.consent.marketing !== true) ? mask(f.get(c)) : f.get(c))
  const history = state.audit.filter((a) => a.entity.type === 'Exportação' && a.entity.label.startsWith('clientes')).slice(0, 5)
  const toggle = <T,>(set: Set<T>, v: T) => {
    const n = new Set(set)
    if (n.has(v)) n.delete(v)
    else n.add(v)
    return n
  }
  const run = () => {
    setProgress(0)
    let started: number | null = null
    const tick = (t: number) => {
      started ??= t
      const p = Math.min(100, ((t - started) / 900) * 100)
      setProgress(p)
      if (p < 100) requestAnimationFrame(tick)
      else {
        downloadCsv('clientes.csv', chosen.map((f) => f.label), rows.map((c) => chosen.map((f) => value(f, c))))
        actions.logExport(`clientes.csv · ${rows.length} linhas`, `Campos: ${chosen.map((f) => f.label).join(', ')}${personal ? (masked ? ' · contatos mascarados' : ' · contatos sem consentimento mascarados') : ''}`)
        setTimeout(() => setProgress(null), 600)
      }
    }
    requestAnimationFrame(tick)
  }
  return (
    <PageLayout>
      <PageHeader title="Exportar clientes" description="Escolha o recorte e os campos. Dados de contato só saem completos para quem aceitou." actions={back} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="1. Quem entra">
            <SegmentedControl
              label="Recorte"
              value={scope}
              onValueChange={setScope}
              options={[
                { value: 'all', label: `Todos (${d.customers.length})` },
                { value: 'consent', label: `Aceitam contato (${d.customers.filter((c) => c.consent.marketing === true).length})` },
                { value: 'stage', label: 'Por estágio' },
              ]}
            />
            {scope === 'stage' && (
              <div className="mt-4 flex flex-wrap gap-4">
                {Object.entries(CUSTOMER_STAGE).map(([k, m]) => (
                  <Checkbox key={k} checked={stages.has(k)} onCheckedChange={() => setStages((s) => toggle(s, k))} label={`${m.label} (${d.customers.filter((c) => c.stage === k).length})`} />
                ))}
              </div>
            )}
          </Panel>
          <Panel title="2. Quais campos">
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <Checkbox key={f.id} checked={fields.has(f.id)} onCheckedChange={() => setFields((s) => toggle(s, f.id))} label={f.personal ? `${f.label} · dado pessoal` : f.label} disabled={f.id === 'name'} />
              ))}
            </div>
            {personal && (
              <div className="mt-5 flex flex-col gap-3">
                <Checkbox checked={masked} onCheckedChange={setMasked} label="Mascarar contatos de todos" description="Recomendado para planilhas que circulam pela equipe." />
                {!masked && withoutConsent > 0 && (
                  <Callout tone="warning" icon={<ShieldAlert aria-hidden="true" />}>
                    {withoutConsent} cliente(s) sem aceite registrado terão telefone e e-mail mascarados mesmo assim.
                  </Callout>
                )}
              </div>
            )}
          </Panel>
          <Panel title="Prévia" description={`${rows.length} linha(s) · primeiras 5`} flush>
            {rows.length === 0 || chosen.length === 0 ? (
              <div className="p-5">
                <EmptyState variant="no-results" title="Nada para exportar" description="Ajuste o recorte ou os campos." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">Prévia da exportação</caption>
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      {chosen.map((f) => (
                        <th key={f.id} scope="col" className="whitespace-nowrap px-4 py-2 font-medium">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((c) => (
                      <tr key={c.id} className="border-b border-border last:border-0">
                        {chosen.map((f) => (
                          <td key={f.id} className={cn('whitespace-nowrap px-4 py-2', f.personal && 'font-mono text-xs')}>
                            {value(f, c) || <span className="text-muted-foreground">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
        <aside className="flex flex-col gap-6" aria-label="Gerar arquivo">
          <Panel title="Arquivo">
            <dl className="mb-4 flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Formato</dt>
                <dd>CSV (Excel)</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Linhas</dt>
                <dd className="tabular">{rows.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Campos</dt>
                <dd className="tabular">{chosen.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Contatos</dt>
                <dd>{!personal ? 'não inclusos' : masked ? 'mascarados' : 'só com aceite'}</dd>
              </div>
            </dl>
            {progress !== null ? (
              <div aria-live="polite">
                <Progress value={progress} label="Gerando arquivo" />
                <p className="mt-2 text-sm text-muted-foreground">{progress >= 100 ? 'Pronto, download iniciado.' : 'Gerando…'}</p>
              </div>
            ) : (
              <Button variant="primary" className="w-full" icon={<Download aria-hidden="true" />} disabled={rows.length === 0} onClick={run}>
                Exportar {rows.length} cliente(s)
              </Button>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Cada exportação fica registrada na auditoria com quem fez e quais campos saíram.</p>
          </Panel>
          <Panel title="Exportações recentes">
            {history.length ? (
              <ul className="flex flex-col gap-3 text-sm">
                {history.map((h) => (
                  <li key={h.id}>
                    <p className="font-medium">{h.entity.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDateTime(h.at)} · {d.memberName.get(h.actorId)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma ainda.</p>
            )}
          </Panel>
        </aside>
      </div>
    </PageLayout>
  )
}

/* ====================== Duplicates ====================== */

export function CustomersDuplicates() {
  return (
    <ModuleGate module="customers">
      <DupInner />
    </ModuleGate>
  )
}

function DupInner() {
  const state = useErp()
  const d = derive(state)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [merging, setMerging] = useState<[CustomerView, CustomerView] | null>(null)
  const key = (a: CustomerView, b: CustomerView) => [a.id, b.id].sort().join(':')
  const pairs = duplicatePairs(d.customers).filter(([a, b]) => !dismissed.has(key(a, b)))
  const merged = state.customers.filter((c) => c.mergedInto)
  const reason = (a: CustomerView, b: CustomerView) => (a.phone && b.phone && a.phone.replace(/\D/g, '') === b.phone.replace(/\D/g, '') ? 'Mesmo telefone' : 'Mesmo nome')
  const conflict = (a: CustomerView, b: CustomerView) => a.consent.marketing !== null && b.consent.marketing !== null && a.consent.marketing !== b.consent.marketing
  return (
    <PageLayout>
      <PageHeader title="Cadastros duplicados" description="Possíveis pessoas repetidas. Mesclar junta pedidos, notas e tags; uma recusa de contato sempre prevalece." actions={back} meta={<Badge tone={pairs.length ? 'warning' : 'success'}>{pairs.length} para revisar</Badge>} />
      {pairs.length === 0 ? (
        <EmptyState icon={<Check aria-hidden="true" />} title="Nenhum duplicado à vista" description="Comparamos telefone e nome. Quando surgir algo, aparece aqui e na lista de clientes." />
      ) : (
        <ul className="flex flex-col gap-4">
          {pairs.map(([a, b]) => (
            <li key={key(a, b)} className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge tone="warning">{reason(a, b)}</Badge>
                {conflict(a, b) && (
                  <Badge tone="danger" icon={<ShieldAlert aria-hidden="true" />}>
                    Consentimentos diferentes
                  </Badge>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[a, b].map((c) => (
                  <div key={c.id} className="flex items-start gap-3 rounded-xl bg-sunken/60 p-3">
                    <Avatar name={c.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{[c.phone, c.email].filter(Boolean).join(' · ') || 'sem contato'}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <VocabBadge meta={CUSTOMER_STAGE[c.stage]} />
                        <ConsentBadge consent={c.consent} />
                      </div>
                      <p className="tabular mt-2 text-xs text-muted-foreground">
                        {c.orderCount} pedidos · {money(c.totalCents)} · desde {fmtDate(c.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button variant="ghost" size="sm" icon={<X aria-hidden="true" />} onClick={() => setDismissed((s) => new Set(s).add(key(a, b)))}>
                  Não são a mesma pessoa
                </Button>
                <Button variant="primary" size="sm" icon={<Combine aria-hidden="true" />} onClick={() => setMerging([a, b])}>
                  Revisar e mesclar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {dismissed.size > 0 && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeOff className="size-4" aria-hidden="true" /> {dismissed.size} par(es) ignorado(s) nesta sessão.
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setDismissed(new Set())}>
            Mostrar de novo
          </Button>
        </p>
      )}
      {merged.length > 0 && (
        <Panel title="Já mesclados" description="Os registros originais ficam preservados para auditoria.">
          <ul className="flex flex-col gap-2 text-sm">
            {merged.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground line-through">{c.name}</span>
                <span aria-hidden="true">→</span>
                <LinkButton href={`/erp/customers/${c.mergedInto}`} variant="link" size="sm" className="h-auto p-0">
                  {state.customers.find((x) => x.id === c.mergedInto)?.name ?? 'cadastro principal'}
                </LinkButton>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {merging && <MergeDialog pair={merging} onClose={() => setMerging(null)} />}
    </PageLayout>
  )
}
