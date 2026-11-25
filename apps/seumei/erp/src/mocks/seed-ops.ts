import type { BusinessNiche } from '@/domain/onboarding/contracts'
import type {
  AppNotification,
  Appointment,
  AppointmentStatus,
  Courier,
  Customer,
  Delivery,
  DeliveryStatus,
  DeliveryZone,
  Device,
  DiningTable,
  ErpState,
  IntegrationState,
  Order,
  Professional,
  Reservation,
  ServiceOffering,
  StockLocation,
  Transfer,
  WaitlistEntry,
} from './types'

/**
 * Seed for the operational families added after v3 (agenda, delivery, dining room,
 * locations, devices, integrations). Deterministic and relative to `now`, like seed.ts.
 * Service catalog and professionals follow the onboarding niche so a beauty salon,
 * a maintenance company and a consultancy each see plausible data.
 */

export type OpsSlice = Pick<
  ErpState,
  'services' | 'professionals' | 'appointments' | 'deliveryZones' | 'couriers' | 'deliveries' | 'tables' | 'reservations' | 'waitlist' | 'locations' | 'transfers' | 'devices' | 'integrations' | 'operations'
>

const SERVICE_SETS: Record<'BEAUTY' | 'MAINTENANCE' | 'PROFESSIONAL', { services: Omit<ServiceOffering, 'professionalIds' | 'active'>[]; pros: Omit<Professional, 'status'>[] }> = {
  BEAUTY: {
    services: [
      { id: 'svc_corte', name: 'Corte feminino', description: 'Lavagem, corte e finalização.', durationMin: 60, bufferMin: 10, priceCents: 9000 },
      { id: 'svc_escova', name: 'Escova modelada', description: 'Escova com finalização térmica.', durationMin: 45, bufferMin: 5, priceCents: 6000 },
      { id: 'svc_color', name: 'Coloração', description: 'Coloração completa com tonalizante.', durationMin: 120, bufferMin: 15, priceCents: 22000 },
      { id: 'svc_mani', name: 'Manicure', description: 'Cutilagem e esmaltação.', durationMin: 40, bufferMin: 5, priceCents: 4000 },
      { id: 'svc_barba', name: 'Barba', description: 'Toalha quente e navalha.', durationMin: 30, bufferMin: 5, priceCents: 4500 },
    ],
    pros: [
      { id: 'pro_carla', name: 'Carla Menezes', specialty: 'Cabelo e coloração', workStart: '09:00', workEnd: '18:00' },
      { id: 'pro_renan', name: 'Renan Duarte', specialty: 'Corte e barba', workStart: '10:00', workEnd: '19:00' },
      { id: 'pro_lia', name: 'Lia Okada', specialty: 'Unhas', workStart: '09:00', workEnd: '17:00' },
    ],
  },
  MAINTENANCE: {
    services: [
      { id: 'svc_visita', name: 'Visita técnica', description: 'Diagnóstico no local, até 1 h.', durationMin: 60, bufferMin: 30, priceCents: 12000 },
      { id: 'svc_ar', name: 'Instalação de ar-condicionado', description: 'Split até 12.000 BTUs.', durationMin: 180, bufferMin: 30, priceCents: 45000 },
      { id: 'svc_prev', name: 'Manutenção preventiva', description: 'Limpeza e checagem completa.', durationMin: 90, bufferMin: 30, priceCents: 22000 },
      { id: 'svc_eletrica', name: 'Reparo elétrico', description: 'Tomadas, disjuntores e iluminação.', durationMin: 60, bufferMin: 30, priceCents: 16000 },
    ],
    pros: [
      { id: 'pro_joao', name: 'João Batista', specialty: 'Refrigeração', workStart: '08:00', workEnd: '17:00' },
      { id: 'pro_wesley', name: 'Wesley Nunes', specialty: 'Elétrica', workStart: '08:00', workEnd: '17:00' },
      { id: 'pro_sueli', name: 'Sueli Prado', specialty: 'Manutenção geral', workStart: '09:00', workEnd: '18:00' },
    ],
  },
  PROFESSIONAL: {
    services: [
      { id: 'svc_consult', name: 'Consultoria (1 h)', description: 'Sessão individual por vídeo ou presencial.', durationMin: 60, bufferMin: 15, priceCents: 25000 },
      { id: 'svc_diag', name: 'Sessão de diagnóstico', description: 'Levantamento inicial e plano.', durationMin: 90, bufferMin: 15, priceCents: 38000 },
      { id: 'svc_docs', name: 'Revisão de documentos', description: 'Análise e parecer por escrito.', durationMin: 45, bufferMin: 15, priceCents: 18000 },
      { id: 'svc_retorno', name: 'Retorno', description: 'Acompanhamento de até 30 min.', durationMin: 30, bufferMin: 10, priceCents: 12000 },
    ],
    pros: [
      { id: 'pro_helena', name: 'Helena Vaz', specialty: 'Finanças', workStart: '09:00', workEnd: '18:00' },
      { id: 'pro_otavio', name: 'Otávio Lins', specialty: 'Jurídico', workStart: '10:00', workEnd: '19:00' },
    ],
  },
}

export const NEW_NOTIFICATION_CHANNELS = {
  agenda: { inApp: true, email: false, push: true },
  delivery: { inApp: true, email: false, push: true },
  integrations: { inApp: true, email: true, push: false },
} as const

/**
 * v3 → v4: keeps every existing record and only fills the new slices from a fresh seed.
 * Nothing the person created or changed is lost.
 */
export function migrateV3(old: ErpState, fresh: ErpState): ErpState {
  const keys = ['services', 'professionals', 'appointments', 'deliveryZones', 'couriers', 'deliveries', 'tables', 'reservations', 'waitlist', 'locations', 'transfers', 'devices', 'integrations', 'operations'] as const
  const next: ErpState = { ...old, schema: fresh.schema }
  for (const k of keys) if (next[k] === undefined) (next as unknown as Record<string, unknown>)[k] = fresh[k]
  next.deliveries = next.deliveries.filter((d) => old.orders.some((o) => o.id === d.orderId))
  next.notificationPrefs = { ...old.notificationPrefs, channels: { ...NEW_NOTIFICATION_CHANNELS, ...old.notificationPrefs.channels } }
  return next
}

function serviceSetFor(niche: BusinessNiche | null | undefined) {
  if (niche === 'MAINTENANCE') return SERVICE_SETS.MAINTENANCE
  if (niche === 'PROFESSIONAL') return SERVICE_SETS.PROFESSIONAL
  return SERVICE_SETS.BEAUTY
}

export function createOpsSeed(input: {
  nowMs: number
  at: (day: number, h: number, m?: number) => string
  minsAgo: (m: number) => string
  rnd: () => number
  orders: Order[]
  customers: Pick<Customer, 'id' | 'name'>[]
  niche?: BusinessNiche | null
}): { slice: OpsSlice; notifications: AppNotification[] } {
  const { nowMs, at, minsAgo, rnd, orders, customers } = input
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)]

  /* ---------- Services & agenda ---------- */
  const set = serviceSetFor(input.niche)
  const professionals: Professional[] = set.pros.map((p) => ({ ...p, status: 'active' }))
  const services: ServiceOffering[] = set.services.map((s, i) => ({
    ...s,
    active: true,
    professionalIds: professionals.filter((_, pi) => (i + pi) % 3 !== 2 || professionals.length < 3).map((p) => p.id),
  }))
  const appointments: Appointment[] = []
  let seq = 310
  for (let day = -3; day <= 6; day++) {
    for (const pro of professionals) {
      const [startH] = pro.workStart.split(':').map(Number)
      const [endH] = pro.workEnd.split(':').map(Number)
      let cursor = startH * 60 + (rnd() < 0.5 ? 0 : 30)
      const offered = services.filter((s) => s.professionalIds.includes(pro.id))
      while (cursor < endH * 60 - 60 && offered.length) {
        if (rnd() < 0.35) {
          cursor += 30
          continue
        }
        const svc = pick(offered)
        const startAt = at(day, Math.floor(cursor / 60), cursor % 60)
        const startMs = new Date(startAt).getTime()
        const endMs = startMs + svc.durationMin * 60_000
        if (Math.floor((cursor + svc.durationMin) / 60) >= endH + 1) break
        const c = pick(customers)
        let status: AppointmentStatus
        const r = rnd()
        if (endMs < nowMs) status = r < 0.08 ? 'no_show' : r < 0.14 ? 'canceled' : 'completed'
        else if (startMs <= nowMs) status = 'in_service'
        else status = day <= 1 ? (r < 0.6 ? 'confirmed' : 'scheduled') : r < 0.25 ? 'confirmed' : 'scheduled'
        const created = new Date(startMs - (2 + Math.floor(rnd() * 6)) * 86_400_000).toISOString()
        const history: Appointment['history'] = [{ at: created, text: 'Agendado por WhatsApp (registro manual)', actorId: 'mbr_juliana' }]
        if (status === 'confirmed' || status === 'completed' || status === 'in_service') history.unshift({ at: new Date(startMs - 86_400_000).toISOString(), text: 'Presença confirmada', actorId: 'mbr_juliana', tone: 'info' })
        if (status === 'in_service') history.unshift({ at: startAt, text: 'Atendimento iniciado', actorId: null, tone: 'info' })
        if (status === 'completed') history.unshift({ at: new Date(endMs).toISOString(), text: 'Atendimento concluído', actorId: null, tone: 'success' })
        if (status === 'no_show') history.unshift({ at: new Date(startMs + 20 * 60_000).toISOString(), text: 'Falta registrada: cliente não compareceu', actorId: 'mbr_juliana', tone: 'warning' })
        if (status === 'canceled') history.unshift({ at: new Date(startMs - 3 * 3600_000).toISOString(), text: 'Cancelado: cliente pediu para remarcar depois', actorId: 'mbr_juliana', tone: 'danger' })
        const paid = status === 'completed' && rnd() < 0.85
        if (paid) history.unshift({ at: new Date(endMs + 5 * 60_000).toISOString(), text: 'Pagamento registrado', actorId: 'mbr_juliana', tone: 'success' })
        appointments.push({
          id: `apt_${seq}`,
          code: `AG-${seq}`,
          customerId: c.id,
          customerName: c.name,
          serviceId: svc.id,
          professionalId: pro.id,
          startAt,
          endAt: new Date(endMs).toISOString(),
          status,
          paymentStatus: paid ? 'paid' : 'pending',
          priceCents: svc.priceCents,
          notes: rnd() < 0.15 ? 'Prefere ser chamada pelo WhatsApp.' : '',
          reason: status === 'canceled' ? 'Cliente pediu para remarcar depois' : status === 'no_show' ? 'Não compareceu' : null,
          history,
        })
        seq++
        cursor += svc.durationMin + svc.bufferMin + (rnd() < 0.4 ? 30 : 0)
      }
    }
  }

  /* ---------- Delivery ---------- */
  const deliveryZones: DeliveryZone[] = [
    { id: 'zon_vm', name: 'Vila Mariana', neighborhoods: ['Vila Mariana', 'Paraíso'], feeCents: 600, etaMin: 25, active: true },
    { id: 'zon_moema', name: 'Moema e Ibirapuera', neighborhoods: ['Moema', 'Ibirapuera'], feeCents: 900, etaMin: 35, active: true },
    { id: 'zon_saude', name: 'Saúde e Aclimação', neighborhoods: ['Saúde', 'Aclimação'], feeCents: 1100, etaMin: 40, active: true },
    { id: 'zon_ipiranga', name: 'Ipiranga', neighborhoods: ['Ipiranga'], feeCents: 1500, etaMin: 50, active: false },
  ]
  const couriers: Courier[] = [
    { id: 'cou_edu', name: 'Eduardo Ramos', phone: '(11) 97777-1010', vehicle: 'moto', status: 'busy', partner: false },
    { id: 'cou_kat', name: 'Kátia Lopes', phone: '(11) 96666-2020', vehicle: 'bike', status: 'available', partner: false },
    { id: 'cou_app', name: 'Parceiro de app (demonstração)', phone: '—', vehicle: 'moto', status: 'available', partner: true },
  ]
  const streets = ['Rua Joaquim Távora, 412', 'Rua Afonso Celso, 88', 'Av. Ibirapuera, 2300 ap 51', 'Rua Machado de Assis, 19', 'Rua Domingos de Morais, 2010', 'Rua Muniz de Souza, 300']
  const today = orders.filter((o) => o.channel !== 'counter' && nowMs - new Date(o.createdAt).getTime() < 6 * 3600_000 && o.status !== 'canceled')
  const live = today.slice(0, 4)
  for (const o of live) o.fulfillment = 'delivery'
  const deliveryOrders = [...live, ...orders.filter((o) => o.fulfillment === 'delivery' && !live.includes(o))].slice(0, 10)
  /** Today's deliveries are spread across the board so dispatch is never empty in the demo. */
  const LIVE_STAGES: { status: DeliveryStatus; ageMin: number }[] = [
    { status: 'awaiting_pick', ageMin: 6 },
    { status: 'ready', ageMin: 14 },
    { status: 'assigned', ageMin: 19 },
    { status: 'en_route', ageMin: 27 },
  ]
  const statusFor = (o: Order, i: number): DeliveryStatus => {
    if (i < live.length) return LIVE_STAGES[i].status
    if (o.status === 'canceled') return 'canceled'
    if (o.status === 'completed') return i === 6 ? 'failed' : 'delivered'
    if (o.status === 'ready') return i % 2 ? 'assigned' : 'ready'
    return 'awaiting_pick'
  }
  const deliveries: Delivery[] = deliveryOrders.map((o, i) => {
    const zone = deliveryZones[i % 3]
    const status = statusFor(o, i)
    const t0 = i < live.length ? nowMs - LIVE_STAGES[i].ageMin * 60_000 : new Date(o.createdAt).getTime()
    const createdAt = new Date(t0).toISOString()
    const tl: Delivery['timeline'] = [{ at: createdAt, text: 'Entrega criada a partir do pedido', actorId: null }]
    if (['ready', 'assigned', 'en_route', 'delivered', 'failed'].includes(status)) tl.unshift({ at: new Date(t0 + 12 * 60_000).toISOString(), text: 'Separado e pronto para despacho', actorId: 'mbr_bia', tone: 'info' })
    if (['assigned', 'en_route', 'delivered', 'failed'].includes(status)) tl.unshift({ at: new Date(t0 + 14 * 60_000).toISOString(), text: `Atribuído a ${couriers[i % 2].name}`, actorId: 'mbr_rafael' })
    if (['en_route', 'delivered', 'failed'].includes(status)) tl.unshift({ at: new Date(t0 + 16 * 60_000).toISOString(), text: 'Saiu para entrega', actorId: null, tone: 'info' })
    if (status === 'delivered') tl.unshift({ at: new Date(t0 + (16 + zone.etaMin) * 60_000).toISOString(), text: 'Entregue ao cliente', actorId: null, tone: 'success' })
    if (status === 'failed') tl.unshift({ at: new Date(t0 + (16 + zone.etaMin) * 60_000).toISOString(), text: 'Falha: ninguém atendeu no endereço', actorId: null, tone: 'danger' })
    return {
      id: `dlv_${o.number}`,
      orderId: o.id,
      address: { street: streets[i % streets.length], neighborhood: zone.neighborhoods[0], reference: i % 3 === 0 ? 'Portaria 24 h' : '' },
      zoneId: zone.id,
      feeCents: zone.feeCents,
      courierId: ['assigned', 'en_route', 'delivered', 'failed'].includes(status) ? couriers[i % 2].id : null,
      status,
      failReason: status === 'failed' ? 'Ninguém atendeu no endereço' : null,
      createdAt,
      timeline: tl,
    }
  })

  /* ---------- Dining room ---------- */
  const tables: DiningTable[] = Array.from({ length: 10 }, (_, i) => ({
    id: `tbl_${i + 1}`,
    label: `Mesa ${i + 1}`,
    seats: i < 4 ? 2 : i < 8 ? 4 : 6,
    area: i < 6 ? 'Salão' : 'Varanda',
    status: 'free' as const,
    since: null,
    partyName: null,
  }))
  Object.assign(tables[1], { status: 'occupied', since: minsAgo(38), partyName: 'Casal da janela' })
  Object.assign(tables[4], { status: 'occupied', since: minsAgo(12), partyName: 'Felipe Andrade' })
  Object.assign(tables[6], { status: 'cleaning', since: minsAgo(3), partyName: null })
  Object.assign(tables[8], { status: 'reserved', since: null, partyName: 'Aniversário Paulo' })
  const reservations: Reservation[] = [
    { id: 'rsv_1', customerName: 'Paulo Henrique', phone: '(11) 98888-1234', partySize: 6, at: at(0, 19, 30), durationMin: 120, tableId: 'tbl_9', status: 'confirmed', notes: 'Aniversário — trazem bolo', history: [{ at: at(-2, 11), text: 'Reserva criada por telefone', actorId: 'mbr_juliana' }, { at: at(-1, 10), text: 'Confirmada', actorId: 'mbr_juliana' }] },
    { id: 'rsv_2', customerName: 'Daniel Costa', phone: '(11) 97777-3311', partySize: 2, at: at(0, 20), durationMin: 90, tableId: 'tbl_2', status: 'booked', notes: '', history: [{ at: at(-1, 15), text: 'Reserva criada pela loja', actorId: null }] },
    { id: 'rsv_3', customerName: 'Grupo da firma', phone: '(11) 95555-0101', partySize: 4, at: at(1, 12, 30), durationMin: 90, tableId: 'tbl_6', status: 'booked', notes: 'Pedem nota fiscal', history: [{ at: at(0, 9), text: 'Reserva criada por WhatsApp', actorId: 'mbr_juliana' }] },
    { id: 'rsv_4', customerName: 'Ana Beatriz Moreira', phone: '(11) 99999-4545', partySize: 3, at: at(-1, 13), durationMin: 90, tableId: 'tbl_5', status: 'seated', notes: '', history: [{ at: at(-1, 13, 5), text: 'Cliente sentou na Mesa 5', actorId: 'mbr_bia' }] },
    { id: 'rsv_5', customerName: 'Leo Martins', phone: '(11) 94444-2121', partySize: 2, at: at(-1, 20), durationMin: 90, tableId: 'tbl_3', status: 'no_show', notes: '', history: [{ at: at(-1, 20, 25), text: 'Não compareceu (tolerância de 20 min)', actorId: 'mbr_bia' }] },
  ]
  const waitlist: WaitlistEntry[] = [
    { id: 'wl_1', name: 'Marcos', phone: '(11) 93333-1111', partySize: 4, joinedAt: minsAgo(18), status: 'waiting', calledAt: null, tableId: null },
    { id: 'wl_2', name: 'Isabela', phone: '(11) 92222-3333', partySize: 2, joinedAt: minsAgo(9), status: 'called', calledAt: minsAgo(2), tableId: null },
    { id: 'wl_3', name: 'Família Sato', phone: '(11) 91111-5555', partySize: 5, joinedAt: minsAgo(4), status: 'waiting', calledAt: null, tableId: null },
  ]

  /* ---------- Locations ---------- */
  const locations: StockLocation[] = [
    { id: 'loc_main', name: 'Loja Vila Mariana', kind: 'store', address: 'Rua Domingos de Morais, 1200', main: true, active: true },
    { id: 'loc_paraiso', name: 'Ponto Paraíso', kind: 'store', address: 'Rua Tutóia, 88', main: false, active: true },
    { id: 'loc_deposito', name: 'Depósito Saúde', kind: 'warehouse', address: 'Rua Loefgren, 1500 — box 12', main: false, active: true },
  ]
  const transfers: Transfer[] = [
    { id: 'trf_1', code: 'TR-101', fromId: 'loc_main', toId: 'loc_paraiso', items: [{ ingredientId: 'ing_leite', quantity: 6, received: 6 }, { ingredientId: 'ing_cafe', quantity: 1, received: 1 }], status: 'received', createdAt: at(-3, 9), sentAt: at(-3, 10), receivedAt: at(-3, 11, 20), notes: '', history: [{ at: at(-3, 11, 20), text: 'Recebido e conferido no Ponto Paraíso', actorId: 'mbr_tomas', tone: 'success' }, { at: at(-3, 10), text: 'Enviado', actorId: 'mbr_rafael' }, { at: at(-3, 9), text: 'Transferência criada', actorId: 'mbr_rafael' }] },
    { id: 'trf_2', code: 'TR-102', fromId: 'loc_main', toId: 'loc_paraiso', items: [{ ingredientId: 'ing_copo', quantity: 50, received: null }, { ingredientId: 'ing_acucar', quantity: 1, received: null }], status: 'sent', createdAt: minsAgo(140), sentAt: minsAgo(95), receivedAt: null, notes: 'Levado pelo Eduardo junto com as entregas', history: [{ at: minsAgo(95), text: 'Enviado', actorId: 'mbr_rafael' }, { at: minsAgo(140), text: 'Transferência criada', actorId: 'mbr_rafael' }] },
    { id: 'trf_3', code: 'TR-103', fromId: 'loc_main', toId: 'loc_deposito', items: [{ ingredientId: 'ing_farinha', quantity: 5, received: null }], status: 'draft', createdAt: minsAgo(30), sentAt: null, receivedAt: null, notes: '', history: [{ at: minsAgo(30), text: 'Rascunho criado', actorId: 'mbr_tomas' }] },
  ]

  /* ---------- Devices & integrations ---------- */
  const devices: Device[] = [
    { id: 'dev_print_balcao', name: 'Impressora do balcão', kind: 'printer', station: 'Balcão', locationId: 'loc_main', status: 'online', lastSeenAt: minsAgo(1), lastTest: { at: at(-1, 7), ok: true, note: 'Página de teste impressa' } },
    { id: 'dev_print_cozinha', name: 'Impressora da cozinha', kind: 'printer', station: 'Cozinha', locationId: 'loc_main', status: 'offline', lastSeenAt: minsAgo(52), lastTest: { at: minsAgo(55), ok: false, note: 'Sem resposta — verifique cabo e papel' } },
    { id: 'dev_kds', name: 'Tela da cozinha (KDS)', kind: 'kitchen_display', station: 'Cozinha', locationId: 'loc_main', status: 'online', lastSeenAt: minsAgo(0), lastTest: null },
    { id: 'dev_pickup', name: 'Display de retirada', kind: 'pickup_display', station: 'Balcão lateral', locationId: 'loc_main', status: 'online', lastSeenAt: minsAgo(0), lastTest: null },
    { id: 'dev_scanner', name: 'Leitor de código de barras', kind: 'scanner', station: 'Balcão', locationId: 'loc_main', status: 'not_configured', lastSeenAt: null, lastTest: null },
    { id: 'dev_scale', name: 'Balança', kind: 'scale', station: 'Estoque', locationId: 'loc_main', status: 'offline', lastSeenAt: at(-2, 18), lastTest: null },
    { id: 'dev_pos', name: 'Maquininha de cartão', kind: 'card_terminal', station: 'Balcão', locationId: 'loc_main', status: 'not_configured', lastSeenAt: null, lastTest: null },
  ]
  const integrations: IntegrationState[] = [
    { id: 'whatsapp', status: 'not_connected', connectedAt: null, logs: [] },
    { id: 'payments', status: 'coming_soon', connectedAt: null, logs: [] },
    { id: 'fiscal', status: 'coming_soon', connectedAt: null, logs: [] },
    { id: 'marketplace', status: 'not_connected', connectedAt: null, logs: [] },
    { id: 'accounting', status: 'demo', connectedAt: at(-10, 10), logs: [{ at: at(-1, 23), text: 'Exportação demonstrativa do dia gerada (nada foi enviado)', tone: 'info' }, { at: at(-10, 10), text: 'Conexão demonstrativa ativada', tone: 'success' }] },
    { id: 'crm_app', status: 'not_connected', connectedAt: null, logs: [] },
  ]

  const notifications: AppNotification[] = [
    { id: 'ntf_ops_1', kind: 'delivery', severity: 'warning', title: 'Entrega com falha', body: 'Ninguém atendeu no endereço. Combine nova tentativa com o cliente.', at: minsAgo(70), read: false, href: deliveries.find((d) => d.status === 'failed') ? `/erp/delivery/${deliveries.find((d) => d.status === 'failed')!.id}` : '/erp/delivery' },
    { id: 'ntf_ops_2', kind: 'agenda', severity: 'info', title: 'Falta registrada ontem', body: 'Um cliente não compareceu. Vale confirmar os próximos pelo WhatsApp.', at: at(-1, 18), read: false, href: '/erp/appointments?status=no_show' },
    { id: 'ntf_ops_3', kind: 'production', severity: 'warning', title: 'Impressora da cozinha sem resposta', body: 'Comandas não estão saindo na cozinha. Teste o dispositivo.', at: minsAgo(52), read: false, href: '/erp/settings/devices' },
  ]

  return {
    slice: {
      services,
      professionals,
      appointments,
      deliveryZones,
      couriers,
      deliveries,
      tables,
      reservations,
      waitlist,
      locations,
      transfers,
      devices,
      integrations,
      operations: { appointmentBufferMin: 10, allowDoubleBooking: false, reservationDurationMin: 90, deliveryMinOrderCents: 2500 },
    },
    notifications,
  }
}
