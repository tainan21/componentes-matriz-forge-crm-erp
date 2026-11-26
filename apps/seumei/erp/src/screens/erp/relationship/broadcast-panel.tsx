'use client'

import { Ban, CheckCircle2, Circle, Moon, Send, ShieldCheck, Smartphone } from 'lucide-react'
import { useMemo, useState } from 'react'
import { messageTemplatesFromErp, recipientsFromErp, suppressedPhones } from '@/adapters/erp-crm-port'
import { approvedTemplates, TEMPLATE_CATEGORY_META, WHATSAPP_LIMITS } from '@/domain/messaging/templates'
import { BLOCK_META, broadcastTotals, COST_PER_MESSAGE_CENTS, DEFAULT_RULES, EMPTY_SEGMENT, planBroadcast, rehearseBroadcast, type SegmentRule } from '@/domain/relationship/broadcast'
import { fmtDateTime, integer, money } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Campaign, CustomerStage } from '@/mocks/types'
import { useExperience } from '@/screens/suite/experience'
import { Callout, Dialog, Panel, PhoneMessagePreview, useToast } from '@matriz/blocks'
import { Badge, Button, Checkbox, Field, Input, Select } from '@matriz/primitives'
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
  const nowMs = useNow()
  const scheduledAtMs = when ? Date.parse(when) : null
  const plan = planBroadcast({ recipients, rule, template, suppressed: suppressedPhones(state), nowMs, scheduledAtMs })
  const blockedTotal = plan.blocked.reduce((a, b) => a + b.count, 0)
  const [selfTestSent, setSelfTestSent] = useState(false)
  const [costConfirmed, setCostConfirmed] = useState(false)
  const rehearsal = rehearseBroadcast({ plan, template, vars: (r) => ({ nome: r.name, empresa: snapshot.company.name }), selfTestSent, costConfirmed })
  const pending = rehearsal.checklist.filter((c) => !c.done).length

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
            disabled={!rehearsal.ready}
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
            {rehearsal.ready ? `Disparar para ${integer(plan.eligible.length)}` : `Falta${pending > 1 ? 'm' : ''} ${pending} item(ns) do ensaio`}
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

        {rehearsal.samples.length > 0 && (
          <section aria-labelledby="rehearsal-title" className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 id="rehearsal-title" className="font-display text-base font-semibold">
                Ensaio do disparo
              </h3>
              <p className="text-xs text-muted-foreground">Exatamente o que {rehearsal.samples.length} clientes reais vão receber, com o rodapé de SAIR.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {rehearsal.samples.map((s) => (
                <PhoneMessagePreview key={s.recipientId} recipient={s.name.split(' ')[0]} sender={snapshot.company.name} text={s.text} chars={s.chars} limit={WHATSAPP_LIMITS.bodyChars} missing={s.missing} />
              ))}
            </div>
          </section>
        )}
        {rehearsal.alerts
          .filter((a) => a.id !== 'quiet')
          .map((a) => (
            <Callout key={a.id} tone={a.tone}>
              {a.text}
            </Callout>
          ))}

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
        <Panel
          title="Checklist antes de disparar"
          description="O botão Disparar só libera com tudo marcado."
          actions={
            <Button
              size="sm"
              variant="secondary"
              icon={<Smartphone aria-hidden="true" />}
              disabled={!template || selfTestSent}
              onClick={() => {
                setSelfTestSent(true)
                toast({ title: 'Teste enviado para o seu WhatsApp', description: 'Confira no celular como a mensagem chegou.', tone: 'success' })
              }}
            >
              {selfTestSent ? 'Teste enviado' : 'Enviar para mim primeiro'}
            </Button>
          }
        >
          <ul className="flex flex-col gap-2 text-sm" aria-label="Checklist do disparo">
            {rehearsal.checklist.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                {c.done ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" /> : <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                <span className={c.done ? '' : 'text-muted-foreground'}>
                  {c.label}
                  <span className="sr-only">{c.done ? ' (feito)' : ' (pendente)'}</span>
                </span>
                {c.id === 'cost' && !c.done && <Checkbox className="ml-auto" label={`Confirmo ${money(plan.costCents)}`} checked={costConfirmed} onCheckedChange={setCostConfirmed} />}
              </li>
            ))}
          </ul>
        </Panel>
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
