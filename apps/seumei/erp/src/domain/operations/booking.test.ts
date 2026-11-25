import { describe, expect, it } from 'vitest'
import type { Appointment, Professional, ServiceOffering } from '@/mocks/types'
import { DEFAULT_BOOKING, availableSlots, bookableServices, formatPhone, isValidPhone, slotsForProfessional } from './booking'
import { localIso } from './time'

const day = '2026-11-10'
const pro = (id: string, workStart = '09:00', workEnd = '12:00'): Professional => ({ id, name: id, specialty: '', status: 'active', workStart, workEnd })
const svc: ServiceOffering = { id: 's1', name: 'Corte', description: '', durationMin: 60, bufferMin: 0, priceCents: 5000, professionalIds: ['a', 'b'], active: true }
const apt = (professionalId: string, h: number, status: Appointment['status'] = 'scheduled'): Appointment => ({ id: `x${professionalId}${h}`, code: '', customerId: null, customerName: 'X', serviceId: 's1', professionalId, startAt: localIso(day, h * 60), endAt: localIso(day, h * 60 + 60), status, paymentStatus: 'pending', priceCents: 0, notes: '', reason: null, history: [] })
const early = Date.parse(localIso('2026-11-09', 8 * 60))
const cfg = { ...DEFAULT_BOOKING, minNoticeMin: 0, slotStepMin: 30 }

describe('public booking slots', () => {
  it('only offers starts where the whole service fits before closing', () => {
    const s = slotsForProfessional({ service: svc, professional: pro('a'), appointments: [], day, nowMs: early, settings: cfg })
    expect(s.map((x) => x.minutes)).toEqual([540, 570, 600, 630, 660])
  })

  it('skips overlaps but frees canceled times', () => {
    const s = slotsForProfessional({ service: svc, professional: pro('a'), appointments: [apt('a', 10), apt('a', 9, 'canceled')], day, nowMs: early, settings: cfg })
    expect(s.map((x) => x.minutes)).toEqual([540, 660])
  })

  it('respects minimum notice', () => {
    const now = Date.parse(localIso(day, 9 * 60))
    const s = slotsForProfessional({ service: svc, professional: pro('a'), appointments: [], day, nowMs: now, settings: { ...cfg, minNoticeMin: 120 } })
    expect(s[0].minutes).toBe(660)
  })

  it('"qualquer profissional" merges times and prefers the least busy', () => {
    const s = availableSlots({ service: svc, professionals: [pro('a'), pro('b')], professionalId: null, appointments: [apt('a', 9)], day, nowMs: early, settings: cfg })
    expect(s.find((x) => x.minutes === 540)?.professionalId).toBe('b')
    expect(new Set(s.map((x) => x.minutes)).size).toBe(s.length)
  })

  it('hides services that are off, hidden or without active professionals', () => {
    const list = bookableServices([svc, { ...svc, id: 's2', active: false }, { ...svc, id: 's3' }, { ...svc, id: 's4', professionalIds: ['z'] }], [pro('a')], { ...cfg, hiddenServiceIds: ['s3'] })
    expect(list.map((x) => x.id)).toEqual(['s1'])
  })

  it('validates and formats Brazilian phones', () => {
    expect(isValidPhone('(11) 91234-5678')).toBe(true)
    expect(isValidPhone('1234')).toBe(false)
    expect(formatPhone('11912345678')).toBe('(11) 91234-5678')
  })
})
