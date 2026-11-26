import type { CrmState, ID } from './contracts'
import { slaOf } from './support'

/**
 * CRM analytics over a period (pure). Every number has a definition shown next to it in the UI;
 * when there is not enough data the value is `null` ("—"), never a made-up zero.
 */

export interface CrmAnalytics {
  periodDays: number
  /** Median minutes between a customer message and the next reply. */
  medianFirstReplyMin: number | null
  conversationsAnswered: number
  conversationsTotal: number
  leadsCreated: number
  leadsConverted: number
  leadConversion: number | null
  dealsWon: number
  dealsLost: number
  wonValueCents: number
  winRate: number | null
  ticketsSolved: number
  slaMet: number | null
  /** Per owner: what they closed in the period. */
  byOwner: { ownerId: ID; won: number; wonValueCents: number; solved: number }[]
  /** Daily inbound messages, oldest first (length = periodDays). */
  inboundPerDay: number[]
}

const D = 86_400_000

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function crmAnalytics(state: CrmState, nowMs: number, periodDays = 30): CrmAnalytics {
  const from = nowMs - periodDays * D
  const inPeriod = (iso: string | null | undefined) => !!iso && Date.parse(iso) >= from && Date.parse(iso) <= nowMs

  const byConv = new Map<string, { direction: string; at: string }[]>()
  for (const m of state.messages ?? []) {
    const arr = byConv.get(m.conversationId) ?? []
    arr.push({ direction: m.direction, at: m.at })
    byConv.set(m.conversationId, arr)
  }
  const replyMins: number[] = []
  let answered = 0
  let total = 0
  const inboundPerDay = Array.from({ length: periodDays }, () => 0)
  for (const msgs of byConv.values()) {
    msgs.sort((a, b) => a.at.localeCompare(b.at))
    let waitingSince: string | null = null
    let hadInbound = false
    let hadReply = false
    for (const m of msgs) {
      if (m.direction === 'in') {
        if (inPeriod(m.at)) {
          hadInbound = true
          const idx = periodDays - 1 - Math.floor((nowMs - Date.parse(m.at)) / D)
          if (idx >= 0 && idx < periodDays) inboundPerDay[idx]++
        }
        waitingSince ??= m.at
      } else if (waitingSince) {
        if (inPeriod(waitingSince)) {
          replyMins.push((Date.parse(m.at) - Date.parse(waitingSince)) / 60_000)
          hadReply = true
        }
        waitingSince = null
      }
    }
    if (hadInbound) {
      total++
      if (hadReply) answered++
    }
  }

  const leads = (state.leads ?? []).filter((l) => inPeriod(l.createdAt))
  const converted = leads.filter((l) => l.status === 'converted').length
  const closed = state.deals.filter((d) => (d.stage === 'won' || d.stage === 'lost') && inPeriod(d.closedAt))
  const won = closed.filter((d) => d.stage === 'won')
  const solved = (state.tickets ?? []).filter((t) => t.status === 'solved' && inPeriod(t.solvedAt))
  const met = solved.filter((t) => slaOf(t, nowMs).status === 'met').length

  const owners = new Map<ID, { ownerId: ID; won: number; wonValueCents: number; solved: number }>()
  const row = (id: ID) => owners.get(id) ?? owners.set(id, { ownerId: id, won: 0, wonValueCents: 0, solved: 0 }).get(id)!
  for (const d of won) {
    const r = row(d.ownerId)
    r.won++
    r.wonValueCents += d.valueCents
  }
  for (const t of solved) if (t.assigneeId) row(t.assigneeId).solved++

  return {
    periodDays,
    medianFirstReplyMin: median(replyMins),
    conversationsAnswered: answered,
    conversationsTotal: total,
    leadsCreated: leads.length,
    leadsConverted: converted,
    leadConversion: leads.length ? converted / leads.length : null,
    dealsWon: won.length,
    dealsLost: closed.length - won.length,
    wonValueCents: won.reduce((a, d) => a + d.valueCents, 0),
    winRate: closed.length ? won.length / closed.length : null,
    ticketsSolved: solved.length,
    slaMet: solved.length ? met / solved.length : null,
    byOwner: [...owners.values()].sort((a, b) => b.wonValueCents - a.wonValueCents || b.solved - a.solved),
    inboundPerDay,
  }
}

/** "12 min" / "3 h 20 min" / "—". */
export function formatMinutes(min: number | null): string {
  if (min === null) return '—'
  if (min < 60) return `${Math.max(1, Math.round(min))} min`
  const h = Math.floor(min / 60)
  const r = Math.round(min % 60)
  return r ? `${h} h ${r} min` : `${h} h`
}
