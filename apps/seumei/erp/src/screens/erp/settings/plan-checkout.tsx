'use client'

import { Check, ExternalLink } from 'lucide-react'
import { useState, useTransition } from 'react'
import { openBillingPortal, startCheckout } from '../../../../app/erp/settings/billing/actions'
import { PLAN_ORDER, PLANS, type PlanId, formatPlanPrice } from '@/domain/billing/plans'
import { Callout } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

function go(url: string) {
  if (window.self !== window.top) window.open(url, '_blank', 'noopener')
  else window.location.assign(url)
}

export function PlanCheckout({ currentPlanId, canManage = false }: { currentPlanId: PlanId; canManage?: boolean }) {
  const [pending, start] = useTransition()
  const [target, setTarget] = useState<PlanId | 'portal' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = (key: PlanId | 'portal', action: () => ReturnType<typeof startCheckout>) => {
    setTarget(key)
    setError(null)
    start(async () => {
      const res = await action()
      if (res.ok) go(res.url)
      else setError(res.error)
    })
  }

  return (
    <section aria-labelledby="plans-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="plans-title" className="text-lg font-semibold text-foreground">Trocar de plano</h2>
        {canManage ? (
          <Button
            variant="secondary"
            size="sm"
            iconRight={<ExternalLink className="size-4" aria-hidden="true" />}
            loading={pending && target === 'portal'}
            disabled={pending}
            onClick={() => run('portal', openBillingPortal)}
          >
            Gerenciar assinatura
          </Button>
        ) : null}
      </div>
      {error ? <Callout tone="warning" title="Não foi possível continuar">{error}</Callout> : null}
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
              <Button
                variant={featured ? 'primary' : 'secondary'}
                disabled={current || !plan.priceCents || pending}
                loading={pending && target === id}
                onClick={() => run(id, () => startCheckout(id))}
              >
                {current ? 'Plano atual' : plan.priceCents ? `Assinar ${plan.name}` : 'Incluído'}
              </Button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Pagamento processado pelo Stripe. Em modo de teste, use o cartão 4242 4242 4242 4242, qualquer data futura e qualquer CVC.
      </p>
    </section>
  )
}
