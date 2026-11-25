'use client'

import { ArrowUpRight, Handshake } from 'lucide-react'
import { STAGE_META } from '@/domain/crm/contracts'
import { crmMetrics, customerSummary } from '@/domain/crm/pipeline'
import { fmtDate, fmtDateTime, money } from '@/formatters'
import { useCrmInstalled, useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { Panel } from '@matriz/blocks'
import { Badge } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'

/**
 * ERP side of the ERP ↔ CRM link. The ERP never edits funnel or tasks (they belong to the CRM);
 * it shows a read-only summary with the last update date and a way to act in the CRM.
 * Without the CRM installed, it explains where those features live and how to add them.
 */

function InstallCrm({ compact }: { compact?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-relaxed text-muted-foreground">
        {compact ? 'Funil e tarefas ficam no SeuMei CRM.' : 'Funil de oportunidades, tarefas da equipe e histórico de contatos ficam no SeuMei CRM. Ele lê os clientes daqui: nada é cadastrado duas vezes.'}
      </p>
      <MzLink href="/erp/settings/apps" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold underline-offset-4 hover:underline">
        Instalar o CRM <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </MzLink>
    </div>
  )
}

/** Customer page: "Relacionamento" block with deals/tasks from the CRM. */
export function CustomerCrmPanel({ customerId }: { customerId: string }) {
  const installed = useCrmInstalled()
  const crm = useCrmMaybe()
  if (!installed) {
    return (
      <Panel title="Relacionamento">
        <InstallCrm compact />
      </Panel>
    )
  }
  if (!crm) return <Panel title="Relacionamento">{null}</Panel>
  const s = customerSummary(crm, customerId)
  return (
    <Panel
      title="Relacionamento"
      description={s.updatedAt ? `Do SeuMei CRM · atualizado em ${fmtDateTime(s.updatedAt)}` : 'Do SeuMei CRM · nada registrado ainda'}
      actions={<Badge tone="simulation">Demonstrativo</Badge>}
    >
      <ul className="flex flex-col gap-2 text-sm">
        {s.openDeals.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">{d.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {STAGE_META[d.stage].label} · {money(d.valueCents)}
            </span>
          </li>
        ))}
        {s.openTasks.slice(0, 3).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2 text-muted-foreground">
            <span className="min-w-0 truncate">{t.title}</span>
            <span className="shrink-0 text-xs">{fmtDate(t.dueAt)}</span>
          </li>
        ))}
        {s.openDeals.length === 0 && s.openTasks.length === 0 && <li className="text-muted-foreground">Sem oportunidades ou tarefas abertas.</li>}
      </ul>
      {s.wonCents > 0 && <p className="mt-3 text-xs text-muted-foreground">{`${money(s.wonCents)} ganhos no CRM com este cliente.`}</p>}
      <MzLink href={`/crm/customers/${customerId}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">
        Abrir no CRM <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </MzLink>
    </Panel>
  )
}

/** `/erp/crm` side panel: CRM KPIs (read-only) instead of a second task list. */
export function CrmSummaryPanel() {
  const installed = useCrmInstalled()
  const crm = useCrmMaybe()
  const now = useNow()
  if (!installed) {
    return (
      <Panel title="Funil e tarefas" className="2xl:sticky 2xl:top-20 2xl:self-start">
        <InstallCrm />
      </Panel>
    )
  }
  if (!crm) return null
  const m = crmMetrics(crm, now)
  return (
    <Panel
      title="No SeuMei CRM"
      description="Resumo do funil e das tarefas. Para agir, abra o CRM."
      actions={<Handshake className="size-4 text-muted-foreground" aria-hidden="true" />}
      className="2xl:sticky 2xl:top-20 2xl:self-start"
    >
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-sunken/70 p-3">
          <dt className="text-xs text-muted-foreground">Em aberto</dt>
          <dd className="tabular font-display text-lg font-bold">{money(m.openValueCents)}</dd>
        </div>
        <div className="rounded-xl bg-sunken/70 p-3">
          <dt className="text-xs text-muted-foreground">Oportunidades</dt>
          <dd className="tabular font-display text-lg font-bold">{m.openCount}</dd>
        </div>
        <div className="rounded-xl bg-sunken/70 p-3">
          <dt className="text-xs text-muted-foreground">Tarefas abertas</dt>
          <dd className="tabular font-display text-lg font-bold">{m.openTasks}</dd>
        </div>
        <div className="rounded-xl bg-sunken/70 p-3">
          <dt className="text-xs text-muted-foreground">Atrasadas</dt>
          <dd className={m.overdueTasks ? 'tabular font-display text-lg font-bold text-destructive' : 'tabular font-display text-lg font-bold'}>{m.overdueTasks}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <MzLink href="/crm/pipeline" className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
          Abrir o funil <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </MzLink>
        <MzLink href="/crm/tasks" className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
          Ver tarefas <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </MzLink>
      </div>
    </Panel>
  )
}
