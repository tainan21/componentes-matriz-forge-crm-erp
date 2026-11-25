import { integer, money, percent } from '@/formatters'
import { type PeriodStats, derive } from '@/mocks/selectors'
import type { ErpState } from '@/mocks/types'

export interface Insight {
  id: string
  tone: 'warning' | 'info' | 'success' | 'danger'
  title: string
  body: string
  href: string
  cta: string
}

/**
 * Rule-based readings of the mock data. Deterministic, explainable, always labeled as
 * estimates in the UI. In Matriz2027 these map to the stock-intelligence / analytics services.
 */
export function buildInsights(state: ErpState, cur: PeriodStats): Insight[] {
  const d = derive(state)
  const out: Insight[] = []

  // 1. A top seller depends on an ingredient that is out or about to run out.
  const top = cur.topProducts.slice(0, 6)
  for (const t of top) {
    const recipes = state.recipes.filter((r) => r.productId === t.productId)
    const risky = recipes
      .flatMap((r) => r.items)
      .map((it) => d.ingredientById.get(it.ingredientId))
      .find((ing) => ing && (ing.status === 'out' || (ing.coverageDays !== null && ing.coverageDays < 2)))
    if (risky) {
      const p = d.productById.get(t.productId)
      out.push({
        id: `dep-${t.productId}`,
        tone: risky.status === 'out' ? 'danger' : 'warning',
        title: `${p?.name ?? 'Um campeão de vendas'} depende de ${risky.name.toLowerCase()}`,
        body:
          risky.status === 'out'
            ? `O ingrediente está zerado e o produto rendeu ${money(t.revenue)} no período. Reponha antes do próximo pico.`
            : `Cobertura estimada de ${integer(Math.max(0, Math.floor(risky.coverageDays ?? 0)))} dia(s) no ritmo atual.`,
        href: `/erp/stock/${risky.id}/purchase`,
        cta: 'Planejar compra',
      })
      break
    }
  }

  // 2. Best and worst margin among items with a recipe.
  const margins = state.products
    .filter((p) => p.status === 'active')
    .flatMap((p) => p.variants.map((v) => ({ p, v, cost: d.recipeCost.get(v.id) })))
    .filter((x): x is typeof x & { cost: number } => typeof x.cost === 'number' && x.v.priceCents > 0)
    .map((x) => ({ ...x, ratio: (x.v.priceCents - x.cost) / x.v.priceCents }))
    .sort((a, b) => a.ratio - b.ratio)
  const worst = margins[0]
  if (worst && worst.ratio < 0.55) {
    out.push({
      id: `margin-${worst.v.id}`,
      tone: 'info',
      title: `${worst.p.name}${worst.p.variants.length > 1 ? ` ${worst.v.name.toLowerCase()}` : ''} tem a menor margem`,
      body: `Margem estimada de ${percent(worst.ratio)} sobre ${money(worst.v.priceCents)}. Simule um novo preço no estúdio.`,
      href: '/erp/pricing',
      cta: 'Abrir estúdio de preços',
    })
  }

  // 3. Customers at risk that can actually be contacted (explicit consent only).
  const atRisk = d.customers.filter((c) => c.stage === 'at_risk')
  const reachable = atRisk.filter((c) => c.consent.marketing === true)
  if (atRisk.length > 0) {
    out.push({
      id: 'crm-risk',
      tone: 'warning',
      title: `${atRisk.length} cliente(s) em risco de não voltar`,
      body: `${reachable.length} com consentimento explícito para contato. Os demais ficam fora de campanhas.`,
      href: '/erp/crm',
      cta: 'Ver no CRM',
    })
  }

  // 4. Simulations excluded from the numbers.
  if (cur.simulatedOrders > 0) {
    out.push({
      id: 'sim',
      tone: 'info',
      title: `${cur.simulatedOrders} venda(s) de simulação fora dos números`,
      body: `${money(cur.simulatedCents)} em pedidos de demonstração não entram como receita confirmada.`,
      href: '/erp/orders?simulacao=1',
      cta: 'Ver simulações',
    })
  }

  // 5. Positive reinforcement when the best channel is online.
  const online = cur.byChannel.online ?? 0
  if (cur.salesCents > 0 && online / cur.salesCents > 0.25) {
    out.push({
      id: 'online',
      tone: 'success',
      title: 'A loja online já é parte relevante das vendas',
      body: `${percent(online / cur.salesCents)} do faturamento confirmado veio da loja no período.`,
      href: '/erp/store',
      cta: 'Ajustar a loja',
    })
  }
  return out.slice(0, 4)
}
