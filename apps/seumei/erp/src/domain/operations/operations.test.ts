import { describe, expect, it } from 'vitest'
import { resolveApps, validateAppUrl } from '@/domain/apps/registry'
import { assignableRoles, visiblePermissions } from '@/domain/erp/permissions'
import { resolveExperience } from '@/domain/experience/capabilities'
import { availableNotificationKinds, isFromDisabledArea, visibleNotifications } from '@/domain/experience/notifications'
import { recommendModules } from '@/domain/onboarding/domain'
import type { BusinessNiche, BusinessType, OperationMode } from '@/domain/onboarding/contracts'
import { createSeed } from '@/mocks/seed'
import { migrateV3 } from '@/mocks/seed-ops'
import { derive } from '@/mocks/selectors'
import type { Appointment, ErpState, Reservation } from '@/mocks/types'
import { findAppointmentConflict, findReservationConflict, locationBalances, nextDeliveryStep, transferShortfalls } from './rules'
import { addDays, localDay, localIso, localMinutes, weekStart } from './time'

const NOW = Date.UTC(2026, 10, 6, 15, 0) // 12:00 em São Paulo

const xp = (t: BusinessType, n: BusinessNiche | null, modes: OperationMode[]) =>
  resolveExperience({ businessType: t, niche: n, operationModes: modes, modules: recommendModules(t, modes, n), modulesOff: [] })

describe('capabilities das novas famílias', () => {
  it('Beleza ganha agenda e não ganha delivery, mesas ou cozinha', () => {
    const x = xp('SERVICES', 'BEAUTY', ['PHYSICAL'])
    expect(x.has('services.appointments')).toBe(true)
    expect(x.has('fulfillment.delivery')).toBe(false)
    expect(x.has('dining.tables')).toBe(false)
  })
  it('Restaurante presencial + online: delivery, salão e reservas', () => {
    const x = xp('FOOD', 'RESTAURANT', ['PHYSICAL', 'ONLINE'])
    for (const c of ['fulfillment.delivery', 'dining.tables', 'dining.reservations'] as const) expect(x.has(c)).toBe(true)
    expect(x.has('services.appointments')).toBe(false)
  })
  it('Restaurante só online: sem salão (sem atendimento presencial)', () => {
    const x = xp('FOOD', 'RESTAURANT', ['ONLINE'])
    expect(x.has('dining.tables')).toBe(false)
    expect(x.whyUnavailable('dining.tables')).toEqual({ kind: 'profile', capability: 'dining.tables' })
  })
  it('Moda: delivery só com canal online', () => {
    expect(xp('RETAIL', 'FASHION', ['PHYSICAL']).has('fulfillment.delivery')).toBe(false)
    expect(xp('RETAIL', 'FASHION', ['PHYSICAL', 'ONLINE']).has('fulfillment.delivery')).toBe(true)
  })
})

describe('agenda', () => {
  const base: Appointment = { id: 'a1', code: 'AG-1', customerId: null, customerName: 'Ana', serviceId: 's', professionalId: 'p1', startAt: localIso('2026-11-06', 600), endAt: localIso('2026-11-06', 660), status: 'confirmed', paymentStatus: 'pending', priceCents: 100, notes: '', reason: null, history: [] }
  it('bloqueia sobreposição do mesmo profissional, considerando o intervalo', () => {
    expect(findAppointmentConflict([base], { professionalId: 'p1', startAt: localIso('2026-11-06', 630), endAt: localIso('2026-11-06', 690), bufferMin: 0 })).not.toBeNull()
    expect(findAppointmentConflict([base], { professionalId: 'p1', startAt: localIso('2026-11-06', 540), endAt: localIso('2026-11-06', 600), bufferMin: 10 })).not.toBeNull()
    expect(findAppointmentConflict([base], { professionalId: 'p1', startAt: localIso('2026-11-06', 660), endAt: localIso('2026-11-06', 720), bufferMin: 0 })).toBeNull()
  })
  it('outro profissional, cancelado ou falta não seguram o horário', () => {
    const c = { startAt: localIso('2026-11-06', 600), endAt: localIso('2026-11-06', 660), bufferMin: 0 }
    expect(findAppointmentConflict([base], { ...c, professionalId: 'p2' })).toBeNull()
    expect(findAppointmentConflict([{ ...base, status: 'canceled' }], { ...c, professionalId: 'p1' })).toBeNull()
    expect(findAppointmentConflict([{ ...base, status: 'no_show' }], { ...c, professionalId: 'p1' })).toBeNull()
  })
  it('remarcar ignora o próprio agendamento', () => {
    expect(findAppointmentConflict([base], { professionalId: 'p1', startAt: base.startAt, endAt: base.endAt, bufferMin: 0 }, 'a1')).toBeNull()
  })
})

describe('delivery', () => {
  const d = { status: 'awaiting_pick' as const, address: { street: '', neighborhood: '', reference: '' }, zoneId: null, courierId: null }
  it('não libera despacho sem endereço e região', () => {
    expect(nextDeliveryStep(d)).toEqual({ blocked: expect.any(String) })
    expect(nextDeliveryStep({ ...d, address: { ...d.address, street: 'Rua A, 1' }, zoneId: 'z' })).toEqual({ to: 'ready' })
  })
  it('exige entregador para atribuir e encerra após entregue', () => {
    expect(nextDeliveryStep({ ...d, status: 'ready', address: { ...d.address, street: 'x' }, zoneId: 'z' })).toEqual({ blocked: expect.any(String) })
    expect(nextDeliveryStep({ ...d, status: 'delivered' })).toBeNull()
  })
})

describe('reservas', () => {
  const r: Reservation = { id: 'r1', customerName: 'A', phone: '', partySize: 2, at: localIso('2026-11-06', 1200), durationMin: 90, tableId: 't1', status: 'confirmed', notes: '', history: [] }
  it('evita reserva dupla na mesma mesa e janela', () => {
    expect(findReservationConflict([r], { tableId: 't1', at: localIso('2026-11-06', 1260), durationMin: 90 })).not.toBeNull()
    expect(findReservationConflict([r], { tableId: 't1', at: localIso('2026-11-06', 1290), durationMin: 90 })).toBeNull()
    expect(findReservationConflict([r], { tableId: 't2', at: r.at, durationMin: 90 })).toBeNull()
    expect(findReservationConflict([{ ...r, status: 'canceled' }], { tableId: 't1', at: r.at, durationMin: 90 })).toBeNull()
  })
})

describe('locais e transferências', () => {
  const state = { locations: [{ id: 'm', main: true }, { id: 'b', main: false }], transfers: [] } as unknown as Pick<ErpState, 'locations' | 'transfers'>
  const totals = new Map([['leite', 10]])
  it('enviado sai da origem e fica em trânsito; recebido entra no destino', () => {
    const sent = locationBalances({ ...state, transfers: [{ fromId: 'm', toId: 'b', status: 'sent', items: [{ ingredientId: 'leite', quantity: 4, received: null }] }] } as never, totals)
    expect(sent.byLocation.get('m')?.get('leite')).toBe(6)
    expect(sent.inTransit.get('leite')).toBe(4)
    expect(sent.byLocation.get('b')?.get('leite') ?? 0).toBe(0)
    const got = locationBalances({ ...state, transfers: [{ fromId: 'm', toId: 'b', status: 'received', items: [{ ingredientId: 'leite', quantity: 4, received: 4 }] }] } as never, totals)
    expect(got.byLocation.get('m')?.get('leite')).toBe(6)
    expect(got.byLocation.get('b')?.get('leite')).toBe(4)
  })
  it('origem sem saldo bloqueia o envio', () => {
    const b = locationBalances(state, totals)
    expect(transferShortfalls({ fromId: 'b', items: [{ ingredientId: 'leite', quantity: 1, received: null }] }, b)).toEqual(['leite'])
    expect(transferShortfalls({ fromId: 'm', items: [{ ingredientId: 'leite', quantity: 10, received: null }] }, b)).toEqual([])
  })
})

describe('permissões, notificações e aplicativos', () => {
  it('matriz só mostra permissões de áreas ligadas; papel Cozinha some sem KDS', () => {
    const moda = xp('RETAIL', 'FASHION', ['PHYSICAL'])
    const ids = visiblePermissions(moda).map((p) => p.id)
    expect(ids).not.toContain('agenda.manage')
    expect(ids).not.toContain('dining.manage')
    expect(assignableRoles(['owner', 'kitchen', 'cashier'], moda)).toEqual(['owner', 'cashier'])
  })
  it('notificação de área desligada some da lista, sem apagar o registro', () => {
    const beauty = xp('SERVICES', 'BEAUTY', ['PHYSICAL'])
    expect(availableNotificationKinds(beauty)).toContain('agenda')
    expect(availableNotificationKinds(beauty)).not.toContain('production')
    expect(isFromDisabledArea({ kind: 'production' }, beauty)).toBe(true)
    const all = [{ kind: 'production' as const }, { kind: 'agenda' as const }, { kind: 'system' as const }]
    expect(visibleNotifications(all, beauty).map((n) => n.kind)).toEqual(['agenda', 'system'])
    expect(all).toHaveLength(3)
  })
  it('menu de apps só lista o que está instalado; CRM externo só com URL válida — nunca inventa domínio', () => {
    expect(validateAppUrl('javascript:alert(1)')).toBeNull()
    expect(validateAppUrl('http://crm.exemplo.com')).toBeNull()
    expect(validateAppUrl('http://localhost:3001')).not.toBeNull()
    const ctx = { companyId: 'c1', installed: ['erp', 'crm', 'matrizlib'] as const, crmUrl: 'https://crm.exemplo.com', canUseCrm: true }
    expect(resolveApps(ctx).find((a) => a.appId === 'crm')?.destination).toBe('https://crm.exemplo.com/?company=c1')
    expect(resolveApps({ ...ctx, crmUrl: null }).find((a) => a.appId === 'crm')?.destination).toBe('/crm')
    expect(resolveApps({ ...ctx, crmUrl: 'http://evil.example' }).find((a) => a.appId === 'crm')?.destination).toBe('/crm')
    expect(resolveApps({ ...ctx, canUseCrm: false }).find((a) => a.appId === 'crm')?.status).toBe('no_permission')
    expect(resolveApps({ ...ctx, installed: ['erp'] }).map((a) => a.appId)).toEqual(['erp'])
    expect(resolveApps({ ...ctx, installed: ['erp', 'matrizlib'] }).map((a) => a.appId)).toEqual(['erp', 'matrizlib'])
  })
})

describe('mocks v4', () => {
  const seed = createSeed(NOW, { niche: 'MAINTENANCE' })
  it('seed coerente: entregas apontam para pedidos de delivery; agendas sem sobreposição', () => {
    for (const dl of seed.deliveries) expect(seed.orders.find((o) => o.id === dl.orderId)?.fulfillment).toBe('delivery')
    const holding = seed.appointments.filter((a) => ['scheduled', 'confirmed', 'in_service'].includes(a.status))
    for (const a of holding) expect(findAppointmentConflict(holding, { professionalId: a.professionalId, startAt: a.startAt, endAt: a.endAt, bufferMin: 0 }, a.id)).toBeNull()
    for (const a of seed.appointments) expect(seed.services.some((s) => s.id === a.serviceId)).toBe(true)
  })
  it('catálogo de serviços segue o nicho', () => {
    expect(seed.services.map((s) => s.name)).toContain('Visita técnica')
    expect(createSeed(NOW, { niche: 'BEAUTY' }).services.map((s) => s.name)).toContain('Corte feminino')
  })
  it('saldos por local nunca ficam negativos no seed', () => {
    const d = derive(seed)
    const b = locationBalances(seed, new Map([...d.ingredientById.values()].map((i) => [i.id, i.balance])))
    for (const [, m] of b.byLocation) for (const [, q] of m) expect(q).toBeGreaterThanOrEqual(0)
  })
  it('migração v3 → v4 preserva registros e preenche as novas áreas', () => {
    const v3 = { ...seed, schema: 3, orders: seed.orders.slice(0, 5) } as Partial<ErpState>
    delete v3.services
    delete v3.deliveries
    delete v3.operations
    const migrated = migrateV3(v3 as ErpState, seed)
    expect(migrated.schema).toBe(seed.schema)
    expect(migrated.orders).toHaveLength(5)
    expect(migrated.services.length).toBeGreaterThan(0)
    expect(migrated.deliveries.every((dl) => migrated.orders.some((o) => o.id === dl.orderId))).toBe(true)
    expect(migrated.notificationPrefs.channels.agenda).toBeDefined()
  })
})

describe('horário local', () => {
  it('converte ida e volta e calcula semana', () => {
    const iso = localIso('2026-11-06', 9 * 60 + 30)
    expect(localDay(iso)).toBe('2026-11-06')
    expect(localMinutes(iso)).toBe(570)
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(weekStart('2026-11-08')).toBe('2026-11-02')
  })
})
