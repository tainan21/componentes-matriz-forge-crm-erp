import type { Appointment, BookingSettings, Professional, ServiceOffering } from '@/mocks/types'
import { findAppointmentConflict } from './rules'
import { addDays, localDay, localIso, parseHhmm } from './time'

/**
 * Public booking link (agendamento online). Pure: the same function feeds the public page,
 * the ERP preview and, in Matriz2027, the availability endpoint. A slot is offered only when
 * the professional works then, the whole service (plus buffer) fits before closing, nothing
 * overlaps and it respects the minimum notice. The final create re-validates, so two people
 * picking the same slot can never both succeed.
 */

export const DEFAULT_BOOKING: BookingSettings = {
  enabled: true,
  minNoticeMin: 120,
  maxDaysAhead: 14,
  slotStepMin: 30,
  hiddenServiceIds: [],
  welcome: 'Escolha o serviço, o horário e pronto: a gente confirma pelo WhatsApp.',
  autoConfirm: false,
}

export function bookingSettings(s: { booking?: BookingSettings }): BookingSettings {
  return { ...DEFAULT_BOOKING, ...s.booking }
}

export function bookableServices(services: ServiceOffering[], professionals: Professional[], settings: BookingSettings): ServiceOffering[] {
  const active = new Set(professionals.filter((p) => p.status === 'active').map((p) => p.id))
  return services.filter((s) => s.active && !settings.hiddenServiceIds.includes(s.id) && s.professionalIds.some((id) => active.has(id)))
}

export function bookableDays(nowMs: number, settings: BookingSettings): string[] {
  const today = localDay(nowMs)
  return Array.from({ length: settings.maxDaysAhead + 1 }, (_, i) => addDays(today, i))
}

export interface Slot {
  minutes: number
  startAt: string
  professionalId: string
}

/** Free start times for one professional on one local day. */
export function slotsForProfessional(input: {
  service: ServiceOffering
  professional: Professional
  appointments: Appointment[]
  day: string
  nowMs: number
  settings: BookingSettings
}): Slot[] {
  const { service, professional, appointments, day, nowMs, settings } = input
  if (professional.status !== 'active' || !service.professionalIds.includes(professional.id)) return []
  const open = parseHhmm(professional.workStart)
  const close = parseHhmm(professional.workEnd)
  const earliest = nowMs + settings.minNoticeMin * 60_000
  const step = Math.max(5, settings.slotStepMin)
  const out: Slot[] = []
  for (let m = open; m + service.durationMin <= close; m += step) {
    const startAt = localIso(day, m)
    if (Date.parse(startAt) < earliest) continue
    const endAt = new Date(Date.parse(startAt) + service.durationMin * 60_000).toISOString()
    if (findAppointmentConflict(appointments, { professionalId: professional.id, startAt, endAt, bufferMin: service.bufferMin })) continue
    out.push({ minutes: m, startAt, professionalId: professional.id })
  }
  return out
}

/**
 * Slots for a service on a day. With `professionalId` null ("qualquer profissional") each time
 * appears once and is assigned to whoever has the fewest bookings that day, spreading work.
 */
export function availableSlots(input: {
  service: ServiceOffering
  professionals: Professional[]
  professionalId: string | null
  appointments: Appointment[]
  day: string
  nowMs: number
  settings: BookingSettings
}): Slot[] {
  const pros = input.professionals.filter((p) => (input.professionalId ? p.id === input.professionalId : true))
  const load = (id: string) => input.appointments.filter((a) => a.professionalId === id && localDay(a.startAt) === input.day && a.status !== 'canceled').length
  const byMinute = new Map<number, Slot>()
  for (const p of pros.toSorted((a, b) => load(a.id) - load(b.id))) {
    for (const slot of slotsForProfessional({ ...input, professional: p })) if (!byMinute.has(slot.minutes)) byMinute.set(slot.minutes, slot)
  }
  return [...byMinute.values()].toSorted((a, b) => a.minutes - b.minutes)
}

/** Brazilian mobile/landline with DDD: 10 or 11 digits. */
export function isValidPhone(v: string): boolean {
  const d = v.replace(/\D/g, '')
  return d.length === 10 || d.length === 11
}

export function formatPhone(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
