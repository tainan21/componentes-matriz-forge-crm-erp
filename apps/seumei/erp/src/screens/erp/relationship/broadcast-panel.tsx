'use client'

import { Ban, Moon, Send, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { messageTemplatesFromErp, recipientsFromErp, suppressedPhones } from '@/adapters/erp-crm-port'
import { approvedTemplates, renderTemplate, TEMPLATE_CATEGORY_META } from '@/domain/messaging/templates'
import { BLOCK_META, broadcastTotals, COST_PER_MESSAGE_CENTS, DEFAULT_RULES, EMPTY_SEGMENT, planBroadcast, type SegmentRule } from '@/domain/relationship/broadcast'
import { fmtDateTime, integer, money } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import type { Campaign, CustomerStage } from '@/mocks/types'
import { useExperience } from '@/screens/suite/experience'
import { Callout, Dialog, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, Select } from '@matriz/primitives'
import { CUSTOMER_STAGE } from '@matriz/product-ui/seumei-erp'
import { ProvenanceBadge } from '@matriz/ui'

const STAGES: CustomerStage[] = ['new', 'active', 'loyal', 'at_risk', 'inactive']

/** Disparo + histórico dentro do drawer da campanha. Only WhatsApp campaigns send from here. */
export function BroadcastSection({ campaign }: { campaign: Campaign }) {
  const state = useErp()
  const [composing, setComposing] = useState(false)
  const history = (state.broadcasts ?? []).filter((b) => b.campaignId === campaign.id)
  if (campaign.channel !== 'whatsapp') {
    return <Callout tone="neutral">Disparo automático só existe para WhatsApp. Neste canal, registre o resultado manualmente.</Callout>
  }
  return (
    <section aria-labelledby="bc-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 id="bc-title" className="font-display text-base font-semibold">
          Disparos no WhatsApp
        </h3>
        {campaign.status !== 'finished' && (
          <Button size="sm" variant="primary" icon={<Send aria-hidden="true" />} onClick={() => setComposing(true)}>
            Preparar disparo
          </Button>
        )}
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum disparo ainda. Antes de enviar, você vê quem fica de fora e por quê.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {history.map((b) => {
            const t = broadcastTotals(b)
            return (
              <li key={b.id} className="flex flex-col gap-2 rounded-xl border border-border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{b.templateName}</span>
                  <span className="text-xs text-muted-foreground">{fmtDateTime(b.sendAt)}</span>
                </div>
                <dl className="grid grid-cols-4 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Enviadas</dt>
                    <dd className="tabular text-sm font-semibold">{integer(t.sent)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Respostas</dt>
                    <dd className="tabular text-sm font-semibold">{integer(t.replied)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Pediram SAIR</dt>
                    <dd className="tabular text-sm font-semibold">{integer(t.optedOut)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Custo</dt>
                    <dd className="tabular text-sm font-semibold">{money(b.costCents)}</dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">Respostas caem na caixa de entrada do CRM, na conversa de cada cliente. Quem respondeu SAIR já foi bloqueado.</p>
              </li>
            )
          })}
        </ul>
      )}
      {composing && <BroadcastDialog campaign={campaign} onClose={() => setComposing(false)} />}
    </section>
  )
}

function toLocalInput(ms: number) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000)
  return d.toISOString().slice(0, 16)
}

function BroadcastDialog({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const { snapshot } = useExperience()
  const templates = approvedTemplates(messageTemplatesFromErp(state, snapshot.setup.businessType))
  const [templateId, setTemplateId] = useState(templates.find((t) => t.category === 'marketing')?.id ?? templates[0]?.id ?? '')
  const [rule, setRule] = useState<SegmentRule>(EMPTY_SEGMENT)
  const [when, setWhen] = useState<string>('')
  const template = templates.find((t) => t.id === templateId) ?? null
  const recipients = useMemo(() => recipientsFromErp(state), [state])
  const nowMs = Date.now()
  const scheduledAtMs = when ? Date.parse(when) : null
  const plan = planBroadcast({ recipients, rule, template, suppressed: suppressedPhones(state), nowMs, scheduledAtMs })
  const blockedTotal = plan.blocked.reduce((a, b) => a + b.count, 0)
  const sample = plan.eligible[0]

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Preparar disparo"
      description={campaign.name}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<Send aria-hidden="true" />}
            disabled={plan.errors.length > 0}
            onClick={() => {
              const r = actions.sendBroadcast({ campaignId: campaign.id, templateId, rule, scheduledAtMs, businessType: snapshot.setup.businessType })
              if (!r.ok) {
                toast({ title: r.message, tone: 'error' })
                return
              }
              toast({ title: `Disparo para ${integer(r.sent)} pessoa(s) registrado`, description: 'Respostas vão para o CRM.', tone: 'success' })
              onClose()
            }}
          >
            {plan.errors.length ? 'Revise antes de enviar' : `Enviar para ${integer(plan.eligible.length)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Modelo aprovado" hint={template ? TEMPLATE_CATEGORY_META[template.category].hint : 'Só modelos aprovados pelo WhatsApp aparecem aqui.'}>
            <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} options={templates.map((t) => ({ value: t.id, label: `${t.name} · ${TEMPLATE_CATEGORY_META[t.category].label}` }))} />
          </Field>
          <Field label="Quando enviar" optional hint={`Entre ${DEFAULT_RULES.quiet.start}h e ${DEFAULT_RULES.quiet.end}h ninguém recebe: passa para a manhã.`}>
            <Input type="datetime-local" value={when} min={toLocalInput(nowMs)} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <Field label="Etapa do cliente">
            <Select value={rule.stages[0] ?? 'all'} onChange={(e) => setRule({ ...rule, stages: e.target.value === 'all' ? [] : [e.target.value] })} options={[{ value: 'all', label: 'Todas' }, ...STAGES.map((s) => ({ value: s, label: CUSTOMER_STAGE[s].label }))]} />
          </Field>
          <Field label="Sem comprar há (dias)" optional>
            <Input type="number" inputMode="numeric" min={0} max={365} value={rule.inactiveDays || ''} onChange={(e) => setRule({ ...rule, inactiveDays: Math.max(0, Math.min(365, Number(e.target.value) || 0)) })} placeholder="0 = qualquer" />
          </Field>
        </div>

        {template && (
          <figure className="flex flex-col gap-1.5">
            <figcaption className="text-xs font-medium text-muted-foreground">Prévia{sample ? ` para ${sample.name.split(' ')[0]}` : ''}</figcaption>
            <p className="max-w-md rounded-2xl rounded-tl-sm bg-sunken px-4 py-3 text-sm leading-relaxed">{renderTemplate(template.body, { nome: sample?.name ?? 'cliente', empresa: snapshot.company.name })}</p>
            <p className="text-xs text-muted-foreground">{'Rodapé automático: "Responda SAIR para não receber mais."'}</p>
          </figure>
        )}

        <Panel title="Quem recebe" description={`${integer(plan.segmentSize)} no público · ${integer(blockedTotal)} ficam de fora`}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
              <p className="flex items-baseline gap-2">
                <span className="tabular font-display text-3xl font-bold">{integer(plan.eligible.length)}</span>
                <span className="text-sm text-muted-foreground">recebem</span>
              </p>
              <p className="flex items-baseline gap-2 text-sm">
                <span className="tabular text-lg font-semibold">{money(plan.costCents)}</span>
                <span className="text-muted-foreground">custo estimado {template ? `(${money(COST_PER_MESSAGE_CENTS[template.category])} cada)` : ''}</span>
                <ProvenanceBadge kind="estimate" compact />
              </p>
            </div>
            {plan.blocked.length > 0 && (
              <ul className="flex flex-col gap-1.5 text-sm" aria-label="Motivos de exclusão">
                {plan.blocked.map((b) => (
                  <li key={b.reason} className="flex items-start justify-between gap-3 border-t border-border pt-1.5">
                    <span className="flex flex-col">
                      <span>{BLOCK_META[b.reason].label}</span>
                      <span className="text-xs text-muted-foreground">{BLOCK_META[b.reason].hint}</span>
                    </span>
                    <Badge tone={b.reason === 'consent-unknown' ? 'warning' : 'neutral'}>{integer(b.count)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        {plan.movedByQuietHours && (
          <Callout tone="info" icon={<Moon aria-hidden="true" />} title="Horário de silêncio">
            O envio foi movido para {fmtDateTime(new Date(plan.sendAtMs).toISOString())}.
          </Callout>
        )}
        {plan.errors.map((e) => (
          <Callout key={e} tone="warning">
            {e}
          </Callout>
        ))}
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Marketing só vai para quem disse sim (consentimento não registrado nunca conta como sim). Limite de 1 mensagem de marketing por pessoa a cada {DEFAULT_RULES.frequencyDays} dias.
        </p>
      </div>
    </Dialog>
  )
}

/** LGPD: who asked to stop. Removing someone requires a new explicit opt-in from them. */
export function SuppressionPanel() {
  const state = useErp()
  const actions = useErpActions()
  const list = state.suppressionList ?? []
  const nameOf = (id: string | null) => state.customers.find((c) => c.id === id)?.name ?? 'Sem cadastro'
  return (
    <Panel title="Lista de bloqueio (LGPD)" description="Quem pediu para não receber mais. Vale para todas as campanhas, sempre.">
      {list.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Ban className="size-4" aria-hidden="true" />
          Ninguém bloqueado. Quem responder SAIR entra aqui na hora.
        </p>
      ) : (
        <ul className="flex flex-col">
          {list.map((x) => (
            <li key={x.phone} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-sm first:border-t-0">
              <span className="flex flex-col">
                <span className="font-medium">{nameOf(x.customerId)}</span>
                <span className="text-xs text-muted-foreground">
                  {x.source} · {fmtDateTime(x.at)}
                </span>
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (window.confirm('Só remova se a pessoa pediu para voltar a receber. Continuar?')) actions.unsuppressPhone(x.phone)
                }}
              >
                Remover
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
