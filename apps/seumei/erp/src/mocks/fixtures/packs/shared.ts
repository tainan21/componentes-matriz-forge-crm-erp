import type { Recipe } from '../../types'
import type { SeedPack } from './types'

export const v = (id: string, name: string, priceCents: number, sku: string, stock: number | null = null) => ({ id, name, priceCents, sku, stock, available: true })

export const recipe = (productId: string, variantId: string, items: [string, number][], yieldN = 1): Omit<Recipe, 'updatedAt' | 'revision'> => ({
  id: `rcp_${variantId.slice(4)}`,
  productId,
  variantId,
  items: items.map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
  yield: yieldN,
})

/** Same overhead shape for every non-food profile; only the business-specific line changes. */
export const fixedExpenses = (maintenance: [string, number], utility: [string, number]): SeedPack['fixedExpenses'] => [
  ['Aluguel do ponto', 'Ocupação', 420000, -25, 'confirmed'],
  ['Energia elétrica', 'Utilidades', 52340, -12, 'confirmed'],
  ['Água e esgoto', 'Utilidades', 11480, -10, 'confirmed'],
  ['Internet e telefone', 'Utilidades', 14990, -8, 'confirmed'],
  [maintenance[0], 'Manutenção', maintenance[1], -5, 'confirmed'],
  ['Aluguel do ponto', 'Ocupação', 420000, 5, 'scheduled'],
  ['Contador', 'Serviços', 65000, 8, 'scheduled'],
  [utility[0], 'Utilidades', utility[1], 2, 'pending'],
]
