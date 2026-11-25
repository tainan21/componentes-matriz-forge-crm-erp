/**
 * Management finance on top of the existing FinanceEntry (features of the `finance` module).
 * Pure: no React, no storage. Demonstrative management reports — not accounting/tax statements.
 *
 * Categories stay free text (contract preserved). They are classified into a fixed chart of
 * account groups; unknown categories fall back by entry kind, so nothing is ever left out.
 */

import type { FinanceEntry, FinanceKind } from '@/mocks/types'

export type AccountGroup = 'revenue' | 'deductions' | 'variable_costs' | 'fixed_expenses' | 'personnel' | 'financial' | 'other_income' | 'other_expenses'

export const ACCOUNT_GROUPS: Record<AccountGroup, { label: string; sign: 1 | -1 }> = {
  revenue: { label: 'Receita bruta', sign: 1 },
  deductions: { label: 'Deduções (devoluções e taxas)', sign: -1 },
  variable_costs: { label: 'Custos variáveis (insumos e embalagens)', sign: -1 },
  fixed_expenses: { label: 'Despesas fixas', sign: -1 },
  personnel: { label: 'Pessoal', sign: -1 },
  financial: { label: 'Resultado financeiro', sign: -1 },
  other_income: { label: 'Outras receitas', sign: 1 },
  other_expenses: { label: 'Outras despesas', sign: -1 },
}

const CATEGORY_GROUP: Record<string, AccountGroup> = {
  vendas: 'revenue',
  servicos: 'revenue',
  'vendas avulsas': 'revenue',
  eventos: 'revenue',
  devolucoes: 'deductions',
  taxas: 'deductions',
  'taxas de cartao': 'deductions',
  insumos: 'variable_costs',
  embalagens: 'variable_costs',
  'materia-prima': 'variable_costs',
  frete: 'variable_costs',
  aluguel: 'fixed_expenses',
  ocupacao: 'fixed_expenses',
  utilidades: 'fixed_expenses',
  energia: 'fixed_expenses',
  agua: 'fixed_expenses',
  internet: 'fixed_expenses',
  manutencao: 'fixed_expenses',
  marketing: 'fixed_expenses',
  software: 'fixed_expenses',
  contabilidade: 'fixed_expenses',
  folha: 'personnel',
  'pro-labore': 'personnel',
  comissoes: 'personnel',
  beneficios: 'personnel',
  juros: 'financial',
  'tarifas bancarias': 'financial',
  reembolsos: 'other_income',
}

/** Same word, other direction: "Serviços" paid is a contracted service, not revenue. */
const EXPENSE_ALIASES: Record<string, AccountGroup> = { servicos: 'fixed_expenses', eventos: 'fixed_expenses' }

export const COST_CENTERS = ['Vendas', 'Produção', 'Compras', 'Atendimento', 'Marketing', 'Pessoas', 'Administrativo'] as const
export type CostCenter = (typeof COST_CENTERS)[number]

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

const isIncome = (k: FinanceKind) => k === 'receipt' || k === 'other_income'

export function accountGroupOf(entry: Pick<FinanceEntry, 'category' | 'kind'>): AccountGroup {
  if (entry.kind === 'refund') return 'deductions'
  const key = norm(entry.category)
  if (!isIncome(entry.kind) && EXPENSE_ALIASES[key]) return EXPENSE_ALIASES[key]
  const known = CATEGORY_GROUP[key]
  if (known) {
    // A category can't flip the direction of money: an income tagged "Insumos" is still income.
    const incomeGroup = ACCOUNT_GROUPS[known].sign === 1
    if (incomeGroup === isIncome(entry.kind)) return known
  }
  if (entry.kind === 'receipt') return 'revenue'
  return isIncome(entry.kind) ? 'other_income' : 'other_expenses'
}

/** Explicit cost center when set; otherwise derived from the origin and the account group. */
export function costCenterOf(entry: Pick<FinanceEntry, 'category' | 'kind' | 'source'> & { costCenter?: string | null }): CostCenter {
  if (entry.costCenter && (COST_CENTERS as readonly string[]).includes(entry.costCenter)) return entry.costCenter as CostCenter
  const group = accountGroupOf(entry)
  if (norm(entry.category) === 'marketing') return 'Marketing'
  if (group === 'personnel') return 'Pessoas'
  if (entry.source.type === 'appointment') return 'Atendimento'
  if (entry.source.type === 'purchase' || group === 'variable_costs') return 'Compras'
  if (entry.source.type === 'order' || entry.source.type === 'return' || entry.source.type === 'cash' || group === 'revenue' || group === 'deductions') return 'Vendas'
  return 'Administrativo'
}

/** Entries that count in management reports: real (not simulated), not canceled. */
export const countable = (f: FinanceEntry) => !f.simulated && f.status !== 'canceled'

export interface DreLine {
  id: string
  label: string
  cents: number
  kind: 'group' | 'subtotal' | 'result'
  /** Share of gross revenue, 0..1 (null when there is no revenue). */
  share: number | null
}

/**
 * Simplified income statement by competence month (YYYY-MM). Includes confirmed, pending and
 * scheduled entries (competence basis); forecasts are excluded.
 */
export function buildDre(entries: FinanceEntry[], month: string, monthOf: (iso: string) => string = (iso) => iso.slice(0, 7)): { lines: DreLine[]; entries: number; hasData: boolean } {
  const totals = Object.fromEntries(Object.keys(ACCOUNT_GROUPS).map((k) => [k, 0])) as Record<AccountGroup, number>
  let n = 0
  for (const f of entries) {
    // `monthOf` lets the screen use the company's local calendar instead of the UTC prefix.
    if (!countable(f) || f.status === 'forecast' || monthOf(f.competenceDate) !== month) continue
    totals[accountGroupOf(f)] += f.amountCents
    n++
  }
  const gross = totals.revenue
  const net = gross - totals.deductions
  const contribution = net - totals.variable_costs
  const operating = contribution - totals.fixed_expenses - totals.personnel
  const result = operating - totals.financial + totals.other_income - totals.other_expenses
  const share = (c: number) => (gross > 0 ? c / gross : null)
  const g = (id: AccountGroup): DreLine => ({ id, label: ACCOUNT_GROUPS[id].label, cents: ACCOUNT_GROUPS[id].sign * totals[id], kind: 'group', share: share(totals[id]) })
  const lines: DreLine[] = [
    g('revenue'),
    g('deductions'),
    { id: 'net', label: 'Receita líquida', cents: net, kind: 'subtotal', share: share(net) },
    g('variable_costs'),
    { id: 'contribution', label: 'Margem de contribuição', cents: contribution, kind: 'subtotal', share: share(contribution) },
    g('fixed_expenses'),
    g('personnel'),
    { id: 'operating', label: 'Resultado operacional', cents: operating, kind: 'subtotal', share: share(operating) },
    g('financial'),
    { id: 'other', label: 'Outras receitas e despesas', cents: totals.other_income - totals.other_expenses, kind: 'group', share: share(totals.other_income - totals.other_expenses) },
    { id: 'result', label: 'Resultado do período', cents: result, kind: 'result', share: share(result) },
  ]
  return { lines, entries: n, hasData: n > 0 }
}

export interface CashWeek {
  start: number
  inflow: number
  outflow: number
  balance: number
  projected: boolean
}

const DAY = 86_400_000
const WEEK = 7 * DAY

/** When money moves: payment date when confirmed, due date (or competence) otherwise. */
export function cashDateOf(f: FinanceEntry): number {
  return Date.parse(f.status === 'confirmed' ? (f.paymentDate ?? f.competenceDate) : (f.dueDate ?? f.competenceDate))
}

/**
 * Weekly cash flow: `back` realized weeks (confirmed only) and `ahead` projected weeks
 * (scheduled, pending and forecast). Balance is cumulative from the first bucket.
 */
export function cashFlow(entries: FinanceEntry[], now: number, back = 4, ahead = 8): CashWeek[] {
  const startOfWeek = now - ((new Date(now).getDay() + 6) % 7) * DAY
  const first = startOfWeek - back * WEEK
  const weeks: CashWeek[] = Array.from({ length: back + ahead }, (_, i) => ({ start: first + i * WEEK, inflow: 0, outflow: 0, balance: 0, projected: i >= back }))
  for (const f of entries) {
    if (!countable(f)) continue
    const t = cashDateOf(f)
    const idx = Math.floor((t - first) / WEEK)
    if (idx < 0 || idx >= weeks.length) continue
    const realized = f.status === 'confirmed'
    // Past weeks only show what happened; future weeks only what is still open.
    if (weeks[idx].projected ? realized && t < now : !realized) continue
    if (isIncome(f.kind)) weeks[idx].inflow += f.amountCents
    else weeks[idx].outflow += f.amountCents
  }
  let acc = 0
  for (const w of weeks) w.balance = acc += w.inflow - w.outflow
  return weeks
}

export type AgingBucket = 'overdue_30' | 'overdue' | 'week' | 'month' | 'later'
export const AGING_LABEL: Record<AgingBucket, string> = {
  overdue_30: 'Vencido há mais de 30 dias',
  overdue: 'Vencido',
  week: 'Próximos 7 dias',
  month: '8 a 30 dias',
  later: 'Depois de 30 dias',
}
export const AGING_ORDER: AgingBucket[] = ['overdue_30', 'overdue', 'week', 'month', 'later']

export function agingBucketOf(due: number, now: number): AgingBucket {
  const days = Math.floor((due - now) / DAY)
  if (days < -30) return 'overdue_30'
  if (due < now) return 'overdue'
  if (days <= 7) return 'week'
  if (days <= 30) return 'month'
  return 'later'
}

/** Open payables or receivables grouped by due date. Forecasts are not bills and stay out. */
export function aging(entries: FinanceEntry[], now: number, side: 'payable' | 'receivable') {
  const open = entries.filter((f) => countable(f) && (f.status === 'pending' || f.status === 'scheduled') && (side === 'receivable' ? isIncome(f.kind) : !isIncome(f.kind)))
  const buckets = AGING_ORDER.map((id) => ({ id, label: AGING_LABEL[id], entries: [] as FinanceEntry[], cents: 0 }))
  for (const f of open) {
    const b = buckets[AGING_ORDER.indexOf(agingBucketOf(Date.parse(f.dueDate ?? f.competenceDate), now))]
    b.entries.push(f)
    b.cents += f.amountCents
  }
  for (const b of buckets) b.entries.sort((a, z) => (a.dueDate ?? a.competenceDate).localeCompare(z.dueDate ?? z.competenceDate))
  return { buckets, total: open.reduce((a, f) => a + f.amountCents, 0), count: open.length }
}
