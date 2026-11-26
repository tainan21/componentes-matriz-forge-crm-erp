'use client'

import { useState } from 'react'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Checkbox } from '@matriz/primitives'
import { useMembers } from './crm-dialogs'
import { TodayQueueList, useTodayActions } from '@/screens/suite/today-queue'

export function CrmToday() {
  const all = useTodayActions()
  const { me, nameOf } = useMembers()
  const [mine, setMine] = useState(false)
  const items = mine ? all.filter((i) => i.ownerId === me || i.ownerId === null) : all
  return (
    <PageLayout>
      <PageHeader
        title="Fila do dia"
        description="A próxima melhor ação, juntando conversas, atendimentos, tarefas, leads e oportunidades do CRM com pedidos, estoque e recebimentos do ERP. Cada item diz por que está aqui."
        actions={<Checkbox label="Só o meu e sem dono" checked={mine} onCheckedChange={setMine} />}
      />
      <Panel title="Próximas ações" description={`${items.length} item(ns), do mais urgente para o menos`}>
        <TodayQueueList items={items} nameOf={nameOf} />
      </Panel>
    </PageLayout>
  )
}
