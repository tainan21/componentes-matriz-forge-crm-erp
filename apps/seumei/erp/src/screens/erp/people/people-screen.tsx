'use client'

import { HandCoins, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type Compensation, compensationOf, payrollPreview, salesByMember } from '@/domain/people/payroll'
import { money, percent } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import type { Member } from '@/mocks/types'
import { DemoNotice } from '@/screens/erp/common/demo-notice'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Dialog, PageHeader, PageLayout, Panel, Tabs } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, Select } from '@matriz/primitives'
import { useNow } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

type Tab = 'payroll' | 'commissions' | 'advances'

const ROLE_LABEL: Record<Member['role'], string> = { owner: 'Sócia(o)', manager: 'Gerente', cashier: 'Caixa', kitchen: 'Cozinha', stock: 'Estoque', attendant: 'Atendimento' }

export function PeopleScreen() {
  return (
    <ModuleGate moduleId="people">
      <PeopleInner />
    </ModuleGate>
  )
}

function PeopleInner() {
  const state = useErp()
  const now = useNow()
  const [tab, setTab] = useState<Tab>('payroll')
  const [editing, setEditing] = useState<Member | null>(null)
  const month = new Date(now).toISOString().slice(0, 7)
  const inMonth = (iso: string) => iso.startsWith(month)
  const monthLabel = new Date(now).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const sales = salesByMember(state.orders, inMonth)
  const { lines, total } = payrollPreview(state.members, state.people, sales, inMonth)
  const byId = new Map(state.members.map((m) => [m.id, m]))
  const commissions = lines.reduce((a, l) => a + l.commission, 0)
  const openAdvances = (state.people?.advances ?? []).filter((a) => !a.settled)

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Pessoas"
        description={`Prévia da folha de ${monthLabel}: salário ou pró-labore, comissões, benefícios e adiantamentos.`}
        tabs={
          <Tabs
            label="Seções de pessoas"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'payroll', label: 'Folha' },
              { value: 'commissions', label: 'Comissões' },
              { value: 'advances', label: 'Adiantamentos', count: openAdvances.length },
            ]}
          />
        }
      />
      <DemoNotice title="Prévia gerencial">
        Ajuda a planejar o caixa do mês. Não calcula INSS, FGTS, IRRF, férias nem 13º e não substitui o contador ou o sistema de folha.
      </DemoNotice>

      <section aria-label="Resumo do mês" className={statGridClass()}>
        <StatCard label="Custo previsto no mês" value={money(total)} provenance="estimate" footer={<span>sem encargos e impostos</span>} />
        <StatCard label="Comissões" value={money(commissions)} footer={<span>sobre vendas registradas por cada pessoa</span>} />
        <StatCard label="Adiantamentos em aberto" value={money(openAdvances.reduce((a, x) => a + x.cents, 0))} tone={openAdvances.length ? 'attention' : 'default'} footer={<span>{openAdvances.length} lançamento(s)</span>} />
      </section>

      {tab === 'payroll' && (
        <Panel flush title="Folha do mês" description="Valores de exemplo por função até você ajustar cada pessoa.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5 text-left font-medium">Pessoa</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Base</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Comissão</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Benefícios</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Adiantamentos</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">A pagar (estimado)</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.map((l) => {
                  const m = byId.get(l.memberId)!
                  return (
                    <tr key={l.memberId}>
                      <td className="px-4 py-2.5">
                        <span className="flex flex-col">
                          <span className="font-medium">{m.name}</span>
                          <span className="text-xs text-muted-foreground">{ROLE_LABEL[m.role]}</span>
                        </span>
                      </td>
                      <td className="tabular px-3 py-2.5 text-right">{money(l.base)}</td>
                      <td className="tabular px-3 py-2.5 text-right">{l.commission ? money(l.commission) : '—'}</td>
                      <td className="tabular px-3 py-2.5 text-right">{l.benefits ? money(l.benefits) : '—'}</td>
                      <td className="tabular px-3 py-2.5 text-right text-warning">{l.advances ? `− ${money(l.advances)}` : '—'}</td>
                      <td className="tabular px-3 py-2.5 text-right font-semibold">{money(l.net)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button size="icon-sm" variant="ghost" onClick={() => setEditing(m)} aria-label={`Ajustar remuneração de ${m.name}`}>
                          <Pencil aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'commissions' && (
        <Panel title="Comissões do mês" description="Quem abriu o pedido recebe a comissão. Pedidos simulados e cancelados não contam.">
          <ul className="flex flex-col divide-y divide-border">
            {lines
              .slice()
              .sort((a, b) => b.sales - a.sales)
              .map((l) => {
                const m = byId.get(l.memberId)!
                const rate = compensationOf(state.people, m).commissionRate
                return (
                  <li key={l.memberId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 font-medium">{m.name}</span>
                    <span className="tabular text-muted-foreground">{money(l.sales)} vendidos</span>
                    <Badge tone={rate ? 'brand' : 'neutral'}>{rate ? percent(rate) : 'Sem comissão'}</Badge>
                    <span className="tabular w-24 text-right font-semibold">{money(l.commission)}</span>
                  </li>
                )
              })}
          </ul>
        </Panel>
      )}

      {tab === 'advances' && <AdvancesTab members={state.members.filter((m) => m.status === 'active')} />}

      {editing && <CompensationDialog member={editing} initial={compensationOf(state.people, editing)} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function AdvancesTab({ members }: { members: Member[] }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [memberId, setMemberId] = useState(members[0]?.id ?? '')
  const [cents, setCents] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const advances = state.people?.advances ?? []
  const name = new Map(state.members.map((m) => [m.id, m.name]))

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <Panel title="Registrar adiantamento" description="Ele aparece descontado na folha do mês até você marcar como descontado.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!memberId || !cents) return
            actions.addAdvance({ memberId, cents, note })
            undoToast('Adiantamento registrado')
            setCents(null)
            setNote('')
          }}
        >
          <Field label="Pessoa" required>
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} options={members.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
          <Field label="Valor" required>
            <CurrencyInput valueCents={cents} onValueChange={setCents} />
          </Field>
          <Field label="Observação" optional>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Ex.: vale do dia 10" />
          </Field>
          <Button type="submit" variant="primary" icon={<HandCoins aria-hidden="true" />} disabled={!memberId || !cents}>
            Registrar
          </Button>
        </form>
      </Panel>
      <Panel flush title="Histórico">
        {advances.length === 0 ? (
          <div className="p-5">
            <EmptyState variant="first-use" title="Nenhum adiantamento" description="Vales e adiantamentos registrados aparecem aqui." />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {advances.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{name.get(a.memberId) ?? 'Pessoa removida'}</span>
                  <span className="block text-xs text-muted-foreground">
                    {new Date(a.at).toLocaleDateString('pt-BR')}
                    {a.note && ` · ${a.note}`}
                  </span>
                </span>
                <span className="tabular font-semibold">{money(a.cents)}</span>
                <Badge tone={a.settled ? 'neutral' : 'warning'}>{a.settled ? 'Descontado' : 'Em aberto'}</Badge>
                <Button size="sm" variant="ghost" onClick={() => actions.setAdvanceSettled(a.id, !a.settled)}>
                  {a.settled ? 'Reabrir' : 'Marcar descontado'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

let seq = 0
const bid = () => `ben_${Date.now().toString(36)}${(++seq).toString(36)}`

function CompensationDialog({ member, initial, onClose }: { member: Member; initial: Compensation; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [draft, setDraft] = useState<Compensation>(() => ({ ...initial, benefits: initial.benefits.map((b) => ({ ...b })) }))
  const [ratePct, setRatePct] = useState(String(Math.round(initial.commissionRate * 1000) / 10).replace('.', ','))
  const rate = Number(ratePct.replace(',', '.'))
  const rateError = !Number.isFinite(rate) || rate < 0 || rate > 20 ? 'Use um valor entre 0 e 20%.' : undefined

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Remuneração de ${member.name}`}
      description="Valores mensais para a prévia. Não gera holerite."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={Boolean(rateError)}
            onClick={() => {
              actions.setCompensation({ ...draft, commissionRate: rate / 100 })
              undoToast('Remuneração atualizada')
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={member.role === 'owner' ? 'Pró-labore' : 'Salário base'} required>
            <CurrencyInput valueCents={draft.baseCents} onValueChange={(c) => setDraft((d) => ({ ...d, baseCents: c ?? 0 }))} />
          </Field>
          <Field label="Comissão sobre vendas (%)" error={rateError} hint="De 0 a 20%.">
            <Input inputMode="decimal" value={ratePct} onChange={(e) => setRatePct(e.target.value)} />
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Benefícios</legend>
          {draft.benefits.length === 0 && <p className="text-sm text-muted-foreground">Nenhum benefício.</p>}
          {draft.benefits.map((b, i) => (
            <div key={b.id} className="flex items-end gap-2">
              <Field label="Benefício" className="flex-1">
                <Input value={b.label} maxLength={60} onChange={(e) => setDraft((d) => ({ ...d, benefits: d.benefits.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} />
              </Field>
              <Field label="Valor" className="w-36">
                <CurrencyInput valueCents={b.cents} onValueChange={(c) => setDraft((d) => ({ ...d, benefits: d.benefits.map((x, j) => (j === i ? { ...x, cents: c ?? 0 } : x)) }))} />
              </Field>
              <Button variant="danger-ghost" size="icon-sm" aria-label={`Remover ${b.label || 'benefício'}`} onClick={() => setDraft((d) => ({ ...d, benefits: d.benefits.filter((_, j) => j !== i) }))}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="self-start" icon={<Plus aria-hidden="true" />} disabled={draft.benefits.length >= 8} onClick={() => setDraft((d) => ({ ...d, benefits: [...d.benefits, { id: bid(), label: '', cents: 0 }] }))}>
            Adicionar benefício
          </Button>
        </fieldset>
      </div>
    </Dialog>
  )
}
