/**
 * Gestão de pessoas (module `people`, opt-in). Management preview only: no taxes, charges or
 * labor-law calculations — the screen always says so. Pure, in cents.
 */

import type { Member, Order, RoleId } from '@/mocks/types'

export interface Compensation {
  memberId: string
  /** Monthly base pay (salary or pró-labore), demonstrative. */
  baseCents: number
  /** Share of the member's own sales, 0..0.2. */
  commissionRate: number
  benefits: { id: string; label: string; cents: number }[]
}

export interface Advance {
  id: string
  memberId: string
  cents: number
  at: string
  note: string
  /** Discounted in a payroll already (kept for history). */
  settled: boolean
}

export interface PeopleData {
  compensation: Compensation[]
  advances: Advance[]
}

const BASE_BY_ROLE: Record<RoleId, number> = { owner: 500_000, manager: 360_000, cashier: 210_000, kitchen: 240_000, stock: 220_000, attendant: 200_000 }
const COMMISSION_BY_ROLE: Partial<Record<RoleId, number>> = { cashier: 0.02, attendant: 0.03 }

/** Example values per role when the company has not filled anything yet (clearly demonstrative). */
export function defaultCompensation(member: Pick<Member, 'id' | 'role'>): Compensation {
  return {
    memberId: member.id,
    baseCents: BASE_BY_ROLE[member.role],
    commissionRate: COMMISSION_BY_ROLE[member.role] ?? 0,
    benefits: member.role === 'owner' ? [] : [{ id: 'vt', label: 'Vale-transporte', cents: 22_000 }, { id: 'va', label: 'Vale-alimentação', cents: 45_000 }],
  }
}

export function compensationOf(data: PeopleData | undefined, member: Pick<Member, 'id' | 'role'>): Compensation {
  return data?.compensation.find((c) => c.memberId === member.id) ?? defaultCompensation(member)
}

export const clampRate = (r: number) => Math.min(0.2, Math.max(0, Number.isFinite(r) ? r : 0))

/** Who sold: the actor of the first timeline entry (order creation). Simulated and canceled orders never count. */
export function salesByMember(orders: Pick<Order, 'simulated' | 'status' | 'createdAt' | 'timeline' | 'items' | 'discountCents'>[], inMonth: (iso: string) => boolean): Map<string, number> {
  const out = new Map<string, number>()
  for (const o of orders) {
    if (o.simulated || o.status === 'canceled' || !inMonth(o.createdAt)) continue
    const seller = o.timeline[0]?.actorId
    if (!seller) continue
    const total = o.items.reduce((a, it) => a + it.unitPriceCents * it.quantity, 0) - o.discountCents
    out.set(seller, (out.get(seller) ?? 0) + total)
  }
  return out
}

export interface PayrollLine {
  memberId: string
  base: number
  sales: number
  commission: number
  benefits: number
  advances: number
  /** base + commission + benefits − advances (management estimate, before taxes and charges). */
  net: number
}

export function payrollPreview(members: Pick<Member, 'id' | 'role' | 'status'>[], data: PeopleData | undefined, sales: Map<string, number>, inMonth: (iso: string) => boolean): { lines: PayrollLine[]; total: number } {
  const lines = members
    .filter((m) => m.status === 'active')
    .map((m) => {
      const c = compensationOf(data, m)
      const s = sales.get(m.id) ?? 0
      const commission = Math.round(s * clampRate(c.commissionRate))
      const benefits = c.benefits.reduce((a, b) => a + Math.max(0, b.cents), 0)
      const advances = (data?.advances ?? []).filter((a) => a.memberId === m.id && !a.settled && inMonth(a.at)).reduce((a, x) => a + x.cents, 0)
      return { memberId: m.id, base: c.baseCents, sales: s, commission, benefits, advances, net: c.baseCents + commission + benefits - advances }
    })
  return { lines, total: lines.reduce((a, l) => a + l.net + l.advances, 0) }
}
