'use client'

import { Search, ChevronRight, Compass, RotateCcw, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDeferredValue, useState } from 'react'
import { CAPABILITY_RULES, capabilityLabel } from '@/domain/experience/capabilities'
import { explainUnavailable } from '@/domain/modules/explain'
import { BUSINESS_TYPES, CURRENCIES, LANGUAGES, NICHES, OPERATION_MODES } from '@/domain/onboarding/copy'
import { PLANS, type PlanId } from '@/domain/billing/plans'
import { evaluatePlatformCoupon } from '@/domain/billing/coupons'
import { money, parseMoney, centsToInput } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import type { CompanySettings, OperationsSettings, Order, PaymentMethod } from '@/mocks/types'
import { LinkButton, useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/suite/experience'
import { Callout, ConfirmDialog, PageHeader, PageLayout, Panel, SaveBar } from '@matriz/blocks'
import { Badge, Button, Field, Input, Progress, Select, Switch } from '@matriz/primitives'
import { FULFILLMENT, PAYMENT_METHOD } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useUnsavedChangesGuard } from '@matriz/react-utils'
import { filterGroups, useSettingsGroups } from '@/screens/erp/settings/settings-shell'
import { PlanCheckout } from '@/screens/erp/settings/plan-checkout'

/* ====================================================================== */
/* Frame                                                                  */
/* ====================================================================== */

export { SETTINGS_AREAS } from '@/screens/erp/settings/areas'

/**
 * Header of every settings sub-page. The grouped area rail comes from app/erp/settings/layout.tsx
 * (SettingsShell), so pages never duplicate navigation. `active` is kept for call-site clarity.
 */
export function SettingsFrame({ title, description, actions, tabs, children }: { active: string; title: string; description: string; actions?: ReactNode; tabs?: ReactNode; children: ReactNode }) {
  return (
    <PageLayout>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        eyebrow={
          <div className="flex flex-col gap-3">
            <MzLink href="/erp/settings" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Configurações</MzLink>
            {tabs}
          </div>
        }
      />
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
    </PageLayout>
  )
}

/* ====================================================================== */
/* Hub                                                                    */
/* ====================================================================== */

export function SettingsHub() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const x = useExperience()
  const groups = useSettingsGroups()
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const visible = filterGroups(groups, deferred)
  const [resetting, setResetting] = useState(false)
  return (
    <PageLayout>
      <PageHeader
        title="Configurações"
        description="Tudo que você ajusta uma vez e deixa: empresa, pessoas, aparência e operação. O que é do dia a dia continua no menu."
        actions={
          <label className="relative flex w-full items-center sm:w-72">
            <span className="sr-only">Buscar nas configurações</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar: tema, CNPJ, impressora…"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        }
      />
      <div className="flex flex-col gap-8" data-stagger>
        {visible.map((g) => (
          <section key={g.id} aria-labelledby={`set-${g.id}`} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id={`set-${g.id}`} className="font-display text-lg font-bold tracking-tight">
                {g.label}
              </h2>
              <p className="text-sm text-muted-foreground">{g.description}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {g.areas.map((a) => (
                <li key={a.id}>
                  <MzLink href={a.href} data-surface="tile" className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-[border-color,transform,box-shadow] hover:border-foreground/30">
                    <span className="flex items-center justify-between">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-sunken text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground [&_svg]:size-[18px]">{a.icon}</span>
                      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-semibold">{a.label}</span>
                      <span className="text-sm leading-relaxed text-muted-foreground">{a.description}</span>
                    </span>
                    <span className="truncate border-t border-border pt-2.5 text-xs font-medium text-foreground/80">{a.status(state, x)}</span>
                  </MzLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {visible.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma configuração encontrada para “{deferred}”. Tente outra palavra, ou use ⌘K para buscar no ERP inteiro.</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Experiência" description="Início, tour e modo simples.">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">Página Início</p>
                <p className="text-sm text-muted-foreground">
                  {x.home.retired ? `Encerrada ${x.snapshot.experience.home.retiredBy === 'COMPLETION' ? 'ao concluir tudo' : 'por você'}.` : `Ativa · ${x.home.done}/${x.home.total} passos.`}
                </p>
              </div>
              <Button variant="secondary" size="sm" icon={<Sparkles aria-hidden="true" />} disabled={x.busy} onClick={() => x.setHomeRetired(!x.home.retired)}>
                {x.home.retired ? 'Reativar Início' : 'Encerrar Início'}
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">Tour guiado</p>
                <p className="text-sm text-muted-foreground">{x.snapshot.experience.training.status === 'COMPLETED' ? 'Concluído.' : x.snapshot.experience.training.status === 'SKIPPED' ? 'Pulado.' : 'Ainda não concluído.'}</p>
              </div>
              <Button variant="secondary" size="sm" icon={<Compass aria-hidden="true" />} onClick={x.startTour}>
                Refazer tour
              </Button>
            </div>
            <Switch
              checked={state.settings.simpleMode}
              onCheckedChange={(v) => {
                actions.updateSettings({ simpleMode: v }, v ? 'Ligou o modo simples' : 'Desligou o modo simples')
                undoToast(v ? 'Modo simples ligado' : 'Modo simples desligado')
              }}
              label="Modo simples"
              description="Esconde telas avançadas do menu. Tudo continua acessível pela busca."
            />
          </div>
        </Panel>
        <Panel title="Dados do protótipo">
          <div className="flex flex-col items-start gap-3">
            <Callout tone="simulation" title="Tudo aqui é demonstração" className="w-full">
              Pedidos, agenda, estoque e clientes são fictícios e ficam salvos só neste navegador.
            </Callout>
            <Button size="sm" variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={() => setResetting(true)}>
              Restaurar dados de exemplo
            </Button>
          </div>
        </Panel>
      </div>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title="Restaurar dados de exemplo?"
        consequences={['Tudo que você criou ou alterou no ERP volta ao estado inicial.', 'Onboarding, Início e preferências de aparência não mudam.']}
        confirmLabel="Restaurar"
        onConfirm={() => {
          actions.reset()
          setResetting(false)
          undoToast('Dados de exemplo restaurados')
        }}
      />
    </PageLayout>
  )
}

/* ====================================================================== */
/* Empresa                                                                */
/* ====================================================================== */

export function SettingsGeneral() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { snapshot } = useExperience()
  const [fiscal, setFiscal] = useState(state.settings.fiscal)
  const dirty = JSON.stringify(fiscal) !== JSON.stringify(state.settings.fiscal)
  useUnsavedChangesGuard(dirty)
  const loc = snapshot.setup.localization
  const docOk = fiscal.document.replace(/\D/g, '').length === 14
  return (
    <SettingsFrame active="general" title="Empresa" description="Dados que aparecem em comandas, recibos e documentos.">
      <Panel title="Identificação">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome fantasia" hint="Definido no onboarding.">
            <Input value={snapshot.company.name} disabled />
          </Field>
          <Field label="Razão social">
            <Input value={fiscal.legalName} onChange={(e) => setFiscal((f) => ({ ...f, legalName: e.target.value }))} />
          </Field>
          <Field label="CNPJ" error={fiscal.document && !docOk ? 'O CNPJ tem 14 dígitos.' : undefined}>
            <Input value={fiscal.document} onChange={(e) => setFiscal((f) => ({ ...f, document: e.target.value }))} inputMode="numeric" />
          </Field>
          <Field label="Inscrição estadual" optional>
            <Input value={fiscal.stateRegistration} onChange={(e) => setFiscal((f) => ({ ...f, stateRegistration: e.target.value }))} />
          </Field>
        </div>
      </Panel>
      <Panel title="Localização" description="Vem do onboarding e define formato de datas, moeda e fuso.">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          {[
            ['Cidade', loc.city ?? 'Não informada'],
            ['Idioma', LANGUAGES[loc.language].label],
            ['Moeda', CURRENCIES[loc.currency]],
            ['Fuso', loc.timezone],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <SaveBar
        dirty={dirty}
        onDiscard={() => setFiscal(state.settings.fiscal)}
        onSave={() => {
          if (fiscal.document && !docOk) return
          actions.updateSettings({ fiscal }, 'Atualizou dados da empresa')
          undoToast('Dados da empresa salvos')
        }}
      />
    </SettingsFrame>
  )
}

/* ====================================================================== */
/* Negócio                                                                */
/* ====================================================================== */

export function SettingsBusiness() {
  const { snapshot, experience } = useExperience()
  const setup = snapshot.setup
  const off = CAPABILITY_RULES.map((r) => ({ c: r.capability, why: experience.whyUnavailable(r.capability) })).filter((r) => r.why)
  return (
    <SettingsFrame active="business" title="Negócio" description="O perfil escolhido no onboarding decide o que o ERP mostra. Recomendações nunca apagam suas escolhas.">
      <Panel title="Perfil">
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Tipo</dt>
            <dd className="font-medium">{setup.businessType ? BUSINESS_TYPES[setup.businessType].label : 'Não definido'}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Nicho</dt>
            <dd className="font-medium">{setup.businessNiche ? NICHES[setup.businessNiche] : 'Sem nicho'}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Como atende</dt>
            <dd className="flex flex-wrap gap-1.5">{setup.operationModes.length ? setup.operationModes.map((m) => <Badge key={m}>{OPERATION_MODES[m].label}</Badge>) : 'Não informado'}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Trocar tipo ou canais muda o contrato do onboarding e fica no Hub SeuMei. Aqui você vê o efeito no ERP; módulos podem ser ligados e desligados em Módulos.</p>
      </Panel>
      <Panel title="Funções ativas" description="Derivadas de módulos + perfil. Menu, busca, dashboard e tour usam esta mesma lista.">
        <ul className="flex flex-wrap gap-2">
          {[...experience.capabilities].map((c) => (
            <li key={c}>
              <Badge tone="success">{capabilityLabel(c)}</Badge>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Fora da sua configuração" description="Por que cada função não aparece. Nada aqui apaga dados.">
        <ul className="divide-y divide-border text-sm">
          {off.map(({ c, why }) => (
            <li key={c} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="font-medium">{capabilityLabel(c)}</span>
              <span className="text-muted-foreground">{why ? explainUnavailable(why, capabilityLabel(c)).short : null}</span>
            </li>
          ))}
        </ul>
        {off.length === 0 && <p className="text-sm text-muted-foreground">Todas as funções estão disponíveis.</p>}
      </Panel>
    </SettingsFrame>
  )
}

/* ====================================================================== */
/* Operação                                                               */
/* ====================================================================== */

export function SettingsOperations() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { experience } = useExperience()
  const [draft, setDraft] = useState<CompanySettings['defaults']>(state.settings.defaults)
  const [ops, setOps] = useState<OperationsSettings>(state.operations)
  const [minOrder, setMinOrder] = useState(centsToInput(state.operations.deliveryMinOrderCents))
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.settings.defaults) || JSON.stringify(ops) !== JSON.stringify(state.operations) || parseMoney(minOrder) !== state.operations.deliveryMinOrderCents
  useUnsavedChangesGuard(dirty)
  const set = <K extends keyof CompanySettings['defaults']>(k: K, v: CompanySettings['defaults'][K]) => setDraft((d) => ({ ...d, [k]: v }))
  const fulfillments = (['pickup', 'dine_in', 'delivery'] as const).filter((f) => (f === 'delivery' ? experience.has('fulfillment.delivery') : f === 'dine_in' ? experience.has('dining.tables') || experience.has('food.kitchen') : experience.has('fulfillment.pickup')))
  const hasSales = experience.has('sales.orders')
  return (
    <SettingsFrame active="operations" title="Operação" description="Como o dia a dia funciona. Só aparecem regras das áreas que você usa.">
      {hasSales && (
        <Panel title="Vendas" description="O que já vem marcado no balcão.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Forma de pagamento padrão">
              <Select value={draft.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value as PaymentMethod)} options={['pix', 'card', 'cash', 'voucher'].map((m) => ({ value: m, label: PAYMENT_METHOD[m] }))} />
            </Field>
            {fulfillments.length > 0 && (
              <Field label="Tipo de entrega padrão">
                <Select value={fulfillments.includes(draft.fulfillment) ? draft.fulfillment : fulfillments[0]} onChange={(e) => set('fulfillment', e.target.value as Order['fulfillment'])} options={fulfillments.map((f) => ({ value: f, label: FULFILLMENT[f] }))} />
              </Field>
            )}
          </div>
          <div className="mt-5 flex flex-col gap-4">
            {experience.has('finance.cash-register') && <Switch checked={draft.requireCashSession} onCheckedChange={(v) => set('requireCashSession', v)} label="Exigir caixa aberto para vender em dinheiro" description="Evita venda em dinheiro sem turno, o que quebra o fechamento." />}
            {experience.has('stock.inventory') && <Switch checked={draft.lowStockNotifications} onCheckedChange={(v) => set('lowStockNotifications', v)} label="Notificar quando um item ficar abaixo do mínimo" />}
          </div>
        </Panel>
      )}
      {experience.has('food.kitchen') && (
        <Panel title="Cozinha">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Alerta de atraso" hint="Ticket fica vermelho depois disso.">
              <Input type="number" min={3} max={90} value={draft.kitchenAlertMinutes} onChange={(e) => set('kitchenAlertMinutes', Math.max(3, Number(e.target.value) || 3))} suffix="min" />
            </Field>
          </div>
          <div className="mt-5">
            <Switch checked={draft.autoPrintComanda} onCheckedChange={(v) => set('autoPrintComanda', v)} label="Abrir comanda para impressão ao enviar à cozinha" />
          </div>
        </Panel>
      )}
      {experience.has('services.appointments') && (
        <Panel title="Agenda" description="Regras usadas ao marcar e remarcar.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Intervalo padrão de novos serviços" hint="Cada serviço pode ter o seu.">
              <Input type="number" min={0} max={120} value={ops.appointmentBufferMin} onChange={(e) => setOps((o) => ({ ...o, appointmentBufferMin: Math.max(0, Number(e.target.value) || 0) }))} suffix="min" />
            </Field>
          </div>
          <div className="mt-5">
            <Switch checked={ops.allowDoubleBooking} onCheckedChange={(v) => setOps((o) => ({ ...o, allowDoubleBooking: v }))} label="Permitir encaixe no mesmo horário" description="Desligado, o ERP impede dois atendimentos simultâneos do mesmo profissional." />
          </div>
        </Panel>
      )}
      {experience.has('dining.reservations') && (
        <Panel title="Salão e reservas">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Duração padrão de uma reserva" hint="Usada para evitar reserva dupla na mesma mesa.">
              <Input type="number" min={30} max={300} step={15} value={ops.reservationDurationMin} onChange={(e) => setOps((o) => ({ ...o, reservationDurationMin: Math.max(30, Number(e.target.value) || 30) }))} suffix="min" />
            </Field>
          </div>
        </Panel>
      )}
      {experience.has('fulfillment.delivery') && (
        <Panel title="Delivery" description="Regiões, taxas e entregadores ficam em Delivery.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Pedido mínimo para entrega" error={parseMoney(minOrder) === null ? 'Valor inválido' : undefined}>
              <Input value={minOrder} onChange={(e) => setMinOrder(e.target.value)} prefix="R$" inputMode="decimal" />
            </Field>
          </div>
          <LinkButton href="/erp/delivery?tab=zones" variant="ghost" className="mt-3">
            Gerenciar regiões e taxas
          </LinkButton>
        </Panel>
      )}
      {!hasSales && !experience.has('services.appointments') && <Callout tone="info">Sua configuração não tem áreas operacionais com regras ajustáveis.</Callout>}
      <SaveBar
        dirty={dirty}
        onDiscard={() => {
          setDraft(state.settings.defaults)
          setOps(state.operations)
          setMinOrder(centsToInput(state.operations.deliveryMinOrderCents))
        }}
        onSave={() => {
          const cents = parseMoney(minOrder)
          if (cents === null) return
          actions.updateSettings({ defaults: draft }, 'Atualizou padrões de operação')
          actions.updateOperations({ ...ops, deliveryMinOrderCents: cents })
          undoToast('Regras de operação salvas')
        }}
      />
    </SettingsFrame>
  )
}

/* ====================================================================== */
/* Plano                                                                  */
/* ====================================================================== */

function PlatformCouponNote({ code, planId }: { code: string | null; planId: PlanId }) {
  if (!code) return null
  const result = evaluatePlatformCoupon(code, planId)
  return (
    <Callout tone={result.ok ? 'success' : 'warning'} title={`Cupom SeuMei ${code}`}>
      {result.ok
        ? `${result.coupon.label} no ${PLANS[planId].name}: ${money(result.monthlyCents)}/mês enquanto valer. Aplicado só à assinatura, nunca aos pedidos da loja.`
        : `Registrado no onboarding, mas não vale para o plano atual. ${result.reason}`}
    </Callout>
  )
}

export function SettingsBilling() {
  const state = useErp()
  const { snapshot } = useExperience()
  const plan = PLANS[snapshot.activation.effectivePlanId]
  const usage = [
    { label: 'Produtos ativos', used: state.products.filter((p) => p.status === 'active').length, limit: plan.limits.products },
    { label: 'Pessoas na equipe', used: state.members.filter((m) => m.status !== 'suspended').length, limit: plan.limits.users },
  ]
  return (
    <SettingsFrame active="billing" title="Plano" description="Limites do plano atual e quanto você já usa.">
      <Panel title={`Plano ${plan.name}`} description={plan.pitch} actions={<Badge tone="brand">{plan.priceCents ? `${money(plan.priceCents)}/mês` : 'Grátis'}</Badge>}>
        <ul className="grid gap-5 sm:grid-cols-2">
          {usage.map((u) => {
            const over = u.limit !== null && u.used > u.limit
            return (
              <li key={u.label} className="flex flex-col gap-2">
                <span className="flex items-center justify-between text-sm">
                  <span className="font-medium">{u.label}</span>
                  <span className={cn('tabular', over && 'font-semibold text-destructive')}>
                    {u.used} {u.limit === null ? '· ilimitado' : `de ${u.limit}`}
                  </span>
                </span>
                {u.limit !== null && <Progress value={Math.min(100, (u.used / u.limit) * 100)} label={u.label} />}
                {over && <span className="text-xs text-destructive">Acima do limite — no sistema real, novos cadastros seriam bloqueados até trocar de plano.</span>}
              </li>
            )
          })}
        </ul>
        <ul className="mt-5 grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
          {plan.features.map((f) => (
            <li key={f}>· {f}</li>
          ))}
        </ul>
      </Panel>
      <PlatformCouponNote code={snapshot.activation.couponCode ?? null} planId={snapshot.activation.selectedPlanId ?? snapshot.activation.effectivePlanId} />
      <PlanCheckout currentPlanId={snapshot.activation.effectivePlanId} canManage={Boolean(snapshot.activation.customerId)} />
    </SettingsFrame>
  )
}
