import { z } from 'zod'

export const PlanIdSchema = z.enum(['FREE', 'ESSENTIAL', 'PRO'])
export type PlanId = z.infer<typeof PlanIdSchema>

export interface PlanDefinition {
  id: PlanId
  name: string
  priceCents: number
  interval: 'month'
  pitch: string
  features: string[]
  /** Hard limits enforced by entitlement checks. `null` means unlimited. */
  limits: { products: number | null; users: number | null; storeCustomDomain: boolean }
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  FREE: {
    id: 'FREE',
    name: 'Grátis',
    priceCents: 0,
    interval: 'month',
    pitch: 'Para começar a organizar o negócio.',
    features: ['Módulos escolhidos no onboarding', 'Loja em seumei.com.br', 'Até 30 produtos', '1 pessoa'],
    limits: { products: 30, users: 1, storeCustomDomain: false },
  },
  ESSENTIAL: {
    id: 'ESSENTIAL',
    name: 'Essencial',
    priceCents: 9900,
    interval: 'month',
    pitch: 'Para quem já vende todo dia.',
    features: ['Tudo do Grátis', 'Produtos ilimitados', 'Até 5 pessoas', 'Subdomínio da loja'],
    limits: { products: null, users: 5, storeCustomDomain: false },
  },
  PRO: {
    id: 'PRO',
    name: 'Profissional',
    priceCents: 19900,
    interval: 'month',
    pitch: 'Para operações com equipe e mais canais.',
    features: ['Tudo do Essencial', 'Pessoas ilimitadas', 'Domínio próprio da loja', 'Suporte prioritário'],
    limits: { products: null, users: null, storeCustomDomain: true },
  },
}

export const PLAN_ORDER: PlanId[] = ['FREE', 'ESSENTIAL', 'PRO']

export function isPaidPlan(id: PlanId): boolean {
  return PLANS[id].priceCents > 0
}

export function formatPlanPrice(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(cents / 100)
}

/**
 * Payment provider port. Kept provider-agnostic so Stripe (or another PSP) plugs in
 * without touching the onboarding domain.
 */
export interface BillingProvider {
  id: string
  available: boolean
  createCheckout(input: { companyId: string; planId: PlanId }): Promise<{ checkoutUrl: string; reference: string }>
}

/** Active adapter when no PSP is configured: checkout is honestly unavailable. */
export const unavailableBillingProvider: BillingProvider = {
  id: 'none',
  available: false,
  async createCheckout() {
    throw new Error('Nenhum provedor de pagamento configurado.')
  },
}
