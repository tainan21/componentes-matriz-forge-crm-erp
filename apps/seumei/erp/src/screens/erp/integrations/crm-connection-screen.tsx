'use client'

import { Handshake } from 'lucide-react'
import { useState } from 'react'
import { outboxCounts, outboxRows } from '@/domain/events/outbox'
import { useCrmInstalled, useCrmMaybe } from '@/mocks/crm-store'
import { useErp } from '@/mocks/store'
import { OutboxPanel } from '@/screens/suite/outbox-panel'
import { Callout, PageHeader, PageLayout, Panel, Tabs } from '@matriz/blocks'
import { Badge, buttonVariants } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'

type Tab = 'overview' | 'events'

/**
 * `/erp/apps/crm`: the CRM seen from the ERP as an installed app. Same layout as a connector page,
 * with the real outbox between both apps in "Eventos".
 */
export function CrmConnectionScreen() {
  const installed = useCrmInstalled()
  const crm = useCrmMaybe()
  const erp = useErp()
  const [tab, setTab] = useState<Tab>(installed ? 'overview' : 'events')
  const rows = outboxRows([...(erp.erpOutbox ?? []), ...(crm?.outbox ?? [])], 'crm')
  const counts = outboxCounts(rows)
  const tone = !installed ? 'neutral' : counts.failed ? 'danger' : counts.pending ? 'warning' : 'success'
  const label = !installed ? 'Não instalado' : counts.failed ? 'Com falha' : counts.pending ? 'Sincronizando' : 'Em dia'

  return (
    <PageLayout width="wide">
      <PageHeader
        eyebrow={
          <span className="grid size-10 place-items-center rounded-xl bg-muted" aria-hidden="true">
            <Handshake className="size-5" />
          </span>
        }
        title="SeuMei CRM"
        description="Conversas, funil, tarefas e atendimento. Lê os clientes do ERP e devolve eventos."
        meta={<Badge tone={tone}>{label}</Badge>}
        actions={
          installed ? (
            <MzLink href="/crm" className={buttonVariants({ variant: 'primary' })}>
              Abrir o CRM
            </MzLink>
          ) : (
            <MzLink href="/erp/settings/apps" className={buttonVariants({ variant: 'primary' })}>
              Instalar o CRM
            </MzLink>
          )
        }
        tabs={
          <Tabs
            label="Seções do SeuMei CRM"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'overview', label: 'Visão geral' },
              { value: 'events', label: 'Eventos', count: rows.length },
            ]}
          />
        }
      />

      {!installed && counts.pending > 0 && (
        <Callout tone="info" title="Eventos aguardando o CRM">
          {`${counts.pending} venda(s) concluída(s) esperam o CRM ser instalado. Nada se perde: elas são entregues uma única vez assim que ele voltar.`}
        </Callout>
      )}

      {tab === 'overview' && (
        <Panel title="Quem é dono de quê" description="Cada dado tem um dono. O outro lado só lê ou recebe evento.">
          <ul className="flex flex-col divide-y divide-border text-sm">
            {[
              ['Clientes, empresas, pedidos e financeiro', 'ERP'],
              ['Segmentos, modelos de mensagem e campanhas', 'ERP'],
              ['Conversas, leads, funil e tarefas', 'CRM'],
              ['Atendimento, SLA e base de conhecimento', 'CRM'],
            ].map(([what, owner]) => (
              <li key={what} className="flex items-center justify-between gap-3 py-2.5">
                <span>{what}</span>
                <Badge tone={owner === 'ERP' ? 'info' : 'neutral'}>{owner}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {tab === 'events' && <OutboxPanel channel="crm" emptyHint="Nenhum evento ainda. Quando uma venda for concluída no ERP ou uma oportunidade for ganha no CRM, ela aparece aqui com o status de entrega." />}
    </PageLayout>
  )
}
