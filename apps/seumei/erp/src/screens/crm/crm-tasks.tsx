'use client'

import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import type { CrmTask } from '@/domain/crm/contracts'
import { fmtDate } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge, Button, Checkbox } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { TaskDialog, useCustomerRefs, useMembers } from './crm-dialogs'
import { useCreateParam } from './use-create-param'

export function CrmTasks() {
  const crm = useCrmMaybe()
  const [creating, setCreating] = useCreateParam('nova')
  const [showDone, setShowDone] = useState(false)
  if (!crm) return null
  const tasks = crm.tasks.filter((t) => showDone || !t.done).sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt))
  return (
    <PageLayout>
      <PageHeader
        title="Tarefas"
        description="A lista única de tarefas da equipe. As tarefas que existiam no ERP foram trazidas para cá uma única vez."
        actions={
          <Button variant="primary" icon={<CalendarPlus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova tarefa
          </Button>
        }
      />
      <Panel title={showDone ? 'Todas as tarefas' : 'Abertas'} actions={<Checkbox label="Mostrar concluídas" checked={showDone} onCheckedChange={setShowDone} />}>
        <TaskList tasks={tasks} empty="Nenhuma tarefa aberta. Crie uma ou registre um contato com um cliente." />
      </Panel>
      {creating && <TaskDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

export function TaskList({ tasks, empty }: { tasks: CrmTask[]; empty: string }) {
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { nameOf } = useMembers()
  const now = useNow()
  if (!tasks.length) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="flex flex-col gap-1">
      {tasks.map((t) => {
        const late = !t.done && Date.parse(t.dueAt) < now
        const customer = customers.find((c) => c.id === t.customerId)
        return (
          <li key={t.id} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-accent/50">
            <Checkbox checked={t.done} onCheckedChange={() => actions?.toggleTask(t.id)} aria-label={`${t.done ? 'Reabrir' : 'Concluir'}: ${t.title}`} className="mt-0.5" />
            <div className={cn('min-w-0 flex-1 text-sm', t.done && 'text-muted-foreground line-through')}>
              <p className="font-medium">{t.title}</p>
              <p className={cn('text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                {late ? 'Atrasada · ' : ''}
                {fmtDate(t.dueAt)} · {nameOf(t.assigneeId)}
                {customer && (
                  <>
                    {' · '}
                    <MzLink href={`/crm/customers/${customer.id}`} className="underline-offset-4 hover:underline">
                      {customer.name}
                    </MzLink>
                  </>
                )}
              </p>
            </div>
            {t.origin === 'erp-import' && <Badge tone="neutral">Veio do ERP</Badge>}
          </li>
        )
      })}
    </ul>
  )
}
