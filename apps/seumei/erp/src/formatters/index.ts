import type { Unit } from '@/mocks/types'

const TZ = 'America/Sao_Paulo'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const num = new Intl.NumberFormat('pt-BR')
const dec = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const dateShort = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' })
const dateMed = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' })
const dateTime = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const time = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const weekdayShort = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'short' })
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

export const money = (cents: number) => brl.format(cents / 100)
export const moneyCompact = (cents: number) => (Math.abs(cents) >= 1_000_000 ? brlCompact.format(cents / 100) : brl.format(cents / 100))
export const integer = (n: number) => num.format(Math.round(n))
export const decimal = (n: number) => dec.format(n)
export const percent = (ratio: number) => pct.format(ratio)
export const fmtDate = (iso: string) => dateShort.format(new Date(iso))
export const fmtDateLong = (iso: string) => dateMed.format(new Date(iso))
export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso))
export const fmtTime = (iso: string) => time.format(new Date(iso))
export const fmtWeekday = (iso: string) => weekdayShort.format(new Date(iso)).replace('.', '')

/** YYYY-MM-DD in São Paulo, used to bucket by business day. */
export const dayKey = (iso: string | number | Date) => dayKeyFmt.format(new Date(iso))

export function qty(n: number, unit: Unit) {
  const value = unit === 'un' ? integer(n) : decimal(Math.round(n * 1000) / 1000)
  return `${value} ${unit}`
}

export function relative(iso: string, nowMs: number = Date.now()) {
  const diff = (new Date(iso).getTime() - nowMs) / 1000
  const abs = Math.abs(diff)
  if (abs < 45) return 'agora'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  return fmtDateLong(iso)
}

/** Whole minutes elapsed — kitchen timers. */
export const minutesSince = (iso: string, nowMs: number = Date.now()) => Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000))

export function parseMoney(input: string): number | null {
  const clean = input.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const n = Number(clean)
  return Number.isFinite(n) ? Math.round(n * 100) : null
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

export function greeting(nowMs: number = Date.now()) {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: 'numeric', hour12: false }).format(new Date(nowMs)))
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export const pluralize = (n: number, one: string, many: string) => `${integer(n)} ${n === 1 ? one : many}`
