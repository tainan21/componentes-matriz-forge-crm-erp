'use client'

import { Check, Loader2 } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { startCheckout } from '../../../../app/erp/settings/billing/actions'
import { PLAN_ORDER, PLANS, type PlanId, formatPlanPrice } from '@/domain/billing/plans'
import { Callout } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

export function PlanCheckout({ currentPlanId }: { currentPlanId: PlanId }) {
  const params = useSearchParams()
  const status = params.get('checkout')
  const [pending, start] = useTransition()
  const [target, setTarget] = useState<PlanId | null>(null)
  const [error, setError] = useState<string | null>(null)

  const choose = (planId: PlanId) => {
    setTarget(planId)
    setError(null)
    start(async () => {
      const res = await startCheckout(planId)
      if (!res.ok) {
        setError(res.error)
        return
      }
      if (window.self !== window.top) window.open(res.url, '_blank', 'noopener')
      else window.location.assign(res.url)
    })
  }

  return (
    <section aria-labelledby="plans-title" className="flex flex-col gap-4">
      <h2 id="plans-title" className="text-lg font-semibold text-foreground">Trocar de plano</h2>
      {status === 'success' ? <Callout tone="success" title="Pagamento recebido">Seu plano é atualizado assim que o Stripe confirmar a assinatura.</Callout> : null}
      {status === 'cancelled' ? <Callout tone="info" title="Checkout cancelado">Nada foi cobrado.</Callout> : null}
      {error ? <Callout tone="warning" title="Não foi possível abrir o checkout">{error}</Callout> : null}
      <ul className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id]
          const current = id === currentPlanId
          const featured = id === 'ESSENTIAL'
          return (
            <li key={id} className={cn('relative flex flex-col gap-4 rounded-2xl border bg-card p-5', featured ? 'border-primary shadow-lg shadow-primary/10' : 'border-border')}>
              <header className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{plan.name}</span>
                {current ? <Badge tone="brand">Atual</Badge> : featured ? <Badge tone="neutral">Mais escolhido</Badge> : null}
              </header>
              <p className="text-3xl font-semibold tabular-nums text-foreground">{plan.priceCents ? formatPlanPrice(plan.priceCents) : 'Grátis'}<span className="text-sm font-normal text-muted-foreground">{plan.priceCents ? '/mês' : ''}</span></p>
              <p className="text-sm text-muted-foreground">{plan.pitch}</p>
              <ul className="flex flex-1 flex-col gap-2 text-sm">
                {plan.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{f}</li>)}
              </ul>
              <Button variant={featured ? 'primary' : 'secondary'} disabled={current || !plan.priceCents || pending} onClick={() => choose(id)}>
                {pending && target === id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {current ? 'Plano atual' : plan.priceCents ? `Assinar ${plan.name}` : 'Incluído'}
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
