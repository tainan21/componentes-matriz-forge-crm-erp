'use client'

import { Cake, MessageCircle, PencilLine, UserRoundSearch } from 'lucide-react'
import { useState } from 'react'
import { DEFAULT_TEMPLATES, contactBlock, fillTemplate, inactiveCustomers, upcomingBirthdays, whatsappLink } from '@/domain/relationship/reactivation'
import { dayShort } from '@/domain/operations/time'
import { money, relative } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Customer } from '@/mocks/types'
import { ModuleGate } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, Dialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, SegmentedControl, Select, Textarea } from '@matriz/primitives'
import { EmptyState } from '@matriz/ui'
import { MzLink } from '@matriz/react-utils'

export function ReactivationScreen() {
  return (
    <ModuleGate requires="crm.relationships">
      <Reactivation />
    </ModuleGate>
  )
}

function Reactivation() {
  const state = useErp()
  const now = useNow(300_000)
  const [tab, setTab] = useState<'birthdays' | 'inactive'>('birthdays')
  const [windowDays, setWindowDays] = useState('7')
  const [minDays, setMinDays] = useState('45')
  const [editingTemplates, setEditingTemplates] = useState(false)
  const [birthdayFor, setBirthdayFor] = useState<Customer | null>(null)
  const customers = state.customers.filter((c) => !c.mergedInto)
  const birthdays = upcomingBirthdays(customers, now, Number(windowDays))
  const inactive = inactiveCustomers(customers, state.orders, state.appointments, now, Number(minDays))
  const missing = customers.filter((c) => !c.birthday)
  const templates = state.messageTemplates ?? DEFAULT_TEMPLATES

  return (
    <PageLayout>
      <PageHeader
        title="Aniversariantes e reativação"
        description="Quem faz aniversário e quem sumiu. A mensagem abre no seu WhatsApp, pronta para revisar e enviar: nada sai sozinho."
        actions={
          <Button variant="ghost" icon={<PencilLine aria-hidden="true" />} onClick={() => setEditingTemplates(true)}>
            Editar mensagens
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label="Lista" value={tab} onValueChange={setTab} options={[{ value: 'birthdays', label: `Aniversariantes (${birthdays.length})` }, { value: 'inactive', label: `Sumidos (${inactive.length})` }]} />
        {tab === 'birthdays' ? (
          <Select aria-label="Janela" value={windowDays} onChange={(e) => setWindowDays(e.target.value)} options={[{ value: '0', label: 'Hoje' }, { value: '7', label: 'Próximos 7 dias' }, { value: '30', label: 'Próximos 30 dias' }]} className="w-48" />
        ) : (
          <Select aria-label="Sem comprar há" value={minDays} onChange={(e) => setMinDays(e.target.value)} options={[{ value: '30', label: 'Sem comprar há 30+ dias' }, { value: '45', label: 'Há 45+ dias' }, { value: '90', label: 'Há 90+ dias' }]} className="w-56" />
        )}
      </div>

      {tab === 'birthdays' ? (
        <>
          {birthdays.length === 0 ? (
            <EmptyState title="Ninguém nesta janela" description={missing.length ? `${missing.length} cliente(s) ainda sem aniversário cadastrado.` : 'Aumente a janela para ver os próximos.'} />
          ) : (
            <Panel flush>
              <ul className="divide-y divide-border">
                {birthdays.map((b) => (
                  <Row
                    key={b.customer.id}
                    customer={b.customer}
                    kind="birthday"
                    template={templates.birthday}
                    lead={
                      <span className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-sunken py-1.5">
                        <span className="text-[11px] capitalize text-muted-foreground">{b.inDays === 0 ? 'hoje' : dayShort(b.day).weekday}</span>
                        <span className="tabular text-sm font-semibold">{dayShort(b.day).date}</span>
                      </span>
                    }
                    detail={b.inDays === 0 ? 'Faz aniversário hoje' : b.inDays === 1 ? 'Amanhã' : `Em ${b.inDays} dias`}
                  />
                ))}
              </ul>
            </Panel>
          )}
          {missing.length > 0 && (
            <Panel title="Sem aniversário cadastrado" description="Pergunte no próximo atendimento: só dia e mês, sem ano.">
              <ul className="flex flex-wrap gap-2">
                {missing.slice(0, 18).map((c) => (
                  <li key={c.id}>
                    <Button variant="secondary" size="sm" icon={<Cake aria-hidden="true" />} onClick={() => setBirthdayFor(c)}>
                      {c.name}
                    </Button>
                  </li>
                ))}
                {missing.length > 18 && <li className="self-center text-xs text-muted-foreground">+{missing.length - 18}</li>}
              </ul>
            </Panel>
          )}
        </>
      ) : inactive.length === 0 ? (
        <EmptyState title="Ninguém sumido" description="Todos os clientes com histórico voltaram dentro desse prazo." />
      ) : (
        <Panel flush>
          <ul className="divide-y divide-border">
            {inactive.map((r) => (
              <Row
                key={r.customer.id}
                customer={r.customer}
                kind="reactivation"
                template={templates.reactivation}
                lead={
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sunken text-muted-foreground">
                    <UserRoundSearch className="size-5" aria-hidden="true" />
                  </span>
                }
                detail={`Última visita ${r.lastAt ? relative(r.lastAt) : '—'} · ${r.visits} visita(s) · ${money(r.spentCents)} no total`}
              />
            ))}
          </ul>
        </Panel>
      )}
      {editingTemplates && <TemplatesDialog onClose={() => setEditingTemplates(false)} />}
      {birthdayFor && <BirthdayDialog customer={birthdayFor} onClose={() => setBirthdayFor(null)} />}
    </PageLayout>
  )
}

function Row({ customer, kind, template, lead, detail }: { customer: Customer; kind: 'birthday' | 'reactivation'; template: string; lead: React.ReactNode; detail: string }) {
  const actions = useErpActions()
  const { snapshot } = useExperience()
  const block = contactBlock(customer)
  const text = fillTemplate(template, { nome: customer.name, empresa: snapshot.company.name })
  const lastNote = customer.notes.find((n) => n.text.includes(kind === 'birthday' ? 'aniversário' : 'reativação'))
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
      {lead}
      <span className="min-w-0 flex-1">
        <MzLink href={`/erp/customers/${customer.id}`} className="block truncate font-medium underline-offset-4 hover:underline">
          {customer.name}
        </MzLink>
        <span className="block truncate text-sm text-muted-foreground">
          {detail}
          {lastNote && ` · contatado ${relative(lastNote.at)}`}
        </span>
      </span>
      {block === 'no-consent' ? (
        <Badge tone="neutral">Não aceita mensagens</Badge>
      ) : block === 'no-phone' ? (
        <Badge tone="warning">Sem telefone</Badge>
      ) : (
        <a
          href={whatsappLink(customer.phone!, text)}
          target="_blank"
          rel="noreferrer"
          onClick={() => actions.logOutreach(customer.id, kind)}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
          aria-label={`Abrir WhatsApp para ${customer.name}`}
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          WhatsApp
        </a>
      )}
    </li>
  )
}

function TemplatesDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const { snapshot } = useExperience()
  const [t, setT] = useState(state.messageTemplates ?? DEFAULT_TEMPLATES)
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Mensagens"
      description="Use {nome} e {empresa}. A mensagem abre no WhatsApp para você revisar antes de enviar."
      footer={
        <>
          <Button variant="ghost" onClick={() => setT(DEFAULT_TEMPLATES)}>
            Restaurar padrão
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.saveMessageTemplates(t)
              if (!r.ok) return setError(r.error)
              toast({ title: 'Mensagens salvas', tone: 'success' })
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
        {(['birthday', 'reactivation'] as const).map((k) => (
          <Field key={k} label={k === 'birthday' ? 'Aniversário' : 'Reativação'} hint={`Prévia: ${fillTemplate(t[k], { nome: 'Ana Souza', empresa: snapshot.company.name })}`}>
            <Textarea rows={3} maxLength={400} value={t[k]} onChange={(e) => { setT({ ...t, [k]: e.target.value }); setError(null) }} />
          </Field>
        ))}
      </div>
    </Dialog>
  )
}

function BirthdayDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const actions = useErpActions()
  const { toast } = useToast()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Aniversário de ${customer.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const m = value.match(/^(\d{2})\/(\d{2})$/)
              const r = actions.setCustomerBirthday(customer.id, m ? `${m[2]}-${m[1]}` : 'x')
              if (!r.ok) return setError('Use o formato DD/MM, por exemplo 23/04.')
              toast({ title: 'Aniversário registrado', description: `${customer.name} · ${value}`, tone: 'success' })
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && <Callout tone="danger">{error}</Callout>}
        <Field label="Dia e mês" hint="Formato DD/MM. O ano não é necessário.">
          <Input
            value={value}
            inputMode="numeric"
            placeholder="23/04"
            maxLength={5}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, '').slice(0, 4)
              setValue(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d)
              setError(null)
            }}
          />
        </Field>
      </div>
    </Dialog>
  )
}
