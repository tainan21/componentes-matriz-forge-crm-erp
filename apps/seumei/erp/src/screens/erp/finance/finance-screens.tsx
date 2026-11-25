'use client'

import { ArrowLeft, Ban, Check, Download, Plus } from 'lucide-react'
import { useState } from 'react'
import { dayKey, fmtDate, fmtDateTime, money } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { FinanceEntry, FinanceKind, FinanceStatus } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { COST_CENTERS, costCenterOf } from '@/domain/finance/ledger'
import { AgingTab, CashFlowTab, DreTab } from './finance-analytics'
import { Callout, CollectionToolbar, DataTable, type DataColumn, DescriptionList, Dialog, type FilterValues, PageHeader, PageLayout, Panel, Tabs, applyFilters, matchesSearch } from '@matriz/blocks'
import { AreaChart, DonutChart } from '@matriz/blocks/charts'
import { Button, CurrencyInput, Field, Input, Select } from '@matriz/primitives'
import { FINANCE_KIND, FINANCE_STATUS, PAYMENT_METHOD, SimulationTag, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge, StatCard, statGridClass, Timeline } from '@matriz/ui'

const isIn = (k: FinanceKind) => k === 'receipt' || k === 'other_income'
const signed = (f: FinanceEntry) => (isIn(f.kind) ? f.amountCents : -f.amountCents)

export function FinanceScreen() {
  return (
    <ModuleGate module="finance">
      <FinanceInner />
    </ModuleGate>
  )
}

function FinanceInner() {
  const now = useNow()
  const state = useErp()
  const [tab, setTab] = useState<'overview' | 'dre' | 'cash' | 'aging' | 'entries'>('overview')
  const [search, setSearch] = useState('')
  const [view, setView] = useState('all')
  const [filters, setFilters] = useState<FilterValues>({})
  const [creating, setCreating] = useState<FinanceKind | null>(null)
  const real = state.finance.filter((f) => !f.simulated && f.status !== 'canceled')
  const monthKey = dayKey(now).slice(0, 7)
  const inMonth = real.filter((f) => dayKey(f.competenceDate).startsWith(monthKey))
  const confirmedIn = inMonth.filter((f) => f.status === 'confirmed' && isIn(f.kind)).reduce((a, f) => a + f.amountCents, 0)
  const confirmedOut = inMonth.filter((f) => f.status === 'confirmed' && !isIn(f.kind)).reduce((a, f) => a + f.amountCents, 0)
  const upcoming = real.filter((f) => (f.status === 'scheduled' || f.status === 'pending') && f.dueDate).sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
  const overdue = upcoming.filter((f) => Date.parse(f.dueDate!) < now && !isIn(f.kind))
  const next7out = upcoming.filter((f) => !isIn(f.kind) && Date.parse(f.dueDate!) <= now + 7 * 86400_000).reduce((a, f) => a + f.amountCents, 0)

  // 30 days back (confirmed) + 15 days ahead (scheduled/forecast), cumulative balance.
  const days = Array.from({ length: 45 }, (_, i) => dayKey(now + (i - 29) * 86400_000))
  const todayIdx = 29
  const delta = new Map<string, number>()
  for (const f of real) {
    const key = dayKey(f.status === 'confirmed' ? (f.paymentDate ?? f.competenceDate) : (f.dueDate ?? f.competenceDate))
    delta.set(key, (delta.get(key) ?? 0) + signed(f) * (f.status === 'confirmed' || Date.parse(key + 'T12:00:00-03:00') > now ? 1 : 0))
  }
  let acc = 0
  const balance = days.map((k) => (acc += delta.get(k) ?? 0))
  const past = balance.map((v, i) => (i <= todayIdx ? v : NaN))
  const future = balance.map((v, i) => (i >= todayIdx ? v : NaN))

  const byCategory = new Map<string, number>()
  for (const f of inMonth) if (!isIn(f.kind) && f.status === 'confirmed') byCategory.set(f.category, (byCategory.get(f.category) ?? 0) + f.amountCents)

  const rows = applyFilters(
    state.finance
      .filter((f) => (view === 'in' ? isIn(f.kind) : view === 'out' ? !isIn(f.kind) : view === 'open' ? f.status === 'pending' || f.status === 'scheduled' : true))
      .filter((f) => matchesSearch(search, f.description, f.category)),
    filters,
    { status: (f) => f.status, kind: (f) => f.kind, category: (f) => f.category, center: (f) => costCenterOf(f) },
  )
  const columns: DataColumn<FinanceEntry>[] = [
    { id: 'date', header: 'Competência', sortValue: (f) => f.competenceDate, cell: (f) => <span className="tabular text-sm">{fmtDate(f.competenceDate)}</span> },
    {
      id: 'desc',
      header: 'Descrição',
      sortValue: (f) => f.description,
      cell: (f) => (
        <span className="flex flex-col">
          <span className="flex items-center gap-2 font-medium">
            {f.description}
            {f.simulated && <SimulationTag />}
          </span>
          <span className="text-xs text-muted-foreground">
            {f.category} · {costCenterOf(f)} · origem {f.source.type === 'order' ? 'pedido' : f.source.type === 'purchase' ? 'compra' : f.source.type === 'return' ? 'devolução' : f.source.type === 'cash' ? 'caixa' : 'manual'}
          </span>
        </span>
      ),
    },
    { id: 'kind', header: 'Tipo', hideBelow: 'lg', cell: (f) => <VocabBadge meta={FINANCE_KIND[f.kind]} /> },
    { id: 'due', header: 'Vencimento', hideBelow: 'xl', sortValue: (f) => f.dueDate ?? '', cell: (f) => <span className={cn('text-sm', f.dueDate && Date.parse(f.dueDate) < now && f.status !== 'confirmed' && 'font-semibold text-destructive')}>{f.dueDate ? fmtDate(f.dueDate) : '—'}</span> },
    { id: 'amount', header: 'Valor', align: 'right', sortValue: (f) => signed(f), cell: (f) => <span className={cn('tabular font-semibold', isIn(f.kind) ? 'text-success' : '')}>{isIn(f.kind) ? '+' : '−'}{money(f.amountCents)}</span> },
    { id: 'status', header: 'Status', sortValue: (f) => f.status, cell: (f) => <VocabBadge meta={FINANCE_STATUS[f.status]} /> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Financeiro"
        description="Confirmado é dinheiro que entrou ou saiu. Agendado e previsão aparecem separados, com outro traço, para nunca se confundirem."
        actions={
          <>
            <Button variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating('expense')}>
              Despesa
            </Button>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating('other_income')}>
              Entrada
            </Button>
          </>
        }
        tabs={
          <Tabs
            label="Seções do financeiro"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'overview', label: 'Visão geral' },
              { value: 'dre', label: 'DRE' },
              { value: 'cash', label: 'Fluxo de caixa' },
              { value: 'aging', label: 'A pagar e receber', count: real.filter((f) => f.status === 'pending' || f.status === 'scheduled').length },
              { value: 'entries', label: 'Lançamentos', count: state.finance.length },
            ]}
          />
        }
      />
      {tab === 'dre' ? (
        <DreTab entries={state.finance} now={now} />
      ) : tab === 'cash' ? (
        <CashFlowTab entries={state.finance} now={now} />
      ) : tab === 'aging' ? (
        <AgingTab entries={state.finance} now={now} />
      ) : tab === 'overview' ? (
        <>
          <section aria-label="Mês atual" className={statGridClass(4)}>
            <StatCard label="Entradas no mês" value={money(confirmedIn)} provenance="confirmed" footer={<span>recebimentos confirmados</span>} />
            <StatCard label="Saídas no mês" value={money(confirmedOut)} provenance="confirmed" footer={<span>despesas e estornos pagos</span>} />
            <StatCard label="Resultado do mês" value={money(confirmedIn - confirmedOut)} tone="ink" footer={<span>entradas − saídas confirmadas</span>} />
            <StatCard label="A pagar em 7 dias" value={money(next7out)} provenance="pending" tone={overdue.length ? 'attention' : 'default'} footer={<span>{overdue.length ? `${overdue.length} vencida(s)` : 'nada vencido'}</span>} />
          </section>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel title="Saldo acumulado" description="Linha cheia: confirmado nos últimos 30 dias. Tracejada: agendado e previsto para os próximos 15." actions={<ProvenanceBadge kind="forecast" compact />}>
              <AreaChart
                labels={days.map((k) => fmtDate(k + 'T12:00:00-03:00'))}
                series={[
                  { id: 'past', label: 'Confirmado', values: past },
                  { id: 'future', label: 'Projeção', values: future, dashed: true, color: 'var(--chart-3)' },
                ]}
                format={money}
                ariaLabel="Saldo acumulado confirmado e projetado"
                height={240}
              />
            </Panel>
            <Panel title="Para onde foi o dinheiro" description="Saídas confirmadas no mês, por categoria.">
              <DonutChart
                segments={[...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({ id: label, label, value, color: `var(--chart-${(i % 5) + 1})` }))}
                format={money}
                ariaLabel="Saídas por categoria"
                center={<span className="tabular font-display text-lg font-bold">{money(confirmedOut)}</span>}
              />
            </Panel>
          </div>
          <Panel title="Próximos vencimentos" flush>
            {upcoming.length === 0 ? (
              <div className="p-5">
                <EmptyState variant="no-results" title="Nada agendado" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.slice(0, 8).map((f) => {
                  const late = Date.parse(f.dueDate!) < now
                  return (
                    <li key={f.id}>
                      <MzLink href={`/erp/finance/${f.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-accent/50">
                        <span className={cn('tabular w-16 text-sm', late && 'font-semibold text-destructive')}>{fmtDate(f.dueDate!)}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{f.description}</span>
                        <VocabBadge meta={FINANCE_STATUS[f.status]} />
                        <span className={cn('tabular w-28 text-right font-semibold', isIn(f.kind) && 'text-success')}>
                          {isIn(f.kind) ? '+' : '−'}
                          {money(f.amountCents)}
                        </span>
                      </MzLink>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        </>
      ) : (
        <Panel flush>
          <div className="p-4">
            <CollectionToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Descrição ou categoria"
              views={[
                { id: 'all', label: 'Todos', count: state.finance.length },
                { id: 'in', label: 'Entradas', count: state.finance.filter((f) => isIn(f.kind)).length },
                { id: 'out', label: 'Saídas', count: state.finance.filter((f) => !isIn(f.kind)).length },
                { id: 'open', label: 'Em aberto', count: state.finance.filter((f) => f.status === 'pending' || f.status === 'scheduled').length },
              ]}
              activeView={view}
              onViewChange={setView}
              filters={[
                { id: 'status', label: 'Status', multiple: true, options: Object.entries(FINANCE_STATUS).map(([value, m]) => ({ value, label: m.label })) },
                { id: 'kind', label: 'Tipo', multiple: true, options: Object.entries(FINANCE_KIND).map(([value, m]) => ({ value, label: m.label })) },
                { id: 'category', label: 'Categoria', options: [...new Set(state.finance.map((f) => f.category))].sort().map((c) => ({ value: c, label: c })) },
                { id: 'center', label: 'Centro de custo', options: COST_CENTERS.map((c) => ({ value: c, label: c })) },
              ]}
              values={filters}
              onValuesChange={setFilters}
              resultCount={rows.length}
              trailing={
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Download aria-hidden="true" />}
                  onClick={() =>
                    downloadCsv(
                      'financeiro.csv',
                      ['Competência', 'Descrição', 'Categoria', 'Centro de custo', 'Tipo', 'Status', 'Vencimento', 'Pagamento', 'Valor', 'Simulação'],
                      rows.map((f) => [fmtDate(f.competenceDate), f.description, f.category, costCenterOf(f), FINANCE_KIND[f.kind].label, FINANCE_STATUS[f.status].label, f.dueDate ? fmtDate(f.dueDate) : '', f.paymentDate ? fmtDate(f.paymentDate) : '', (signed(f) / 100).toFixed(2).replace('.', ','), f.simulated ? 'sim' : 'não']),
                    )
                  }
                >
                  CSV
                </Button>
              }
            />
          </div>
          <DataTable rows={rows} columns={columns} getRowId={(f) => f.id} caption="Lançamentos financeiros" rowHref={(f) => `/erp/finance/${f.id}`} defaultSort={{ id: 'date', dir: 'desc' }} rowClassName={(f) => (f.simulated ? 'bg-hatch' : undefined)} empty={<EmptyState variant="no-results" title="Nenhum lançamento" />} />
        </Panel>
      )}
      {creating && <EntryDialog kind={creating} onClose={() => setCreating(null)} />}
    </PageLayout>
  )
}

const EXPENSE_CATS = ['Insumos', 'Aluguel', 'Energia', 'Água', 'Folha', 'Marketing', 'Manutenção', 'Taxas', 'Outros']
const INCOME_CATS = ['Vendas avulsas', 'Eventos', 'Reembolsos', 'Outros']

function EntryDialog({ kind, onClose }: { kind: FinanceKind; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const income = isIn(kind)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [category, setCategory] = useState(income ? INCOME_CATS[0] : EXPENSE_CATS[0])
  const [costCenter, setCostCenter] = useState('')
  const [status, setStatus] = useState<FinanceStatus>('confirmed')
  const [date, setDate] = useState(() => dayKey(Date.now()))
  const [due, setDue] = useState(() => dayKey(Date.now() + 7 * 86400_000))
  const [method, setMethod] = useState<NonNullable<FinanceEntry['method']>>('pix')
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={income ? 'Nova entrada' : 'Nova despesa'}
      description="Lançamentos manuais ficam marcados como origem manual no histórico."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!description.trim() || !amount}
            onClick={() => {
              actions.createFinanceEntry({ kind, description: description.trim(), amountCents: amount ?? 0, status, category, competenceDate: new Date(date + 'T12:00:00-03:00').toISOString(), dueDate: status === 'confirmed' ? null : new Date(due + 'T12:00:00-03:00').toISOString(), method, costCenter: costCenter || null })
              undoToast(income ? 'Entrada lançada' : 'Despesa lançada', `${description.trim()} · ${money(amount ?? 0)}`)
              onClose()
            }}
          >
            Lançar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Descrição" className="sm:col-span-2">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={income ? 'Ex.: Coffee break evento' : 'Ex.: Conta de luz maio'} autoFocus />
        </Field>
        <Field label="Valor">
          <CurrencyInput valueCents={amount} onValueChange={setAmount} />
        </Field>
        <Field label="Categoria">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} options={(income ? INCOME_CATS : EXPENSE_CATS).map((c) => ({ value: c, label: c }))} />
        </Field>
        <Field label="Centro de custo" optional>
          <Select value={costCenter} onChange={(e) => setCostCenter(e.target.value)} placeholder="Automático (pela categoria)" options={COST_CENTERS.map((c) => ({ value: c, label: c }))} />
        </Field>
        <Field label="Situação">
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as FinanceStatus)}
            options={[
              { value: 'confirmed', label: income ? 'Já recebido' : 'Já pago' },
              { value: 'scheduled', label: 'Agendado' },
              { value: 'pending', label: 'Pendente' },
            ]}
          />
        </Field>
        <Field label="Forma">
          <Select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} options={['pix', 'card', 'cash', 'transfer', 'boleto'].map((m) => ({ value: m, label: PAYMENT_METHOD[m] }))} />
        </Field>
        <Field label="Competência">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {status !== 'confirmed' && (
          <Field label="Vencimento">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        )}
      </div>
    </Dialog>
  )
}

/* ====================== Entry detail ====================== */

export function FinanceEntryDetail({ entryId }: { entryId: string }) {
  const state = useErp()
  const f = state.finance.find((x) => x.id === entryId)
  return <ModuleGate module="finance">{f ? <EntryInner f={f} /> : <RecordNotFound entity="Lançamento" backHref="/erp/finance" backLabel="Voltar para o financeiro" />}</ModuleGate>
}

function EntryInner({ f }: { f: FinanceEntry }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const sourceHref = f.source.id ? (f.source.type === 'order' ? `/erp/orders/${f.source.id}` : f.source.type === 'purchase' ? `/erp/purchases/${f.source.id}` : f.source.type === 'return' ? '/erp/returns' : null) : null
  const open = f.status === 'pending' || f.status === 'scheduled' || f.status === 'forecast'
  return (
    <PageLayout width="narrow">
      <PageHeader
        eyebrow={FINANCE_KIND[f.kind].label}
        title={f.description}
        meta={
          <>
            <VocabBadge meta={FINANCE_STATUS[f.status]} />
            {f.simulated && <SimulationTag />}
          </>
        }
        actions={
          <>
            <LinkButton href="/erp/finance" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Financeiro
            </LinkButton>
            {open && (
              <Button
                variant="ghost"
                icon={<Ban aria-hidden="true" />}
                onClick={() => {
                  actions.setFinanceStatus(f.id, 'canceled')
                  undoToast('Lançamento cancelado')
                }}
              >
                Cancelar
              </Button>
            )}
            {open && (
              <Button
                variant="primary"
                icon={<Check aria-hidden="true" />}
                onClick={() => {
                  actions.setFinanceStatus(f.id, 'confirmed')
                  undoToast(isIn(f.kind) ? 'Marcado como recebido' : 'Marcado como pago')
                }}
              >
                {isIn(f.kind) ? 'Marcar recebido' : 'Marcar pago'}
              </Button>
            )}
          </>
        }
      />
      {f.simulated && <Callout tone="simulation">Lançamento de simulação: não entra em nenhum total.</Callout>}
      <Panel>
        <p className={cn('tabular font-display text-4xl font-bold', isIn(f.kind) && 'text-success')}>
          {isIn(f.kind) ? '+' : '−'}
          {money(f.amountCents)}
        </p>
        <DescriptionList
          className="mt-5"
          columns={2}
          items={[
            { label: 'Categoria', value: f.category },
            { label: 'Centro de custo', value: f.costCenter ? f.costCenter : `${costCenterOf(f)} (automático)` },
            { label: 'Forma', value: f.method ? PAYMENT_METHOD[f.method] : '—' },
            { label: 'Competência', value: fmtDate(f.competenceDate) },
            { label: 'Vencimento', value: f.dueDate ? fmtDate(f.dueDate) : '—' },
            { label: 'Pago em', value: f.paymentDate ? fmtDateTime(f.paymentDate) : '—' },
            {
              label: 'Origem',
              value: sourceHref ? (
                <MzLink href={sourceHref} className="font-medium underline-offset-4 hover:underline">
                  {f.source.type === 'order' ? 'Pedido' : f.source.type === 'purchase' ? 'Compra' : 'Devolução'}
                </MzLink>
              ) : f.source.type === 'manual' ? (
                'Lançamento manual'
              ) : (
                'Caixa'
              ),
            },
          ]}
        />
      </Panel>
      <Panel title="Histórico">
        <Timeline items={f.history.map((h, i) => ({ id: `${h.at}-${i}`, title: h.text, time: fmtDateTime(h.at), actor: h.actorId ? d.memberName.get(h.actorId) : 'Sistema' }))} />
      </Panel>
    </PageLayout>
  )
}
