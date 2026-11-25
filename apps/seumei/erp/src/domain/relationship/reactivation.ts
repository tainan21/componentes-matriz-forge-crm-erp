import { addDays, localDay } from '@/domain/operations/time'
import type { Appointment, Customer, Order } from '@/mocks/types'

/**
 * Aniversariantes e reativação. Contact suggestions respect consent: a customer who said
 * "não" to marketing is listed (the owner should know) but can't be messaged from here.
 */

export interface BirthdayRow {
  customer: Customer
  /** Local day of the next birthday. */
  day: string
  inDays: number
}

/** `birthday` is "MM-DD" (year is never needed and never asked). */
export function upcomingBirthdays(customers: Customer[], nowMs: number, windowDays: number): BirthdayRow[] {
  const today = localDay(nowMs)
  const rows: BirthdayRow[] = []
  for (const c of customers) {
    if (c.mergedInto || !c.birthday) continue
    for (let i = 0; i <= windowDays; i++) {
      const d = addDays(today, i)
      if (d.slice(5) === c.birthday) {
        rows.push({ customer: c, day: d, inDays: i })
        break
      }
    }
  }
  return rows.toSorted((a, b) => a.inDays - b.inDays)
}

export interface InactiveRow {
  customer: Customer
  lastAt: string | null
  daysSince: number | null
  visits: number
  spentCents: number
}

export function inactiveCustomers(customers: Customer[], orders: Order[], appointments: Appointment[], nowMs: number, minDays: number): InactiveRow[] {
  const activity = new Map<string, { last: number; visits: number; spent: number }>()
  const touch = (id: string | null, at: string, cents: number) => {
    if (!id) return
    const t = Date.parse(at)
    const cur = activity.get(id) ?? { last: 0, visits: 0, spent: 0 }
    activity.set(id, { last: Math.max(cur.last, t), visits: cur.visits + 1, spent: cur.spent + cents })
  }
  for (const o of orders) if (!o.simulated && o.status !== 'canceled') touch(o.customerId, o.createdAt, o.items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0) - o.discountCents)
  for (const a of appointments) if (a.status === 'completed') touch(a.customerId, a.startAt, a.priceCents)
  const rows: InactiveRow[] = []
  for (const c of customers) {
    if (c.mergedInto) continue
    const act = activity.get(c.id)
    if (!act) continue
    const daysSince = Math.floor((nowMs - act.last) / 86_400_000)
    if (daysSince >= minDays) rows.push({ customer: c, lastAt: new Date(act.last).toISOString(), daysSince, visits: act.visits, spentCents: act.spent })
  }
  return rows.toSorted((a, b) => b.spentCents - a.spentCents)
}

export type ContactBlock = 'no-consent' | 'no-phone' | null

export function contactBlock(c: Customer): ContactBlock {
  if (c.consent.marketing === false) return 'no-consent'
  if (!c.phone) return 'no-phone'
  return null
}

export function fillTemplate(template: string, vars: { nome: string; empresa: string }): string {
  return template.replaceAll('{nome}', vars.nome.split(' ')[0]).replaceAll('{empresa}', vars.empresa)
}

export function whatsappLink(phone: string, text: string): string {
  const d = phone.replace(/\D/g, '')
  return `https://wa.me/${d.startsWith('55') ? d : `55${d}`}?text=${encodeURIComponent(text)}`
}

export const DEFAULT_TEMPLATES = {
  birthday: 'Oi, {nome}! Feliz aniversário! Aqui na {empresa} preparamos um mimo pra você esta semana. Passa aqui?',
  reactivation: 'Oi, {nome}! Sentimos sua falta aqui na {empresa}. Tem novidade esperando por você — quer reservar um horário?',
}
