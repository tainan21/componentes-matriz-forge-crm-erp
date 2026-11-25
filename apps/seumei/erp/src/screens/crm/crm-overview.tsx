'use client'

import { ArrowRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { OPEN_STAGES, STAGE_META } from '@/domain/crm/contracts'
import { crmMetrics, isOpen } from '@/domain/crm/pipeline'
import { money, percent } from '@/formatters'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { Callout, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { StatCard, statGridClass } from '@matriz/ui'
import { DealDialog } from './crm-dialogs'
import { TaskList } from './crm-tasks'

export function CrmOverview() {
  const crm = useCrmMaybe()
  const now = useNow()
  const [creating, setCreating] = useState(false)
  if (!crm) return null
  const m = crmMetrics(crm, now)
  const openTasks = crm.tasks.filter((t) => !t.done).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 6)
  const maxStage = Math.max(1, ...OPEN_STAGES.map((s) => m.byStage[s].valueCents))
  const hot = crm.deals.filter(isOpen).sort((a, b) => b.valueCents - a.valueCents).slice(0, 4)
  return (
    <PageLayout>
      <PageHeader
        eyebrow="SeuMei CRM"
        title="Painel de relacionamento"
        description="Funil, tarefas e contatos. Os clientes vêm do cadastro do ERP; o que é ganho aqui aparece no histórico do cliente lá."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova oportunidade
          </Button>
        }
      />
      <Callout tone="info" title="Dados demonstrativos">
        Oportunidades e contatos de exemplo, montados a partir dos clientes do seu ERP. Tudo fica neste navegador.
      </Callout>
      <section aria-label="Resumo" className={statGridClass(4)}>
        <StatCard label="Em aberto" value={money(m.openValueCents)} provenance="simulation" footer={<span>{m.openCount} oportunidades</span>} href="/crm/pipeline" />
        <StatCard label="Ganho em 30 dias" value={money(m.wonValueCents30d)} provenance="simulation" footer={<span>{m.wonCount30d} fechadas</span>} />
        <StatCard label="Taxa de ganho" value={m.winRate30d === null ? '—' : percent(m.winRate30d)} footer={<span>ganhas ÷ fechadas (30 dias)</span>} />
        <StatCard label="Tarefas atrasadas" value={String(m.overdueTasks)} tone={m.overdueTasks ? 'attention' : 'default'} footer={<span>de {m.openTasks} abertas</span>} href="/crm/tasks" />
      </section>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title="Funil por etapa" description="Valor estimado em cada etapa aberta.">
          <ul className="flex flex-col gap-3">
            {OPEN_STAGES.map((s) => (
              <li key={s} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{STAGE_META[s].label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {m.byStage[s].count} · {money(m.byStage[s].valueCents)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((m.byStage[s].valueCents / maxStage) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold">Maiores oportunidades</h3>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {hot.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{d.title}</span>
                <span className="tabular shrink-0 font-semibold">{money(d.valueCents)}</span>
              </li>
            ))}
          </ul>
          <MzLink href="/crm/pipeline" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">
            Abrir o funil <ArrowRight className="size-4" aria-hidden="true" />
          </MzLink>
        </Panel>
        <Panel title="Próximas tarefas">
          <TaskList tasks={openTasks} empty="Nenhuma tarefa aberta." />
          <MzLink href="/crm/tasks" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">
            Ver todas <ArrowRight className="size-4" aria-hidden="true" />
          </MzLink>
        </Panel>
      </div>
      {creating && <DealDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}
