'use client'

import { useMemo } from 'react'
import type { AiData } from '@/domain/ai/simulator'
import { derive } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import { useExperience } from '@/screens/erp/shell/experience'
import { useNow } from '@matriz/react-utils'

/** The small, already-derived view the local simulator and the insights read. */
export function useAiData(): AiData {
  const state = useErp()
  const { experience } = useExperience()
  const now = useNow()
  return useMemo(() => {
    const d = derive(state)
    const itemName = (variantId: string) => {
      const hit = d.variantById.get(variantId)
      if (!hit) return 'Item'
      return hit.product.variants.length > 1 ? `${hit.product.name} · ${hit.variant.name}` : hit.product.name
    }
    const margins: AiData['margins'] = []
    for (const p of state.products) {
      if (p.status !== 'active') continue
      const v = p.variants[0]
      const cost = v ? d.recipeCost.get(v.id) : null
      if (v && cost) margins.push({ name: p.name, priceCents: v.priceCents, costCents: cost })
    }
    return {
      now,
      areas: {
        sales: experience.has('sales.orders') || experience.has('sales.pos'),
        stock: experience.has('stock.inventory') || experience.has('stock.ingredients'),
        crm: experience.has('crm.relationships'),
        finance: experience.has('finance.entries'),
        catalog: experience.has('catalog.products'),
      },
      orders: state.orders.map((o) => ({
        totalCents: d.orderTotal.get(o.id) ?? 0,
        createdAt: o.createdAt,
        canceled: o.status === 'canceled',
        simulated: o.simulated,
        items: o.items.map((it) => ({ name: itemName(it.variantId), quantity: it.quantity, cents: it.unitPriceCents * it.quantity })),
      })),
      lowStock: d.ingredients.filter((i) => i.active && i.status !== 'ok').map((i) => ({ name: i.name, balance: i.balance, minimum: i.minimum, unit: i.unit, coverageDays: i.coverageDays })),
      customers: d.customers.map((c) => ({ id: c.id, name: c.name, lastOrderAt: c.lastOrderAt, orderCount: c.orderCount, totalCents: c.totalCents })),
      dues: state.finance
        .filter((f) => (f.status === 'pending' || f.status === 'scheduled') && f.dueDate)
        .map((f) => ({ description: f.description, amountCents: f.amountCents, dueDate: f.dueDate as string, kind: f.kind === 'expense' || f.kind === 'refund' ? ('out' as const) : ('in' as const) })),
      margins,
    }
  }, [state, experience, now])
}
