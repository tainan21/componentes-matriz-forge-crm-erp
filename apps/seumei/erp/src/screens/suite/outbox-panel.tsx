'use client'

import { ArrowRight, RotateCcw } from 'lucide-react'
import { type CrmEvent, type ErpEvent, isDealEvent, isTicketEvent } from '@/domain/crm/contracts'
import { DELIVERY_META, type DeliveryState, type OutboxRow, outboxCounts, outboxRows } from '@/domain/events/outbox'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useErp, useErpActions } from '@/mocks/store'
import { Panel, useToast } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { useNow } from '@matriz/react-utils'

const SIDE_LABEL = { erp: 'ERP', crm: 'CRM' } as const
const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function rel(iso: string, now: number) {
  const min = Math.round((now - Date.parse(iso)) / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function summarize(e: CrmEvent | ErpEvent): string {
  if (e.type === 'order.completed') return `Pedido #${e.payload.orderNumber} · ${brl(e.payload.orderTotalCents)} · total do cliente ${brl(e.payload.customerLtvCents)}`
  if (e.type === 'campaign.replied') return `${e.payload.optedOut ? 'Pediu para sair' : 'Respondeu'} a "${e.payload.campaignName}": ${e.payload.text}`
  if (e.type === 'lead.converted') return `Lead convertido: ${e.payload.name}${e.payload.matchedExisting ? ' (cliente já existia)' : ''}`
  if (isTicketEvent(e)) return `${e.type === 'ticket.opened' ? 'Atendimento aberto' : 'Atendimento resolvido'}: ${e.payload.subject}`
  return isDealEvent(e) ? `${e.payload.title} · ${brl(e.payload.valueCents)}` : ''
}

/**
 * "Eventos": the real outbox of one channel (both directions), never decorative. Pending events
 * wait for the other app; failed ones keep their error and only go again on "Tentar de novo".
 */
export function OutboxPanel({ channel, emptyHint }: { channel: string; emptyHint: string }) {
  const erp = useErp()
  const crm = useCrmMaybe()
  const erpActions = useErpActions()
  const crmActions = useCrmActions()
  const now = useNow()
  const { toast } = useToast()
  const events: (CrmEvent | ErpEvent)[] = [...(erp.erpOutbox ?? []), ...(crm?.outbox ?? [])]
  const rows = outboxRows(events.map((e) => ({ ...e, summary: summarize(e) })), channel)
  const counts = outboxCounts(rows)

  const retry = (row: OutboxRow) => {
    if (row.from === 'erp') erpActions.retryErpEvent(row.key)
    else crmActions?.retryEvent(row.key)
    toast({ title: 'Evento de volta na fila', description: 'Ele será enviado na próxima sincronização.' })
  }

  const description = rows.length
    ? `${counts.delivered} entregue(s) · ${counts.pending} pendente(s) · ${counts.failed} com falha. Repetir um evento nunca duplica dados.`
    : 'Cada evento tem uma chave única: repetir uma entrega nunca duplica dados.'

  return (
    <Panel title="Eventos" description={description}>
      {rows.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{emptyHint}</p>
      ) : (
        <ol className="flex flex-col divide-y divide-border" aria-label="Eventos desta conexão">
          {rows.slice(0, 50).map((r) => (
            <li key={r.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {r.label}
                  <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                    {SIDE_LABEL[r.from]}
                    <ArrowRight className="size-3" aria-label="para" />
                    {SIDE_LABEL[r.to]}
                  </span>
                </p>
                <p className="truncate text-xs text-muted-foreground">{r.summary}</p>
                {r.lastError && <p className="text-xs text-destructive">{r.lastError}</p>}
                <p className="font-mono text-xs text-muted-foreground">{r.key}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <time dateTime={r.at} className="text-xs tabular-nums text-muted-foreground">
                  {rel(r.at, now)}
                </time>
                <StateBadge state={r.state} attempts={r.attempts} />
                {r.state === 'failed' && (
                  <Button size="sm" variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={() => retry(r)}>
                    Tentar de novo
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function StateBadge({ state, attempts }: { state: DeliveryState; attempts: number }) {
  const meta = DELIVERY_META[state]
  return (
    <Badge tone={meta.tone}>
      {meta.label}
      {state === 'failed' && attempts > 1 ? ` · ${attempts} tentativas` : ''}
    </Badge>
  )
}
