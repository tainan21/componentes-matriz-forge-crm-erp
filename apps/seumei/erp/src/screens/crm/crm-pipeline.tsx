'use client'

import { ChevronLeft, ChevronRight, Plus, Trophy, X } from 'lucide-react'
import { useState } from 'react'
import { type Deal, type DealStage, LOST_REASONS, OPEN_STAGES, STAGE_META } from '@/domain/crm/contracts'
import { lostReasonBreakdown, pipelineForecast } from '@/domain/crm/pipeline'
import { money } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { Dialog, PageHeader, PageLayout, useToast } from '@matriz/blocks'
import { Avatar, Button, Field, Input } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { DealDialog, useCustomerRefs, useMembers } from './crm-dialogs'
import { useCreateParam } from './use-create-param'

/**
 * Funil: one column per open stage plus a closed lane. Moving is done with explicit buttons
 * (keyboard and screen-reader friendly, no drag required). Won/lost emit one event each to the ERP.
 */
export function CrmPipeline() {
  const crm = useCrmMaybe()
  const [creating, setCreating] = useCreateParam('novo')
  if (!crm) return null
  const open = OPEN_STAGES.map((s) => ({ stage: s, deals: crm.deals.filter((d) => d.stage === s).sort((a, b) => b.valueCents - a.valueCents) }))
  const closed = crm.deals.filter((d) => d.stage === 'won' || d.stage === 'lost').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? '')).slice(0, 8)
  return (
    <PageLayout width="full">
      <PageHeader
        title="Funil"
        description="Oportunidades por etapa. Ganhar uma oportunidade avisa o ERP, que registra no histórico do cliente."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova oportunidade
          </Button>
        }
      />
      <ForecastStrip />
      <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-3">
        {open.map((col) => (
          <section key={col.stage} aria-labelledby={`stage-${col.stage}`} className="flex w-[min(18rem,85vw)] shrink-0 snap-start flex-col gap-3 rounded-2xl bg-sunken/60 p-3">
            <header className="flex flex-col gap-0.5 px-1">
              <h2 id={`stage-${col.stage}`} className="flex items-center justify-between gap-2 text-sm font-semibold">
                {STAGE_META[col.stage].label}
                <span className="tabular-nums text-muted-foreground">{col.deals.length}</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                {STAGE_META[col.stage].hint} · {money(col.deals.reduce((a, d) => a + d.valueCents, 0))}
              </p>
            </header>
            <ul className="flex flex-col gap-2">
              {col.deals.map((d) => (
                <DealCard key={d.id} deal={d} />
              ))}
              {col.deals.length === 0 && <li className="px-1 py-6 text-center text-xs text-muted-foreground">Nenhuma oportunidade aqui.</li>}
            </ul>
          </section>
        ))}
        <section aria-labelledby="stage-closed" className="flex w-[min(18rem,85vw)] shrink-0 snap-start flex-col gap-3 rounded-2xl border border-dashed border-border p-3">
          <h2 id="stage-closed" className="px-1 text-sm font-semibold">
            Fechadas recentemente
          </h2>
          <ul className="flex flex-col gap-2">
            {closed.map((d) => (
              <DealCard key={d.id} deal={d} />
            ))}
            {closed.length === 0 && <li className="px-1 py-6 text-center text-xs text-muted-foreground">Nada fechado ainda.</li>}
          </ul>
        </section>
      </div>
      {creating && <DealDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

export function DealCard({ deal }: { deal: Deal }) {
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { nameOf } = useMembers()
  const { toast } = useToast()
  const [losing, setLosing] = useState(false)
  const customer = customers.find((c) => c.id === deal.customerId)
  const idx = OPEN_STAGES.indexOf(deal.stage)
  const prev = idx > 0 ? OPEN_STAGES[idx - 1] : null
  const next = idx >= 0 && idx < OPEN_STAGES.length - 1 ? OPEN_STAGES[idx + 1] : null
  const move = (stage: DealStage, reason?: string) => {
    const res = actions?.moveDeal(deal.id, stage, reason)
    if (res && !res.ok) toast({ title: 'Não foi possível mover', description: res.message, tone: 'error' })
    else if (stage === 'won') toast({ title: 'Oportunidade ganha', description: 'O ERP registrou no histórico do cliente.', tone: 'success' })
  }
  const closed = deal.stage === 'won' || deal.stage === 'lost'
  return (
    <li className={cn('flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3 shadow-elev-1', closed && 'opacity-90')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug">{deal.title}</p>
        {deal.stage === 'won' && <Trophy className="size-4 shrink-0 text-success" aria-label="Ganha" />}
        {deal.stage === 'lost' && <X className="size-4 shrink-0 text-muted-foreground" aria-label="Perdida" />}
      </div>
      <p className="tabular font-display text-lg font-bold">{money(deal.valueCents)}</p>
      {customer ? (
        <MzLink href={`/crm/customers/${customer.id}`} className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
          <Avatar name={customer.name} size="xs" />
          <span className="truncate">{customer.name}</span>
        </MzLink>
      ) : (
        <p className="text-xs text-muted-foreground">Sem cadastro no ERP</p>
      )}
      <p className="text-xs text-muted-foreground">Responsável: {nameOf(deal.ownerId)}</p>
      {deal.stage === 'lost' && deal.lostReason && <p className="text-xs text-muted-foreground">Motivo: {deal.lostReason}</p>}
      {!closed ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
          {prev && (
            <Button size="xs" variant="ghost" icon={<ChevronLeft aria-hidden="true" />} onClick={() => move(prev)} aria-label={`Voltar para ${STAGE_META[prev].label}`}>
              <span className="sr-only">{STAGE_META[prev].label}</span>
            </Button>
          )}
          {next && (
            <Button size="xs" variant="secondary" iconRight={<ChevronRight aria-hidden="true" />} onClick={() => move(next)}>
              {STAGE_META[next].label}
            </Button>
          )}
          <Button size="xs" variant="primary" onClick={() => move('won')}>
            Ganhar
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setLosing(true)}>
            Perder
          </Button>
        </div>
      ) : (
        <div className="border-t border-border pt-2">
          <Button size="xs" variant="ghost" onClick={() => move('negotiation')}>
            Reabrir
          </Button>
        </div>
      )}
      {losing && <LoseDialog title={deal.title} onClose={() => setLosing(false)} onConfirm={(reason) => move('lost', reason)} />}
    </li>
  )
}

function ForecastStrip() {
  const crm = useCrmMaybe()
  if (!crm) return null
  const forecast = pipelineForecast(crm)
  const reasons = lostReasonBreakdown(crm).slice(0, 3)
  return (
    <section aria-label="Previsão do funil" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 md:flex-row md:items-stretch md:gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground">Previsão ponderada</p>
        <p className="tabular font-display text-2xl font-bold">{money(forecast.weightedValueCents)}</p>
        <p className="text-xs text-muted-foreground">{`de ${money(forecast.openValueCents)} em aberto`}</p>
      </div>
      <ul className="flex flex-1 flex-wrap gap-x-6 gap-y-2 border-t border-border pt-3 md:border-l md:border-t-0 md:pl-6 md:pt-0">
        {forecast.byStage.map((s) => (
          <li key={s.stage} className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">{`${STAGE_META[s.stage].label} · ${Math.round(s.probability * 100)}%`}</span>
            <span className="tabular text-sm font-semibold">{money(s.weightedCents)}</span>
          </li>
        ))}
      </ul>
      {reasons.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <p className="text-xs text-muted-foreground">Por que perdemos</p>
          <ul className="flex flex-col gap-1">
            {reasons.map((r) => (
              <li key={r.reason} className="flex items-center justify-between gap-4 text-sm">
                <span className="truncate">{r.reason}</span>
                <span className="tabular text-muted-foreground">{r.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function LoseDialog({ title, onClose, onConfirm }: { title: string; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Marcar como perdida"
      description={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onConfirm(reason)
              onClose()
            }}
          >
            Confirmar
          </Button>
        </>
      }
    >
      <div role="group" aria-label="Motivos comuns" className="flex flex-wrap gap-1.5">
        {LOST_REASONS.map((r) => (
          <Button key={r} size="xs" variant={reason === r ? 'primary' : 'secondary'} aria-pressed={reason === r} onClick={() => setReason(r)}>
            {r}
          </Button>
        ))}
      </div>
      <Field label="Motivo" optional hint="Escolha um acima ou escreva. Motivos iguais são agrupados na previsão.">
        <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus placeholder="Ex.: preço, prazo, escolheu outro" />
      </Field>
    </Dialog>
  )
}
