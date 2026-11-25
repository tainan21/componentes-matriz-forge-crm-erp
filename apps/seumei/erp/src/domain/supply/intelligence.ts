/**
 * Stock health (features `forecast` of the inventory module). Pure: takes the current balance
 * and the movement history, rebuilds daily balances backwards and derives turnover, idle stock,
 * excess and stockouts. Estimates — consumption pace changes.
 */

export interface MovementLike {
  ingredientId: string
  type: 'entry' | 'exit' | 'loss' | 'adjustment' | 'consumption'
  quantity: number
  at: string
}

export interface ItemLike {
  id: string
  balance: number
  minimum: number
  costCents: number
  dailyUse: number
  incoming: number
  active: boolean
}

export type StockHealth = 'stockout' | 'idle' | 'excess' | 'healthy'

export const HEALTH_LABEL: Record<StockHealth, string> = {
  stockout: 'Teve ruptura',
  idle: 'Parado',
  excess: 'Excesso',
  healthy: 'Saudável',
}

export interface ItemHealth {
  id: string
  /** Units consumed (consumption + exit) in the window. */
  consumed: number
  avgBalance: number
  /** Times the average stock was used in the window. Null without stock. */
  turnover: number | null
  /** Days the closing balance was zero or less. */
  stockoutDays: number
  /** Value tied up in idle or excess stock (cents). */
  tiedCents: number
  health: StockHealth
}

const DAY = 86_400_000

export function stockHealth(items: ItemLike[], movements: MovementLike[], now: number, windowDays = 30, excessDays = 45): ItemHealth[] {
  const since = now - windowDays * DAY
  const byItem = new Map<string, MovementLike[]>()
  // Before an item's first movement it did not exist yet: those days are not stockouts.
  const firstEver = new Map<string, number>()
  for (const m of movements) {
    const t = Date.parse(m.at)
    if (t < (firstEver.get(m.ingredientId) ?? Infinity)) firstEver.set(m.ingredientId, t)
    if (t >= since) (byItem.get(m.ingredientId) ?? byItem.set(m.ingredientId, []).get(m.ingredientId)!).push(m)
  }

  return items
    .filter((i) => i.active)
    .map((i) => {
      const list = (byItem.get(i.id) ?? []).sort((a, b) => b.at.localeCompare(a.at))
      // Walk back from today: closing balance of each day = next day's opening.
      const closing: number[] = []
      const existing: boolean[] = []
      const born = firstEver.get(i.id) ?? -Infinity
      let bal = i.balance
      let k = 0
      for (let d = 0; d < windowDays; d++) {
        const dayEnd = now - d * DAY
        closing.push(bal)
        existing.push(dayEnd >= born)
        while (k < list.length && Date.parse(list[k].at) > dayEnd - DAY) {
          bal -= list[k].quantity
          k++
        }
      }
      const consumed = list.filter((m) => m.type === 'consumption' || m.type === 'exit').reduce((a, m) => a + Math.abs(m.quantity), 0)
      const avgBalance = closing.reduce((a, b) => a + Math.max(0, b), 0) / closing.length
      const stockoutDays = closing.filter((b, d) => existing[d] && b <= 1e-9).length
      const coverage = i.dailyUse > 0 ? i.balance / i.dailyUse : null
      let health: StockHealth = 'healthy'
      if (stockoutDays > 0) health = 'stockout'
      else if (i.balance > 0 && consumed === 0) health = 'idle'
      else if (coverage !== null && coverage > excessDays && i.balance > i.minimum * 2) health = 'excess'
      const excessUnits = health === 'idle' ? i.balance : health === 'excess' && coverage !== null ? i.balance - i.dailyUse * excessDays : 0
      return {
        id: i.id,
        consumed,
        avgBalance,
        turnover: avgBalance > 0 ? consumed / avgBalance : null,
        stockoutDays,
        tiedCents: Math.round(Math.max(0, excessUnits) * i.costCents),
        health,
      }
    })
}

/**
 * Quantity to buy so the stock lasts the supplier lead time plus `targetDays`, keeping the minimum
 * as a safety stock. Counts what is already on the way. Null when nothing is needed.
 */
export function suggestPurchase(i: ItemLike, leadDays: number, targetDays: number): { quantity: number; cents: number } | null {
  if (!i.active || i.dailyUse <= 0) return null
  const need = i.dailyUse * (Math.max(0, leadDays) + Math.max(0, targetDays)) + i.minimum - i.balance - i.incoming
  if (need <= 0) return null
  const quantity = Math.ceil(need * 10) / 10
  return { quantity, cents: Math.round(quantity * i.costCents) }
}
