'use client'

import { useMemo, useState } from 'react'
import { AGING_ORDER, COST_CENTERS, accountGroupOf, aging, buildDre, cashFlow, costCenterOf, countable, ACCOUNT_GROUPS } from '@/domain/finance/ledger'
import { dayKey, fmtDate, money } from '@/formatters'
import type { FinanceEntry } from '@/mocks/types'
import { DemoNotice } from '@/screens/erp/common/demo-notice'
import { Panel } from '@matriz/blocks'
import { BarChart, RankedBars } from '@matriz/blocks/charts'
import { Badge, SegmentedControl, Select } from '@matriz/primitives'
import { FINANCE_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`)
const monthLabel = (m: string) => new Date(`${m}-15T12:00:00-03:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

/* ====================== DRE ====================== */

export function DreTab({ entries, now }: { entries: FinanceEntry[]; now: number }) {
  const months = useMemo(() => {
    const set = new Set(entries.filter(countable).map((f) => dayKey(f.competenceDate).slice(0, 7)))
    set.add(dayKey(now).slice(0, 7))
    return [...set].sort().reverse().slice(0, 12)
  }, [entries, now])
  const [month, setMonth] = useState(months[0])
  const dre = buildDre(entries, month, (iso) => dayKey(iso).slice(0, 7))
  const byCenter = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of entries) {
      if (!countable(f) || f.status === 'forecast' || dayKey(f.competenceDate).slice(0, 7) !== month) continue
      if (ACCOUNT_GROUPS[accountGroupOf(f)].sign === 1) continue
      const c = costCenterOf(f)
      m.set(c, (m.get(c) ?? 0) + f.amountCents)
    }
    return COST_CENTERS.map((c) => ({ id: c, label: c, value: m.get(c) ?? 0 })).filter((x) => x.value > 0)
  }, [entries, month])

  return (
    <div className="flex flex-col gap-6">
      <DemoNotice title="DRE gerencial simplificada">
        Visão de gestão por competência, montada a partir dos seus lançamentos. Não substitui a contabilidade nem serve para declarar impostos.
      </DemoNotice>
      <Panel
        title="Demonstração do resultado"
        description="Confirmados, pendentes e agendados do mês de competência. Previsões ficam de fora."
        actions={<Select size="sm" aria-label="Mês" value={month} onChange={(e) => setMonth(e.target.value)} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} />}
        flush
      >
        {!dre.hasData ? (
          <div className="p-5">
            <EmptyState variant="no-results" title="Sem lançamentos neste mês" description="Escolha outro mês ou lance entradas e despesas." />
          </div>
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">DRE de {monthLabel(month)}</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="px-5 py-2 font-medium">
                  Linha
                </th>
                <th scope="col" className="px-5 py-2 text-right font-medium">
                  Valor
                </th>
                <th scope="col" className="hidden px-5 py-2 text-right font-medium sm:table-cell">
                  % da receita
                </th>
              </tr>
            </thead>
            <tbody>
              {dre.lines.map((l) => (
                <tr key={l.id} className={cn('border-b border-border last:border-0', l.kind !== 'group' && 'bg-sunken/60 font-semibold', l.kind === 'result' && 'text-base')}>
                  <th scope="row" className={cn('px-5 py-2.5 text-left font-[inherit]', l.kind === 'group' && 'pl-8 font-normal')}>
                    {l.kind === 'subtotal' || l.kind === 'result' ? '= ' : ''}
                    {l.label}
                  </th>
                  <td className={cn('tabular px-5 py-2.5 text-right', l.cents < 0 && l.kind !== 'group' && 'text-destructive', l.kind === 'result' && l.cents >= 0 && 'text-success')}>
                    {l.cents < 0 ? '−' : ''}
                    {money(Math.abs(l.cents))}
                  </td>
                  <td className="tabular hidden px-5 py-2.5 text-right text-muted-foreground sm:table-cell">{pct(l.share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Panel title="Saídas por centro de custo" description="Derivado da origem do lançamento; você pode definir o centro ao lançar uma despesa.">
        {byCenter.length === 0 ? <EmptyState variant="no-results" title="Nenhuma saída no mês" /> : <RankedBars items={byCenter} format={money} ariaLabel="Saídas do mês por centro de custo" />}
      </Panel>
    </div>
  )
}

/* ====================== Cash flow ====================== */

export function CashFlowTab({ entries, now }: { entries: FinanceEntry[]; now: number }) {
  const weeks = cashFlow(entries, now)
  const projected = weeks.filter((w) => w.projected)
  const lowest = projected.reduce((min, w) => (w.balance < min.balance ? w : min), projected[0])
  const realizedNet = weeks.filter((w) => !w.projected).reduce((a, w) => a + w.inflow - w.outflow, 0)
  const projectedNet = projected.reduce((a, w) => a + w.inflow - w.outflow, 0)
  const label = (t: number) => `${fmtDate(new Date(t).toISOString())}`
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumo do fluxo de caixa" className={statGridClass(3)}>
        <StatCard label="Realizado (4 semanas)" value={money(realizedNet)} provenance="confirmed" footer={<span>entradas − saídas confirmadas</span>} />
        <StatCard label="Projetado (8 semanas)" value={money(projectedNet)} provenance="forecast" footer={<span>agendado, pendente e previsão</span>} />
        <StatCard
          label="Semana mais apertada"
          value={lowest ? money(lowest.balance) : '—'}
          tone={lowest && lowest.balance < 0 ? 'attention' : 'default'}
          footer={<span>{lowest ? `saldo acumulado em ${label(lowest.start)}` : 'sem projeção'}</span>}
        />
      </section>
      <Panel title="Entradas e saídas por semana" description="Semanas passadas mostram só o confirmado; as marcadas “prev.” só o que ainda está em aberto.">
        <BarChart
          labels={weeks.map((w) => (w.projected ? `${label(w.start)} (prev.)` : label(w.start)))}
          series={[
            { id: 'in', label: 'Entradas', values: weeks.map((w) => w.inflow), color: 'var(--chart-2)' },
            { id: 'out', label: 'Saídas', values: weeks.map((w) => w.outflow), color: 'var(--chart-5)' },
          ]}
          format={money}
          ariaLabel="Entradas e saídas por semana, realizadas e projetadas"
          height={240}
        />
      </Panel>
      <Panel title="Semana a semana" flush>
        <ul className="divide-y divide-border">
          {weeks.map((w) => (
            <li key={w.start} className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm', w.projected && 'bg-hatch/40')}>
              <span className="tabular w-24 font-medium">{label(w.start)}</span>
              <Badge tone={w.projected ? 'neutral' : 'success'}>{w.projected ? 'Projetado' : 'Realizado'}</Badge>
              <span className="tabular ml-auto text-success">+{money(w.inflow)}</span>
              <span className="tabular w-28 text-right">−{money(w.outflow)}</span>
              <span className={cn('tabular w-28 text-right font-semibold', w.balance < 0 && 'text-destructive')}>{money(w.balance)}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

/* ====================== Payables / receivables ====================== */

export function AgingTab({ entries, now }: { entries: FinanceEntry[]; now: number }) {
  const [side, setSide] = useState<'payable' | 'receivable'>('payable')
  const data = aging(entries, now, side)
  const overdue = data.buckets.filter((b) => b.id === 'overdue' || b.id === 'overdue_30').reduce((a, b) => a + b.cents, 0)
  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        label="Contas"
        value={side}
        onValueChange={setSide}
        options={[
          { value: 'payable', label: 'A pagar' },
          { value: 'receivable', label: 'A receber' },
        ]}
      />
      <section aria-label="Resumo" className={statGridClass(3)}>
        <StatCard label={side === 'payable' ? 'Total a pagar' : 'Total a receber'} value={money(data.total)} provenance="pending" footer={<span>{data.count} lançamento(s) em aberto</span>} />
        <StatCard label="Vencido" value={money(overdue)} tone={overdue > 0 ? 'attention' : 'default'} footer={<span>{overdue > 0 ? 'precisa de atenção' : 'nada vencido'}</span>} />
        <StatCard label="Próximos 7 dias" value={money(data.buckets.find((b) => b.id === 'week')!.cents)} footer={<span>vence esta semana</span>} />
      </section>
      {data.count === 0 ? (
        <Panel>
          <EmptyState variant="no-results" title={side === 'payable' ? 'Nenhuma conta a pagar em aberto' : 'Nenhuma conta a receber em aberto'} />
        </Panel>
      ) : (
        AGING_ORDER.map((id) => {
          const b = data.buckets.find((x) => x.id === id)!
          if (b.entries.length === 0) return null
          const late = id === 'overdue' || id === 'overdue_30'
          return (
            <Panel key={id} title={b.label} actions={<span className={cn('tabular text-sm font-semibold', late && 'text-destructive')}>{money(b.cents)}</span>} flush>
              <ul className="divide-y divide-border">
                {b.entries.map((f) => (
                  <li key={f.id}>
                    <MzLink href={`/erp/finance/${f.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-accent/50">
                      <span className={cn('tabular w-16 text-sm', late && 'font-semibold text-destructive')}>{fmtDate(f.dueDate ?? f.competenceDate)}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{f.description}</span>
                        <span className="text-xs text-muted-foreground">
                          {f.category} · {costCenterOf(f)}
                        </span>
                      </span>
                      <VocabBadge meta={FINANCE_STATUS[f.status]} />
                      <span className="tabular w-28 text-right font-semibold">{money(f.amountCents)}</span>
                    </MzLink>
                  </li>
                ))}
              </ul>
            </Panel>
          )
        })
      )}
    </div>
  )
}
