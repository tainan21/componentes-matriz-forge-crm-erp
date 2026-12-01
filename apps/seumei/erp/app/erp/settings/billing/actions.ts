'use server'

import { headers } from 'next/headers'
import { PlanIdSchema } from '@/domain/billing/plans'
import { createStripeProvider } from '@/domain/billing/stripe'
import { getCompanyContext } from '@/domain/onboarding/session'

export type CheckoutResult = { ok: true; url: string } | { ok: false; error: string }

export async function startCheckout(rawPlanId: string): Promise<CheckoutResult> {
  const parsed = PlanIdSchema.safeParse(rawPlanId)
  if (!parsed.success) return { ok: false, error: 'Plano inválido.' }

  const company = await getCompanyContext().catch(() => null)
  if (!company) return { ok: false, error: 'Sessão expirada. Entre novamente.' }

  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host')}`
  const provider = createStripeProvider(origin)
  if (!provider.available) return { ok: false, error: 'Pagamentos ainda não conectados. Assim que o Stripe for ligado, este botão abre o checkout.' }

  try {
    const { checkoutUrl } = await provider.createCheckout({ companyId: company.companyId, planId: parsed.data })
    return { ok: true, url: checkoutUrl }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Falha ao abrir o checkout.' }
  }
}
