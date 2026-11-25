import type { Appointment, AppointmentStatus, Delivery, DeliveryStatus, ErpState, Reservation, ReservationStatus, Transfer } from '@/mocks/types'

/**
 * Pure business rules for the operational families (agenda, delivery, salão, locais).
 * The mock repository calls these before mutating, and the tests exercise them directly.
 * In Matriz2027 the same checks must run on the server.
 */

const ms = (iso: string) => new Date(iso).getTime()
const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd

/* ---------- Agenda ---------- */

/** Statuses that still hold the professional's time. */
export const APPOINTMENT_HOLDS_TIME: AppointmentStatus[] = ['scheduled', 'confirmed', 'in_service']

export function findAppointmentConflict(
  appointments: Appointment[],
  candidate: { professionalId: string; startAt: string; endAt: string; bufferMin: number },
  ignoreId?: string,
): Appointment | null {
  const start = ms(candidate.startAt)
  const end = ms(candidate.endAt) + candidate.bufferMin * 60_000
  return (
    appointments.find(
      (a) => a.id !== ignoreId && a.professionalId === candidate.professionalId && APPOINTMENT_HOLDS_TIME.includes(a.status) && overlaps(start, end, ms(a.startAt), ms(a.endAt)),
    ) ?? null
  )
}

export const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  scheduled: ['confirmed', 'in_service', 'canceled', 'no_show'],
  confirmed: ['in_service', 'canceled', 'no_show'],
  in_service: ['completed', 'canceled'],
  completed: [],
  no_show: [],
  canceled: [],
}

export const canTransitionAppointment = (from: AppointmentStatus, to: AppointmentStatus) => APPOINTMENT_TRANSITIONS[from].includes(to)

/* ---------- Delivery ---------- */

export const DELIVERY_FLOW: DeliveryStatus[] = ['awaiting_pick', 'ready', 'assigned', 'en_route', 'delivered']

/** Next step on the happy path, or null when the delivery is closed. Dispatch needs an address and zone. */
export function nextDeliveryStep(d: Pick<Delivery, 'status' | 'address' | 'zoneId' | 'courierId'>): { to: DeliveryStatus } | { blocked: string } | null {
  const i = DELIVERY_FLOW.indexOf(d.status)
  if (i < 0 || i === DELIVERY_FLOW.length - 1) return null
  const to = DELIVERY_FLOW[i + 1]
  if (to === 'ready' && (!d.address.street.trim() || !d.zoneId)) return { blocked: 'Informe endereço e região antes de liberar para despacho.' }
  if (to === 'assigned' && !d.courierId) return { blocked: 'Escolha quem vai entregar.' }
  return { to }
}

export const isDeliveryOpen = (s: DeliveryStatus) => !['delivered', 'failed', 'canceled'].includes(s)

/* ---------- Salão ---------- */

export const RESERVATION_HOLDS_TABLE: ReservationStatus[] = ['booked', 'confirmed']

export function findReservationConflict(
  reservations: Reservation[],
  candidate: { tableId: string | null; at: string; durationMin: number },
  ignoreId?: string,
): Reservation | null {
  if (!candidate.tableId) return null
  const start = ms(candidate.at)
  const end = start + candidate.durationMin * 60_000
  return (
    reservations.find(
      (r) => r.id !== ignoreId && r.tableId === candidate.tableId && RESERVATION_HOLDS_TABLE.includes(r.status) && overlaps(start, end, ms(r.at), ms(r.at) + r.durationMin * 60_000),
    ) ?? null
  )
}

/* ---------- Locais e transferências ---------- */

export interface LocationBalances {
  /** locationId → ingredientId → quantity */
  byLocation: Map<string, Map<string, number>>
  /** ingredientId → quantity sent but not yet received */
  inTransit: Map<string, number>
}

/**
 * Stock per location derived from transfers. The company total (from movements) never
 * changes with a transfer; the main location holds what was not moved elsewhere.
 * Origin decreases when sent; destination increases only when received (with the received qty).
 */
export function locationBalances(state: Pick<ErpState, 'locations' | 'transfers'>, totals: Map<string, number>): LocationBalances {
  const byLocation = new Map<string, Map<string, number>>(state.locations.map((l) => [l.id, new Map<string, number>()]))
  const inTransit = new Map<string, number>()
  const add = (loc: string, ing: string, q: number) => {
    const m = byLocation.get(loc) ?? new Map<string, number>()
    m.set(ing, Math.round(((m.get(ing) ?? 0) + q) * 1000) / 1000)
    byLocation.set(loc, m)
  }
  const main = state.locations.find((l) => l.main)?.id
  for (const t of state.transfers) {
    if (t.status !== 'sent' && t.status !== 'received') continue
    for (const it of t.items) {
      if (t.fromId !== main) add(t.fromId, it.ingredientId, -it.quantity)
      if (t.status === 'sent') inTransit.set(it.ingredientId, (inTransit.get(it.ingredientId) ?? 0) + it.quantity)
      else if (t.toId !== main) add(t.toId, it.ingredientId, it.received ?? it.quantity)
      // A shortfall on receipt is recorded as a stock loss movement by the action, so totals stay coherent.
    }
  }
  if (main) {
    const m = new Map<string, number>()
    for (const [ing, total] of totals) {
      let elsewhere = inTransit.get(ing) ?? 0
      for (const [loc, mm] of byLocation) if (loc !== main) elsewhere += mm.get(ing) ?? 0
      m.set(ing, Math.round((total - elsewhere) * 1000) / 1000)
    }
    byLocation.set(main, m)
  }
  return { byLocation, inTransit }
}

/** Items in a transfer that the origin cannot cover right now. */
export function transferShortfalls(t: Pick<Transfer, 'fromId' | 'items'>, balances: LocationBalances): string[] {
  const origin = balances.byLocation.get(t.fromId) ?? new Map<string, number>()
  return t.items.filter((it) => it.quantity <= 0 || (origin.get(it.ingredientId) ?? 0) < it.quantity).map((it) => it.ingredientId)
}
