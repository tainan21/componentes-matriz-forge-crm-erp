'use client'

import { Check, CreditCard, TicketPercent } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { COUPON_CODE_MAX, evaluatePlatformCoupon } from '@/domain/billing/coupons'
import { PLANS, PLAN_ORDER, type PlanId, formatPlanPrice, isPaidPlan } from '@/domain/billing/plans'
import { EASE } from '@matriz/tokens'
import { cn } from '@matriz/react-utils'
import { RequirementBadge, TextField } from '../fields'
import type { SceneProps } from './types'

export function PlanScene({ draft, errors, onChange, checkoutAvailable }: SceneProps & { checkoutAvailable: boolean }) {
  const paid = isPaidPlan(draft.planId)
  const code = draft.couponCode.trim()
  const couponFor = (id: PlanId) => (code && isPaidPlan(id) ? evaluatePlatformCoupon(code, id) : null)
  const current = couponFor(draft.planId)
  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-3" aria-describedby={errors.planId ? 'plan-error' : undefined}>
        <legend className="mb-3 flex items-center gap-2">
          <span className="text-sm font-medium">Plano</span>
          <RequirementBadge requirement="required" />
        </legend>
        <div className="grid gap-3 md:grid-cols-3">
          {PLAN_ORDER.map((id: PlanId, i) => {
            const plan = PLANS[id]
            const selected = draft.planId === id
            const coupon = couponFor(id)
            return (
              <motion.label
                key={id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 * i + 0.1, duration: 0.45, ease: EASE }}
                whileTap={{ scale: 0.98 }}
                data-glow={selected ? 'line' : undefined}
                className={cn(
                  'relative flex cursor-pointer flex-col gap-3 rounded-2xl border bg-card p-4 transition-[border-color,box-shadow,transform]',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                  selected ? 'mz-glow border-transparent shadow-none' : 'border-border hover:border-primary/40',
                )}
              >
                <input
                  type="radio"
                  name="planId"
                  value={id}
                  checked={selected}
                  onChange={() => onChange({ planId: id })}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-semibold tracking-tight">{plan.name}</span>
                  {selected && (
                    <motion.span
                      layoutId="plan-check"
                      className="flex size-6 items-center justify-center rounded-full border border-transparent bg-primary text-primary-foreground"
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      aria-hidden="true"
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  )}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums">{formatPlanPrice(coupon?.ok ? coupon.monthlyCents : plan.priceCents)}</span>
                  <span className="text-sm text-muted-foreground">/mês</span>
                  {coupon?.ok && (
                    <span className="text-sm text-muted-foreground line-through tabular-nums">
                      <span className="sr-only">Preço sem cupom: </span>
                      {formatPlanPrice(plan.priceCents)}
                    </span>
                  )}
                </span>
                {coupon?.ok && <span className="w-fit rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">{coupon.coupon.label}</span>}
                <span className="text-sm leading-relaxed text-muted-foreground">{plan.pitch}</span>
                <ul className="flex flex-col gap-1.5 border-t border-border pt-3">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm leading-relaxed">
                      <Check className="mt-1 size-3.5 shrink-0" strokeWidth={3} aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
              </motion.label>
            )
          })}
        </div>
        {errors.planId && (
          <p id="plan-error" className="text-sm font-medium text-destructive" role="alert">
            {errors.planId}
          </p>
        )}
      </fieldset>

      {paid && (
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-border-strong/50 p-4">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <TicketPercent className="size-4" aria-hidden="true" />
            Cupom da assinatura SeuMei
          </span>
          <TextField
            id="plan-coupon"
            label="Código do cupom"
            requirement="optional"
            value={draft.couponCode}
            onChange={(v) => onChange({ couponCode: v.toUpperCase() })}
            placeholder="Ex.: BEMVINDO20"
            maxLength={COUPON_CODE_MAX}
            autoComplete="off"
            error={errors.couponCode ?? (current && !current.ok ? current.reason : undefined)}
            hint={
              current?.ok
                ? `Aplicado: ${current.coupon.label}. Você paga ${formatPlanPrice(current.monthlyCents)}/mês${current.coupon.months > 1 ? ` por ${current.coupon.months} meses` : ' no primeiro mês'}.`
                : 'Vale só para a assinatura do SeuMei. Cupons da sua loja são outra coisa.'
            }
          />
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={paid ? 'paid' : 'free'}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="flex items-start gap-3 rounded-2xl bg-muted p-4"
        >
          <CreditCard className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="text-sm leading-relaxed">
            {!paid
              ? 'Sem cartão e sem cobrança. Ao concluir, seu sistema é ativado no Grátis.'
              : checkoutAvailable
                ? `Ao concluir, você segue para o pagamento. O ${PLANS[draft.planId].name} ativa assim que o pagamento for aprovado.`
                : `O pagamento online ainda não está disponível neste ambiente. Você entra no Grátis agora e o ${PLANS[draft.planId].name} fica pendente: ele só ativa com pagamento confirmado.`}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
