'use client'

import { useState } from 'react'
import { crmAnalytics, formatMinutes } from '@/domain/crm/analytics'
import { money, percent } from '@/formatters'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Select } from '@matriz/primitives'
import { StatCard, statGridClass } from '@matriz/ui'
import { useMembers } from './crm-dialogs'

const PERIODS = [7, 30, 90] as const

export function CrmAnalytics() {
  const crm = useCrmMaybe()
  const now = useNow()
  const { nameOf } = useMembers()
  const [days, setDays] = useState<number>(30)
  if (!crm) return null
  const a = crmAnalytics(crm, now, days)
  const peak = Math.max(1, ...a.inboundPerDay)
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Analytics"
        description="Como a equipe atende e vende. Cada número diz como é calculado; sem dados suficientes, aparece um traço."
        actions={<Select aria-label="Período" value={String(days)} onChange={(e) => setDays(Number(e.target.value))} options={PERIODS.map((p) => ({ value: String(p), label: `Últimos ${p} dias` }))} />}
      />
      <section aria-label="Indicadores" className={statGridClass(4)}>
        <StatCard label="Tempo de resposta" value={formatMinutes(a.medianFirstReplyMin)} provenance="simulation" footer={<span>mediana entre mensagem do cliente e a resposta</span>} />
        <StatCard label="Conversas respondidas" value={a.conversationsTotal ? percent(a.conversationsAnswered / a.conversationsTotal) : '—'} footer={<span>{a.conversationsAnswered} de {a.conversationsTotal} com mensagem do cliente</span>} />
        <StatCard label="Leads que viraram clientes" value={a.leadConversion === null ? '—' : percent(a.leadConversion)} footer={<span>{a.leadsConverted} de {a.leadsCreated} criados no período</span>} href="/crm/leads" />
        <StatCard label="Taxa de ganho" value={a.winRate === null ? '—' : percent(a.winRate)} footer={<span>{a.dealsWon} ganhas · {money(a.wonValueCents)}</span>} href="/crm/pipeline" />
      </section>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Mensagens recebidas por dia" description="Para escalar a equipe nos dias de pico.">
          <div className="flex h-40 items-end gap-0.5" role="img" aria-label={`Total de ${a.inboundPerDay.reduce((x, y) => x + y, 0)} mensagens recebidas no período; pico de ${peak} em um dia.`}>
            {a.inboundPerDay.map((n, i) => (
              <div key={i} className="flex-1 rounded-t-sm bg-primary/80" style={{ height: `${Math.max(2, (n / peak) * 100)}%` }} title={`${n}`} />
            ))}
          </div>
        </Panel>
        <Panel title="Atendimento" description="Chamados resolvidos no período.">
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Resolvidos</dt>
              <dd className="tabular font-semibold">{a.ticketsSolved}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Dentro do prazo (SLA)</dt>
              <dd className="tabular font-semibold">{a.slaMet === null ? '—' : percent(a.slaMet)}</dd>
            </div>
          </dl>
        </Panel>
      </div>
      <Panel title="Por pessoa" description="Ganho e resolvido por responsável no período.">
        {a.byOwner.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nada fechado no período.</p>
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">Resultado por responsável</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">Pessoa</th>
                <th className="py-2 text-right font-medium">Ganhas</th>
                <th className="py-2 text-right font-medium">Valor</th>
                <th className="py-2 text-right font-medium">Atendimentos</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {a.byOwner.map((r) => (
                <tr key={r.ownerId} className="border-b border-border last:border-0">
                  <td className="py-2">{nameOf(r.ownerId)}</td>
                  <td className="py-2 text-right">{r.won}</td>
                  <td className="py-2 text-right font-semibold">{money(r.wonValueCents)}</td>
                  <td className="py-2 text-right">{r.solved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </PageLayout>
  )
}
