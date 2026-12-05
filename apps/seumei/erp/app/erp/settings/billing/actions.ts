'use server'

import { PlanIdSchema } from '@/domain/billing/plans'
import { trustedOrigin } from '@/domain/billing/origin'
import { createBillingPortal, createStripeProvider, stripeConfigured } from '@/domain/billing/stripe'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'

export type CheckoutResult = { ok: true; url: string } | { ok: false; error: string }

export async function startCheckout(rawPlanId: string): Promise<CheckoutResult> {
  const parsed = PlanIdSchema.safeParse(rawPlanId)
  if (!parsed.success) return { ok: false, error: 'Plano inválido.' }

  const company = await getCompanyContext().catch(() => null)
  if (!company) return { ok: false, error: 'Sessão expirada. Entre novamente.' }

  try {
    const provider = createStripeProvider(await trustedOrigin())
    if (!provider.available) return { ok: false, error: 'Pagamentos ainda não conectados. Assim que o Stripe for ligado, este botão abre o checkout.' }
    const { checkoutUrl } = await provider.createCheckout({ companyId: company.companyId, planId: parsed.data })
    return { ok: true, url: checkoutUrl }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Falha ao abrir o checkout.' }
  }
}

export async function openBillingPortal(): Promise<CheckoutResult> {
  const company = await getCompanyContext().catch(() => null)
  if (!company) return { ok: false, error: 'Sessão expirada. Entre novamente.' }
  if (!stripeConfigured()) return { ok: false, error: 'Pagamentos ainda não conectados.' }

  const customerId = repository.load(company.companyId)?.activation.customerId
  if (!customerId) return { ok: false, error: 'Assine um plano pago para gerenciar a assinatura.' }

  try {
    return { ok: true, url: await createBillingPortal(await trustedOrigin(), customerId) }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Falha ao abrir o portal.' }
  }
}
