import { PLANS, type PlanId } from './plans'

/**
 * SeuMei platform coupons: discount on the SeuMei subscription only. Deliberately isolated from
 * store coupons (domain/store/cart.ts): different codes, different evaluator, no shared list, so
 * a store coupon can never discount the subscription and vice versa. Demonstrative until the Hub
 * validates codes server-side.
 */
export interface PlatformCoupon {
  code: string
  label: string
  percentOff: number
  /** Billing cycles the discount lasts. */
  months: number
  plans: PlanId[]
}

export const PLATFORM_COUPONS: PlatformCoupon[] = [
  { code: 'BEMVINDO20', label: '20% nos 3 primeiros meses', percentOff: 20, months: 3, plans: ['ESSENTIAL', 'PRO'] },
  { code: 'MEI50', label: '50% no primeiro mês', percentOff: 50, months: 1, plans: ['ESSENTIAL', 'PRO'] },
  { code: 'PRO30', label: '30% por 6 meses no Profissional', percentOff: 30, months: 6, plans: ['PRO'] },
]

export const COUPON_CODE_MAX = 24

export const normalizePlatformCode = (code: string) =>
  code
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, COUPON_CODE_MAX)

export type PlatformCouponResult =
  | { ok: true; coupon: PlatformCoupon; monthlyCents: number; discountCents: number }
  | { ok: false; reason: string }

export function evaluatePlatformCoupon(code: string, planId: PlanId, coupons: PlatformCoupon[] = PLATFORM_COUPONS): PlatformCouponResult {
  const normalized = normalizePlatformCode(code)
  if (!normalized) return { ok: false, reason: 'Digite um cupom.' }
  const coupon = coupons.find((c) => c.code === normalized)
  if (!coupon) return { ok: false, reason: 'Cupom não encontrado. Cupons da sua loja não valem para a assinatura.' }
  const price = PLANS[planId].priceCents
  if (price === 0) return { ok: false, reason: 'O plano Grátis não tem cobrança. Escolha um plano pago para usar o cupom.' }
  if (!coupon.plans.includes(planId)) return { ok: false, reason: `Este cupom vale só para ${coupon.plans.map((p) => PLANS[p].name).join(' ou ')}.` }
  const discountCents = Math.round((price * coupon.percentOff) / 100)
  return { ok: true, coupon, monthlyCents: price - discountCents, discountCents }
}
