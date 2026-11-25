import { addDays, localDay, weekStart } from '@/domain/operations/time'
import type { Appointment, Goal, GoalMetric, Order } from '@/mocks/types'

/**
 * Metas com gamificação. Pure and honest:
 *  - Only real money counts: paid, non-canceled, non-simulated orders and paid appointments.
 *  - "Ritmo" compares progress with the share of the period already elapsed, so a goal at 40%
 *    on day 10 of 30 reads "acima do ritmo", not "atrasada".
 *  - Achievements are derived from data, never stored, so they can't drift or be faked.
 */

export const METRIC_META: Record<GoalMetric, { label: string; unit: 'money' | 'count'; hint: string }> = {
  revenue: { label: 'Faturamento', unit: 'money', hint: 'Vendas e atendimentos pagos' },
  sales: { label: 'Número de vendas', unit: 'count', hint: 'Pedidos e atendimentos pagos' },
  avg_ticket: { label: 'Ticket médio', unit: 'money', hint: 'Faturamento ÷ vendas' },
  appointments: { label: 'Atendimentos concluídos', unit: 'count', hint: 'Agenda: concluídos no período' },
}

export interface Period {
  start: string
  /** Inclusive last local day. */
  end: string
  days: number
  elapsedDays: number
  label: string
}

export function periodOf(kind: Goal['period'], nowMs: number): Period {
  const today = localDay(nowMs)
  if (kind === 'week') {
    const start = weekStart(today)
    const end = addDays(start, 6)
    return { start, end, days: 7, elapsedDays: dayDiff(start, today) + 1, label: 'Esta semana' }
  }
  const [y, m] = today.split('-').map(Number)
  const start = `${today.slice(0, 7)}-01`
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const end = `${today.slice(0, 7)}-${String(days).padStart(2, '0')}`
  const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
  return { start, end, days, elapsedDays: Number(today.slice(8, 10)), label: label.charAt(0).toUpperCase() + label.slice(1) }
}

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

export interface Sale {
  day: string
  cents: number
  /** Member who registered it (orders) or professional (appointments). */
  memberId: string | null
  professionalId: string | null
  kind: 'order' | 'appointment'
}

export function salesFrom(orders: Order[], appointments: Appointment[]): Sale[] {
  const out: Sale[] = []
  for (const o of orders) {
    if (o.simulated || o.status === 'canceled' || o.payment.status !== 'paid') continue
    const cents = o.items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0) - o.discountCents
    out.push({ day: localDay(o.payment.paidAt ?? o.createdAt), cents, memberId: o.timeline[0]?.actorId ?? null, professionalId: null, kind: 'order' })
  }
  for (const a of appointments) {
    if (a.status !== 'completed') continue
    out.push({ day: localDay(a.startAt), cents: a.paymentStatus === 'paid' ? a.priceCents : 0, memberId: null, professionalId: a.professionalId, kind: 'appointment' })
  }
  return out
}

function inScope(s: Sale, goal: Goal) {
  if (goal.scope.kind === 'member') return s.memberId === goal.scope.id
  if (goal.scope.kind === 'professional') return s.professionalId === goal.scope.id
  return true
}

export function metricValue(metric: GoalMetric, sales: Sale[]): number {
  const paid = sales.filter((s) => s.cents > 0)
  if (metric === 'appointments') return sales.filter((s) => s.kind === 'appointment').length
  if (metric === 'sales') return paid.length
  const total = paid.reduce((t, s) => t + s.cents, 0)
  if (metric === 'avg_ticket') return paid.length ? Math.round(total / paid.length) : 0
  return total
}

export type GoalStatus = 'achieved' | 'ahead' | 'on_track' | 'behind'

export interface GoalProgress {
  goal: Goal
  period: Period
  current: number
  target: number
  pct: number
  /** Share of the period already elapsed, 0–100. */
  expectedPct: number
  /** Linear projection for the end of the period (not for avg ticket: it's not cumulative). */
  projected: number
  /** What each remaining day needs to bring in to hit the target. */
  perDayNeeded: number
  daysLeft: number
  status: GoalStatus
  daily: { day: string; value: number }[]
}

export function goalProgress(goal: Goal, allSales: Sale[], nowMs: number): GoalProgress {
  const period = periodOf(goal.period, nowMs)
  const scoped = allSales.filter((s) => inScope(s, goal) && s.day >= period.start && s.day <= period.end)
  const current = metricValue(goal.metric, scoped)
  const target = Math.max(1, goal.target)
  const pct = Math.round((current / target) * 100)
  const expectedPct = Math.round((period.elapsedDays / period.days) * 100)
  const cumulative = goal.metric !== 'avg_ticket'
  const projected = cumulative ? Math.round((current / Math.max(1, period.elapsedDays)) * period.days) : current
  const daysLeft = Math.max(0, period.days - period.elapsedDays)
  const perDayNeeded = cumulative && current < target ? Math.ceil((target - current) / Math.max(1, daysLeft + 1)) : 0
  const ratio = cumulative ? pct - expectedPct : pct - 100
  const status: GoalStatus = current >= target ? 'achieved' : ratio >= 5 ? 'ahead' : ratio >= -10 ? 'on_track' : 'behind'
  const daily = Array.from({ length: period.days }, (_, i) => {
    const day = addDays(period.start, i)
    return { day, value: metricValue(goal.metric === 'avg_ticket' ? 'revenue' : goal.metric, scoped.filter((s) => s.day === day)) }
  })
  return { goal, period, current, target, pct, expectedPct, projected, perDayNeeded, daysLeft, status, daily }
}

export interface Achievement {
  id: string
  label: string
  description: string
  unlocked: boolean
}

/** Badges for one goal. Ordered from easiest to hardest so the next one is always visible. */
export function achievementsFor(p: GoalProgress): Achievement[] {
  const cumulative = p.goal.metric !== 'avg_ticket'
  const bestDay = Math.max(0, ...p.daily.map((d) => d.value))
  const activeDays = p.daily.filter((d) => d.value > 0).length
  const streak = currentStreak(p.daily.slice(0, p.period.elapsedDays))
  const list: Achievement[] = [
    { id: 'start', label: 'Largada', description: 'Primeira venda no período', unlocked: p.current > 0 },
    { id: 'half', label: 'Meio caminho', description: 'Chegou a 50% da meta', unlocked: p.pct >= 50 },
    { id: 'pace', label: 'No ritmo', description: 'Progresso igual ou acima do tempo decorrido', unlocked: p.status === 'ahead' || p.status === 'achieved' || (p.status === 'on_track' && p.pct >= p.expectedPct) },
    { id: 'streak', label: 'Sequência de 5', description: '5 dias seguidos com venda', unlocked: streak >= 5 },
    { id: 'goal', label: 'Meta batida', description: 'Alcançou 100%', unlocked: p.pct >= 100 },
    { id: 'super', label: 'Supermeta', description: 'Passou de 120%', unlocked: p.pct >= 120 },
  ]
  if (cumulative) list.splice(4, 0, { id: 'record', label: 'Dia recorde', description: `Melhor dia: ${bestDay > 0 ? 'registrado' : '—'} · ${activeDays} dia(s) com venda`, unlocked: bestDay > 0 && activeDays >= 3 })
  return list
}

export function currentStreak(daily: { value: number }[]): number {
  let n = 0
  for (let i = daily.length - 1; i >= 0; i--) {
    if (daily[i].value > 0) n++
    else if (i === daily.length - 1) continue
    else break
  }
  return n
}

export interface RankRow {
  id: string
  name: string
  value: number
  sales: number
}

/** Leaderboard for the period: members (orders) and professionals (appointments) together. */
export function leaderboard(allSales: Sale[], period: Period, people: { id: string; name: string; kind: 'member' | 'professional' }[]): RankRow[] {
  const inPeriod = allSales.filter((s) => s.day >= period.start && s.day <= period.end && s.cents > 0)
  return people
    .map((p) => {
      const mine = inPeriod.filter((s) => (p.kind === 'member' ? s.memberId === p.id : s.professionalId === p.id))
      return { id: p.id, name: p.name, value: mine.reduce((t, s) => t + s.cents, 0), sales: mine.length }
    })
    .filter((r) => r.sales > 0)
    .toSorted((a, b) => b.value - a.value)
}

export function validateGoal(input: { name: string; target: number; metric: GoalMetric }): string | null {
  if (!input.name.trim()) return 'Dê um nome à meta.'
  if (!Number.isFinite(input.target) || input.target <= 0) return 'O alvo precisa ser maior que zero.'
  if (METRIC_META[input.metric].unit === 'count' && !Number.isInteger(input.target)) return 'Use um número inteiro para contagens.'
  return null
}
