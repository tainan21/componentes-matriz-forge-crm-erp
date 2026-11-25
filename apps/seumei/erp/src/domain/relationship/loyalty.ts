/**
 * Segmentation and loyalty (feature `loyalty` of the relationship module). Pure.
 *
 * Segments are RFM-style (recency × frequency × value) and are only a reading of orders: they
 * never send anything. Loyalty points are computed from real (non-simulated) orders under the
 * company's rule, so changing the rule recomputes everything — no stored balance to drift.
 * Store coupons stay in the storefront; SeuMei subscription coupons live in billing.
 */

export type SegmentId = 'champions' | 'loyal' | 'new' | 'at_risk' | 'lost' | 'occasional'

export const SEGMENTS: Record<SegmentId, { label: string; description: string; action: string }> = {
  champions: { label: 'Campeões', description: 'Compram muito, sempre e há pouco tempo.', action: 'Agradeça e convide para o clube.' },
  loyal: { label: 'Fiéis', description: 'Voltam com frequência.', action: 'Ofereça um benefício de recorrência.' },
  new: { label: 'Novos', description: 'Primeira compra nos últimos 30 dias.', action: 'Uma mensagem de boas-vindas ajuda a voltar.' },
  at_risk: { label: 'Em risco', description: 'Eram frequentes e sumiram há algumas semanas.', action: 'Vale um convite de retorno.' },
  lost: { label: 'Sumidos', description: 'Sem compras há mais de 90 dias.', action: 'Campanha de reconquista, se houver consentimento.' },
  occasional: { label: 'Ocasionais', description: 'Compram de vez em quando.', action: 'Mostre novidades e combos.' },
}

export const SEGMENT_ORDER: SegmentId[] = ['champions', 'loyal', 'new', 'at_risk', 'occasional', 'lost']

export interface CustomerStats {
  id: string
  orderCount: number
  totalCents: number
  lastOrderAt: string | null
  firstOrderAt?: string | null
}

const DAY = 86_400_000

export function segmentOf(c: CustomerStats, now: number): SegmentId | null {
  if (c.orderCount === 0 || !c.lastOrderAt) return null
  const recency = (now - Date.parse(c.lastOrderAt)) / DAY
  const first = c.firstOrderAt ? (now - Date.parse(c.firstOrderAt)) / DAY : Infinity
  if (recency > 90) return 'lost'
  if (c.orderCount === 1 && first <= 30) return 'new'
  if (c.orderCount >= 6 && recency <= 21 && c.totalCents >= 30_000) return 'champions'
  if (c.orderCount >= 4 && recency <= 30) return 'loyal'
  if (c.orderCount >= 3 && recency > 30) return 'at_risk'
  return 'occasional'
}

export interface LoyaltyProgram {
  enabled: boolean
  /** Points earned per R$ 1,00 spent. */
  pointsPerReal: number
  /** Points needed to redeem the reward. */
  rewardAt: number
  rewardLabel: string
  /** Points expire this many days after the purchase that earned them (0 = never). */
  expiryDays: number
}

export const DEFAULT_LOYALTY: LoyaltyProgram = { enabled: false, pointsPerReal: 1, rewardAt: 300, rewardLabel: 'Um café coado por conta da casa', expiryDays: 180 }

export function sanitizeLoyalty(raw: Partial<LoyaltyProgram> | null | undefined): LoyaltyProgram {
  const r = raw ?? {}
  const num = (v: unknown, d: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d)
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_LOYALTY.enabled,
    pointsPerReal: num(r.pointsPerReal, DEFAULT_LOYALTY.pointsPerReal, 0.1, 20),
    rewardAt: Math.round(num(r.rewardAt, DEFAULT_LOYALTY.rewardAt, 10, 100_000)),
    rewardLabel: (typeof r.rewardLabel === 'string' ? r.rewardLabel.trim().slice(0, 80) : '') || DEFAULT_LOYALTY.rewardLabel,
    expiryDays: Math.round(num(r.expiryDays, DEFAULT_LOYALTY.expiryDays, 0, 3650)),
  }
}

export interface PointsOrder {
  customerId: string | null
  createdAt: string
  totalCents: number
  simulated: boolean
  canceled: boolean
}

/** Valid points per customer under the program (expired purchases excluded). */
export function pointsByCustomer(orders: PointsOrder[], program: LoyaltyProgram, now: number): Map<string, number> {
  const out = new Map<string, number>()
  if (!program.enabled) return out
  for (const o of orders) {
    if (!o.customerId || o.simulated || o.canceled || o.totalCents <= 0) continue
    if (program.expiryDays > 0 && now - Date.parse(o.createdAt) > program.expiryDays * DAY) continue
    out.set(o.customerId, (out.get(o.customerId) ?? 0) + Math.floor((o.totalCents / 100) * program.pointsPerReal))
  }
  return out
}
