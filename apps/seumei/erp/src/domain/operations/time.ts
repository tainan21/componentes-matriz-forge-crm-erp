/**
 * Local wall-clock helpers for the demo company (America/Sao_Paulo, UTC-3, no DST),
 * matching how seed.ts builds dates. A real backend would use the company timezone.
 */

const OFFSET_MS = 3 * 3600_000

/** "YYYY-MM-DD" in local time. */
export function localDay(iso: string | number): string {
  return new Date(new Date(iso).getTime() - OFFSET_MS).toISOString().slice(0, 10)
}

/** Minutes since local midnight. */
export function localMinutes(iso: string): number {
  const d = new Date(new Date(iso).getTime() - OFFSET_MS)
  return d.getUTCHours() * 60 + d.getUTCMinutes()
}

/** ISO for a local day + minutes since midnight. */
export function localIso(day: string, minutes: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 0, minutes) + OFFSET_MS).toISOString()
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return addDays(day, dow === 0 ? -6 : 1 - dow)
}

export const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

export const parseHhmm = (v: string) => {
  const [h, m] = v.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function dayShort(day: string): { weekday: string; date: string } {
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return {
    weekday: new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(dt).replace('.', ''),
    date: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(dt),
  }
}
