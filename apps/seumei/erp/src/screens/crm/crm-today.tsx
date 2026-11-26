'use client'

import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { KIND_LABEL, type TodayUrgency, todayQueue, URGENCY_META } from '@/domain/crm/today'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge, Checkbox } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { useCustomerRefs, useMembers } from './crm-dialogs'

const TONE: Record<TodayUrgency, 'danger' | 'warning' | 'info' | 'neutral'> = { late: 'danger', now: 'warning', today: 'info', cold: 'neutral' }
const ORDER: TodayUrgency[] = ['late', 'now', 'today', 'cold']

export function CrmToday() {
  const crm = useCrmMaybe()
  const now = useNow()
  const customers = useCustomerRefs()
  const { me, nameOf } = useMembers()
  const [mine, setMine] = useState(false)
  if (!crm) return null
  const all = todayQueue(crm, now, (id) => customers.find((c) => c.id === id)?.name ?? 'cliente')
  const items = mine ? all.filter((i) => i.ownerId === me || i.ownerId === null) : all
  return (
    <PageLayout>
      <PageHeader
        title="Fila do dia"
        description="Tudo que precisa de alguém agora, numa lista só: conversas, atendimentos, tarefas, leads e oportunidades. O mais urgente vem primeiro."
        actions={<Checkbox label="Só o meu e sem dono" checked={mine} onCheckedChange={setMine} />}
      />
      {items.length === 0 ? (
        <Panel title="Fila vazia">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
            Nada pendente agora. Bom trabalho.
          </p>
        </Panel>
      ) : (
        ORDER.map((u) => {
          const group = items.filter((i) => i.urgency === u)
          if (!group.length) return null
          return (
            <Panel key={u} title={URGENCY_META[u].label} description={`${group.length} item(ns)`}>
              <ul className="flex flex-col">
                {group.map((i) => (
                  <li key={i.key} className="border-t border-border first:border-t-0">
                    <MzLink href={i.href} className="group flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring">
                      <Badge tone={TONE[u]}>{KIND_LABEL[i.kind]}</Badge>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium">{i.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {i.reason} · {i.ownerId ? nameOf(i.ownerId) : 'Sem responsável'}
                        </span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </MzLink>
                  </li>
                ))}
              </ul>
            </Panel>
          )
        })
      )}
    </PageLayout>
  )
}
