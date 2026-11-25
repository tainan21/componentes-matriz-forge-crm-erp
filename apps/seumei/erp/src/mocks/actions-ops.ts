import { canTransitionAppointment, findAppointmentConflict, findReservationConflict, locationBalances, nextDeliveryStep, transferShortfalls } from '@/domain/operations/rules'
import { bookableServices, bookingSettings, formatPhone, isValidPhone, slotsForProfessional } from '@/domain/operations/booking'
import { localDay as localDayOf } from '@/domain/operations/time'
import { validateGoal } from '@/domain/goals/goals'
import type { HomeEvent } from '@/domain/experience/home'
import { derive } from './selectors'
import type {
  AppNotification,
  AppointmentStatus,
  BookingSettings,
  ChecklistPhase,
  Goal,
  Courier,
  Delivery,
  DeliveryZone,
  ErpState,
  IntegrationId,
  Order,
  OperationsSettings,
  PaymentMethod,
  ReservationStatus,
  ServiceOffering,
  StockLocation,
  TableStatus,
} from './types'

/**
 * Actions for agenda, delivery, salão, locais, dispositivos e integrações.
 * Same contract as store.tsx: validate → commit (clone + audit) → notify. Returns a
 * result object instead of throwing so screens can show the exact problem.
 */

type Commit = (action: string, entity: { type: string; id: string; label: string } | null, mutate: (s: ErpState) => void, event?: HomeEvent, detail?: string | null) => void
export type OpResult = { ok: true; id?: string } | { ok: false; error: string }

interface Ctx {
  state: () => ErpState
  commit: Commit
  uid: (prefix: string) => string
  nowIso: () => string
  notify: (st: ErpState, n: Omit<AppNotification, 'id' | 'at' | 'read'>) => void
}

const fmtTime = (iso: string) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
const fmtDay = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

export function newDeliveryForOrder(order: Pick<Order, 'id' | 'createdAt'>, id: string): Delivery {
  return {
    id,
    orderId: order.id,
    address: { street: '', neighborhood: '', reference: '' },
    zoneId: null,
    feeCents: 0,
    courierId: null,
    status: 'awaiting_pick',
    failReason: null,
    createdAt: order.createdAt,
    timeline: [{ at: order.createdAt, text: 'Entrega criada a partir do pedido · endereço pendente', actorId: null }],
  }
}

export function createOpsActions({ state: s, commit, uid, nowIso, notify }: Ctx) {
  const STATUS_TEXT: Record<AppointmentStatus, string> = {
    scheduled: 'Agendado',
    confirmed: 'Presença confirmada',
    in_service: 'Atendimento iniciado',
    completed: 'Atendimento concluído',
    no_show: 'Falta registrada',
    canceled: 'Cancelado',
  }
  const svcName = (id: string) => s().services.find((x) => x.id === id)?.name ?? 'Serviço'

  return {
    /* ---------- Services & professionals ---------- */
    saveService(input: Omit<ServiceOffering, 'id'> & { id?: string }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Dê um nome ao serviço.' }
      if (input.durationMin < 5) return { ok: false, error: 'Duração mínima de 5 minutos.' }
      if (input.priceCents < 0) return { ok: false, error: 'Preço não pode ser negativo.' }
      if (input.professionalIds.length === 0) return { ok: false, error: 'Escolha pelo menos um profissional.' }
      const id = input.id ?? uid('svc')
      commit(input.id ? 'Editou serviço' : 'Criou serviço', { type: 'Serviço', id, label: input.name }, (st) => {
        const existing = st.services.find((x) => x.id === id)
        if (existing) Object.assign(existing, { ...input, id })
        else st.services.unshift({ ...input, id, name: input.name.trim() })
      })
      return { ok: true, id }
    },
    toggleService(id: string) {
      commit('Alterou disponibilidade de serviço', { type: 'Serviço', id, label: svcName(id) }, (st) => {
        const x = st.services.find((v) => v.id === id)
        if (x) x.active = !x.active
      })
    },
    saveProfessional(input: { id?: string; name: string; specialty: string; workStart: string; workEnd: string }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Informe o nome.' }
      if (input.workEnd <= input.workStart) return { ok: false, error: 'O fim do expediente precisa ser depois do início.' }
      const id = input.id ?? uid('pro')
      commit(input.id ? 'Editou profissional' : 'Cadastrou profissional', { type: 'Profissional', id, label: input.name }, (st) => {
        const p = st.professionals.find((x) => x.id === id)
        if (p) Object.assign(p, input, { id })
        else st.professionals.push({ ...input, id, name: input.name.trim(), status: 'active' })
      })
      return { ok: true, id }
    },
    setProfessionalStatus(id: string, status: 'active' | 'away') {
      commit(status === 'away' ? 'Marcou profissional como ausente' : 'Profissional de volta', { type: 'Profissional', id, label: s().professionals.find((p) => p.id === id)?.name ?? '' }, (st) => {
        const p = st.professionals.find((x) => x.id === id)
        if (p) p.status = status
      })
    },

    /* ---------- Appointments ---------- */
    createAppointment(input: { serviceId: string; professionalId: string; startAt: string; customerId: string | null; customerName: string; notes: string }): OpResult {
      const st0 = s()
      const svc = st0.services.find((x) => x.id === input.serviceId)
      const pro = st0.professionals.find((x) => x.id === input.professionalId)
      if (!svc || !svc.active) return { ok: false, error: 'Escolha um serviço ativo.' }
      if (!pro) return { ok: false, error: 'Escolha um profissional.' }
      if (pro.status === 'away') return { ok: false, error: `${pro.name} está marcada(o) como ausente.` }
      if (!svc.professionalIds.includes(pro.id)) return { ok: false, error: `${pro.name} não faz ${svc.name}.` }
      if (!input.customerName.trim()) return { ok: false, error: 'Informe o cliente.' }
      const endAt = new Date(new Date(input.startAt).getTime() + svc.durationMin * 60_000).toISOString()
      const conflict = st0.operations.allowDoubleBooking ? null : findAppointmentConflict(st0.appointments, { professionalId: pro.id, startAt: input.startAt, endAt, bufferMin: svc.bufferMin })
      if (conflict) return { ok: false, error: `${pro.name} já tem ${svc.name === svcName(conflict.serviceId) ? 'outro atendimento' : svcName(conflict.serviceId)} às ${fmtTime(conflict.startAt)} com ${conflict.customerName}.` }
      const id = uid('apt')
      const code = `AG-${310 + st0.appointments.length + 1}`
      commit('Criou agendamento', { type: 'Agendamento', id, label: `${code} · ${input.customerName}` }, (st) => {
        st.appointments.unshift({ id, code, customerId: input.customerId, customerName: input.customerName.trim(), serviceId: svc.id, professionalId: pro.id, startAt: input.startAt, endAt, status: 'scheduled', paymentStatus: 'pending', priceCents: svc.priceCents, notes: input.notes, reason: null, history: [{ at: nowIso(), text: `Agendado para ${fmtDay(input.startAt)} às ${fmtTime(input.startAt)}`, actorId: st.currentMemberId }] })
      }, 'appointment.created', `${svc.name} com ${pro.name}`)
      return { ok: true, id }
    },
    rescheduleAppointment(id: string, startAt: string, professionalId: string): OpResult {
      const st0 = s()
      const a = st0.appointments.find((x) => x.id === id)
      if (!a) return { ok: false, error: 'Agendamento não encontrado.' }
      if (!['scheduled', 'confirmed'].includes(a.status)) return { ok: false, error: 'Só dá para remarcar antes do atendimento começar.' }
      const svc = st0.services.find((x) => x.id === a.serviceId)
      const dur = new Date(a.endAt).getTime() - new Date(a.startAt).getTime()
      const endAt = new Date(new Date(startAt).getTime() + dur).toISOString()
      const conflict = st0.operations.allowDoubleBooking ? null : findAppointmentConflict(st0.appointments, { professionalId, startAt, endAt, bufferMin: svc?.bufferMin ?? 0 }, id)
      if (conflict) return { ok: false, error: `Horário ocupado: ${conflict.customerName} às ${fmtTime(conflict.startAt)}.` }
      commit('Remarcou agendamento', { type: 'Agendamento', id, label: a.code }, (st) => {
        const x = st.appointments.find((v) => v.id === id)!
        const prev = `${fmtDay(x.startAt)} ${fmtTime(x.startAt)}`
        x.startAt = startAt
        x.endAt = endAt
        x.professionalId = professionalId
        x.status = 'scheduled'
        x.history.unshift({ at: nowIso(), text: `Remarcado de ${prev} para ${fmtDay(startAt)} ${fmtTime(startAt)}`, actorId: st.currentMemberId, tone: 'info' })
      })
      return { ok: true }
    },
    setAppointmentStatus(id: string, to: AppointmentStatus, reason?: string): OpResult {
      const a = s().appointments.find((x) => x.id === id)
      if (!a) return { ok: false, error: 'Agendamento não encontrado.' }
      if (!canTransitionAppointment(a.status, to)) return { ok: false, error: 'Essa mudança não é permitida neste estado.' }
      if ((to === 'canceled' || to === 'no_show') && !reason?.trim()) return { ok: false, error: 'Informe o motivo.' }
      commit(STATUS_TEXT[to], { type: 'Agendamento', id, label: a.code }, (st) => {
        const x = st.appointments.find((v) => v.id === id)!
        x.status = to
        if (reason) x.reason = reason.trim()
        x.history.unshift({ at: nowIso(), text: reason ? `${STATUS_TEXT[to]}: ${reason.trim()}` : STATUS_TEXT[to], actorId: st.currentMemberId, tone: to === 'completed' ? 'success' : to === 'canceled' ? 'danger' : to === 'no_show' ? 'warning' : 'info' })
        if (to === 'no_show') notify(st, { kind: 'agenda', severity: 'info', title: `Falta: ${x.customerName}`, body: `${svcName(x.serviceId)} às ${fmtTime(x.startAt)}. O horário foi liberado.`, href: `/erp/appointments/${x.id}` })
      })
      return { ok: true }
    },
    /* ---------- Public booking link ---------- */
    saveBookingSettings(patch: Partial<BookingSettings>): OpResult {
      const next = { ...bookingSettings(s()), ...patch }
      if (next.minNoticeMin < 0 || next.minNoticeMin > 7 * 24 * 60) return { ok: false, error: 'Antecedência entre 0 e 7 dias.' }
      if (next.maxDaysAhead < 1 || next.maxDaysAhead > 90) return { ok: false, error: 'Janela entre 1 e 90 dias.' }
      if (![15, 30, 60].includes(next.slotStepMin)) return { ok: false, error: 'Intervalo inválido.' }
      commit('Atualizou link de agendamento', { type: 'Agenda', id: 'booking', label: 'Link de agendamento' }, (st) => {
        st.booking = next
      })
      return { ok: true }
    },
    /** Called by the public page. Re-validates everything: the page may be stale. */
    createOnlineBooking(input: { serviceId: string; professionalId: string; startAt: string; customerName: string; phone: string; notes: string }): OpResult & { code?: string } {
      const st0 = s()
      const cfg = bookingSettings(st0)
      if (!cfg.enabled) return { ok: false, error: 'O agendamento online está pausado no momento.' }
      const svc = bookableServices(st0.services, st0.professionals, cfg).find((x) => x.id === input.serviceId)
      const pro = st0.professionals.find((x) => x.id === input.professionalId)
      if (!svc || !pro) return { ok: false, error: 'Esse serviço não está disponível online.' }
      if (!input.customerName.trim() || input.customerName.trim().length < 2) return { ok: false, error: 'Informe seu nome.' }
      if (!isValidPhone(input.phone)) return { ok: false, error: 'Informe um WhatsApp com DDD.' }
      if (!input.startAt) return { ok: false, error: 'Escolha um horário.' }
      const free = slotsForProfessional({ service: svc, professional: pro, appointments: st0.appointments, day: localDayOf(input.startAt), nowMs: Date.now(), settings: cfg })
      if (!free.some((x) => x.startAt === input.startAt)) return { ok: false, error: 'Esse horário acabou de ser ocupado. Escolha outro.' }
      const digits = input.phone.replace(/\D/g, '')
      const existing = st0.customers.find((c) => !c.mergedInto && c.phone?.replace(/\D/g, '') === digits)
      const customerId = existing?.id ?? uid('cus')
      const id = uid('apt')
      const code = `AG-${310 + st0.appointments.length + 1}`
      const endAt = new Date(Date.parse(input.startAt) + svc.durationMin * 60_000).toISOString()
      const name = input.customerName.trim()
      commit('Recebeu agendamento online', { type: 'Agendamento', id, label: `${code} · ${name}` }, (st) => {
        if (!existing) st.customers.unshift({ id: customerId, name, phone: formatPhone(digits), email: null, preferredChannel: 'whatsapp', tags: ['agendamento online'], consent: { marketing: null, updatedAt: null, source: null }, stage: 'new', notes: [], nextAction: null, source: 'manual', createdAt: nowIso(), mergedInto: null })
        st.appointments.unshift({ id, code, customerId, customerName: name, customerPhone: formatPhone(digits), serviceId: svc.id, professionalId: pro.id, startAt: input.startAt, endAt, status: cfg.autoConfirm ? 'confirmed' : 'scheduled', paymentStatus: 'pending', priceCents: svc.priceCents, notes: input.notes.trim(), reason: null, source: 'online', history: [{ at: nowIso(), text: `Agendado pelo link público para ${fmtDay(input.startAt)} às ${fmtTime(input.startAt)}${cfg.autoConfirm ? ' · confirmado automaticamente' : ''}`, actorId: null, tone: 'info' }] })
        notify(st, { kind: 'agenda', severity: 'info', title: `Novo agendamento online: ${name}`, body: `${svc.name} com ${pro.name} · ${fmtDay(input.startAt)} às ${fmtTime(input.startAt)}${existing ? '' : ' · cliente novo'}`, href: `/erp/appointments/${id}` })
      }, undefined, `${svc.name} com ${pro.name} · link público`)
      return { ok: true, id, code }
    },
    /** Customer-side cancel from the confirmation screen. Phone is the proof of ownership. */
    cancelOnlineBooking(id: string, phone: string): OpResult {
      const a = s().appointments.find((x) => x.id === id)
      if (!a || a.source !== 'online') return { ok: false, error: 'Agendamento não encontrado.' }
      if ((a.customerPhone ?? '').replace(/\D/g, '') !== phone.replace(/\D/g, '')) return { ok: false, error: 'O telefone não confere.' }
      if (!['scheduled', 'confirmed'].includes(a.status)) return { ok: false, error: 'Esse agendamento não pode mais ser cancelado online.' }
      commit('Cliente cancelou agendamento online', { type: 'Agendamento', id, label: a.code }, (st) => {
        const x = st.appointments.find((v) => v.id === id)!
        x.status = 'canceled'
        x.reason = 'Cancelado pelo cliente no link'
        x.history.unshift({ at: nowIso(), text: 'Cancelado pelo cliente no link público', actorId: null, tone: 'danger' })
        notify(st, { kind: 'agenda', severity: 'warning', title: `Cancelamento online: ${x.customerName}`, body: `${svcName(x.serviceId)} às ${fmtTime(x.startAt)}. O horário foi liberado.`, href: `/erp/appointments/${x.id}` })
      })
      return { ok: true }
    },

    /* ---------- Goals ---------- */
    saveGoal(input: Omit<Goal, 'id' | 'createdAt' | 'createdBy' | 'archived'> & { id?: string }): OpResult {
      const err = validateGoal(input)
      if (err) return { ok: false, error: err }
      const id = input.id ?? uid('goal')
      commit(input.id ? 'Editou meta' : 'Criou meta', { type: 'Meta', id, label: input.name.trim() }, (st) => {
        st.goals ??= []
        const g = st.goals.find((x) => x.id === id)
        if (g) Object.assign(g, { ...input, id, name: input.name.trim() })
        else st.goals.unshift({ ...input, id, name: input.name.trim(), archived: false, createdAt: nowIso(), createdBy: st.currentMemberId })
      })
      return { ok: true, id }
    },
    setGoalArchived(id: string, archived: boolean) {
      commit(archived ? 'Arquivou meta' : 'Reativou meta', { type: 'Meta', id, label: s().goals?.find((g) => g.id === id)?.name ?? 'Meta' }, (st) => {
        const g = st.goals?.find((x) => x.id === id)
        if (g) g.archived = archived
      })
    },
    deleteGoal(id: string) {
      commit('Excluiu meta', { type: 'Meta', id, label: s().goals?.find((g) => g.id === id)?.name ?? 'Meta' }, (st) => {
        st.goals = (st.goals ?? []).filter((g) => g.id !== id)
      })
    },

    /* ---------- Daily checklist ---------- */
    toggleChecklistItem(day: string, itemId: string) {
      commit('Marcou item do checklist', null, (st) => {
        st.checklistDays ??= []
        let d = st.checklistDays.find((x) => x.day === day)
        if (!d) {
          d = { day, checks: {}, signOffs: [] }
          st.checklistDays = [d, ...st.checklistDays].slice(0, 60)
        }
        if (d.checks[itemId]) delete d.checks[itemId]
        else d.checks[itemId] = { at: nowIso(), by: st.currentMemberId }
      })
    },
    addChecklistItem(phase: ChecklistPhase, label: string): OpResult {
      if (label.trim().length < 3) return { ok: false, error: 'Descreva o item (mín. 3 letras).' }
      if ((s().checklistItems ?? []).filter((i) => i.phase === phase).length >= 12) return { ok: false, error: 'Máximo de 12 itens próprios por etapa.' }
      const id = uid('chk')
      commit('Adicionou item ao checklist', { type: 'Checklist', id, label: label.trim() }, (st) => {
        st.checklistItems = [...(st.checklistItems ?? []), { id, phase, label: label.trim() }]
      })
      return { ok: true, id }
    },
    removeChecklistItem(id: string) {
      commit('Removeu item do checklist', { type: 'Checklist', id, label: s().checklistItems?.find((i) => i.id === id)?.label ?? 'Item' }, (st) => {
        st.checklistItems = (st.checklistItems ?? []).filter((i) => i.id !== id)
      })
    },
    signOffChecklist(day: string, phase: ChecklistPhase, pending: number, note: string): OpResult {
      if (pending > 0 && !note.trim()) return { ok: false, error: 'Há itens pendentes: explique o motivo para assinar mesmo assim.' }
      const label = phase === 'open' ? 'Abertura' : phase === 'run' ? 'Durante o dia' : 'Fechamento'
      commit(`Assinou ${label.toLowerCase()} do dia`, { type: 'Checklist', id: day, label: `${label} ${day.split('-').reverse().join('/')}` }, (st) => {
        st.checklistDays ??= []
        let d = st.checklistDays.find((x) => x.day === day)
        if (!d) {
          st.checklistDays.unshift({ day, checks: {}, signOffs: [] })
          d = st.checklistDays[0]
        }
        d.signOffs = [...d.signOffs.filter((x) => x.phase !== phase), { phase, at: nowIso(), by: st.currentMemberId, pending, note: note.trim() }]
      }, undefined, pending ? `${pending} pendente(s): ${note.trim()}` : 'Tudo concluído')
      return { ok: true }
    },

    /* ---------- Birthdays & reactivation ---------- */
    setCustomerBirthday(id: string, birthday: string | null): OpResult {
      if (birthday && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(birthday)) return { ok: false, error: 'Data inválida.' }
      commit('Registrou aniversário', { type: 'Cliente', id, label: s().customers.find((c) => c.id === id)?.name ?? 'Cliente' }, (st) => {
        const c = st.customers.find((x) => x.id === id)
        if (c) c.birthday = birthday
      })
      return { ok: true }
    },
    saveMessageTemplates(t: { birthday: string; reactivation: string }): OpResult {
      if (!t.birthday.includes('{nome}') || !t.reactivation.includes('{nome}')) return { ok: false, error: 'Mantenha {nome} nas mensagens para personalizar.' }
      commit('Editou mensagens de relacionamento', { type: 'Relacionamento', id: 'templates', label: 'Mensagens' }, (st) => {
        st.messageTemplates = { birthday: t.birthday.trim(), reactivation: t.reactivation.trim() }
      })
      return { ok: true }
    },
    logOutreach(customerId: string, kind: 'birthday' | 'reactivation') {
      commit(kind === 'birthday' ? 'Enviou parabéns' : 'Enviou mensagem de reativação', { type: 'Cliente', id: customerId, label: s().customers.find((c) => c.id === customerId)?.name ?? 'Cliente' }, (st) => {
        st.customers.find((x) => x.id === customerId)?.notes.unshift({ id: uid('note'), at: nowIso(), text: kind === 'birthday' ? 'Mensagem de aniversário aberta no WhatsApp' : 'Mensagem de reativação aberta no WhatsApp', actorId: st.currentMemberId })
      })
    },

    /** Records the payment of a completed service. Separate step: completing ≠ receiving. */
    payAppointment(id: string, method: PaymentMethod): OpResult {
      const a = s().appointments.find((x) => x.id === id)
      if (!a) return { ok: false, error: 'Agendamento não encontrado.' }
      if (a.status !== 'completed') return { ok: false, error: 'Conclua o atendimento antes de registrar o pagamento.' }
      if (a.paymentStatus === 'paid') return { ok: false, error: 'Pagamento já registrado.' }
      commit('Registrou pagamento de atendimento', { type: 'Agendamento', id, label: a.code }, (st) => {
        const x = st.appointments.find((v) => v.id === id)!
        const t = nowIso()
        x.paymentStatus = 'paid'
        x.history.unshift({ at: t, text: 'Pagamento registrado', actorId: st.currentMemberId, tone: 'success' })
        st.finance.unshift({ id: uid('fin'), kind: 'receipt', description: `${svcName(x.serviceId)} · ${x.customerName}`, amountCents: x.priceCents, status: 'confirmed', source: { type: 'appointment', id: x.id }, category: 'Serviços', competenceDate: x.startAt, dueDate: null, paymentDate: t, method, simulated: false, history: [{ at: t, text: `Recebido do atendimento ${x.code}`, actorId: st.currentMemberId }] })
      }, undefined, `${method}`)
      return { ok: true }
    },

    /* ---------- Delivery ---------- */
    updateDeliveryAddress(id: string, input: { street: string; neighborhood: string; reference: string; zoneId: string }): OpResult {
      const zone = s().deliveryZones.find((z) => z.id === input.zoneId)
      if (!input.street.trim()) return { ok: false, error: 'Informe o endereço.' }
      if (!zone) return { ok: false, error: 'Escolha a região.' }
      if (!zone.active) return { ok: false, error: `A região ${zone.name} está pausada.` }
      commit('Atualizou endereço de entrega', { type: 'Entrega', id, label: id }, (st) => {
        const d = st.deliveries.find((x) => x.id === id)
        if (!d) return
        d.address = { street: input.street.trim(), neighborhood: input.neighborhood.trim(), reference: input.reference.trim() }
        d.zoneId = zone.id
        d.feeCents = zone.feeCents
        d.timeline.unshift({ at: nowIso(), text: `Endereço definido · ${zone.name} (taxa separada do pedido)`, actorId: st.currentMemberId })
      })
      return { ok: true }
    },
    assignCourier(id: string, courierId: string): OpResult {
      const c = s().couriers.find((x) => x.id === courierId)
      if (!c) return { ok: false, error: 'Escolha um entregador.' }
      if (c.status === 'off') return { ok: false, error: `${c.name} está fora de serviço.` }
      commit('Atribuiu entregador', { type: 'Entrega', id, label: id }, (st) => {
        const d = st.deliveries.find((x) => x.id === id)
        if (!d) return
        d.courierId = courierId
        if (d.status === 'ready') d.status = 'assigned'
        d.timeline.unshift({ at: nowIso(), text: `Atribuído a ${c.name}`, actorId: st.currentMemberId })
        const cc = st.couriers.find((x) => x.id === courierId)
        if (cc && !cc.partner) cc.status = 'busy'
      })
      return { ok: true }
    },
    advanceDelivery(id: string): OpResult {
      const d = s().deliveries.find((x) => x.id === id)
      if (!d) return { ok: false, error: 'Entrega não encontrada.' }
      const step = nextDeliveryStep(d)
      if (!step) return { ok: false, error: 'Esta entrega já foi encerrada.' }
      if ('blocked' in step) return { ok: false, error: step.blocked }
      const text = { awaiting_pick: '', ready: 'Separado e pronto para despacho', assigned: 'Entregador confirmado', en_route: 'Saiu para entrega', delivered: 'Entregue ao cliente', failed: '', canceled: '' }[step.to]
      commit(text, { type: 'Entrega', id, label: id }, (st) => {
        const x = st.deliveries.find((v) => v.id === id)!
        x.status = step.to
        x.timeline.unshift({ at: nowIso(), text, actorId: st.currentMemberId, tone: step.to === 'delivered' ? 'success' : 'info' })
        if (step.to === 'delivered') {
          const o = st.orders.find((v) => v.id === x.orderId)
          if (o && o.status !== 'canceled') {
            o.status = 'completed'
            o.completedAt = nowIso()
            o.timeline.push({ at: nowIso(), text: 'Entregue pelo delivery', actorId: st.currentMemberId, tone: 'success' })
          }
          const c = st.couriers.find((v) => v.id === x.courierId)
          if (c && !c.partner && !st.deliveries.some((v) => v.id !== x.id && v.courierId === c.id && ['assigned', 'en_route'].includes(v.status))) c.status = 'available'
        }
      })
      return { ok: true }
    },
    failDelivery(id: string, reason: string): OpResult {
      if (!reason.trim()) return { ok: false, error: 'Informe o motivo da falha.' }
      commit('Registrou falha na entrega', { type: 'Entrega', id, label: id }, (st) => {
        const d = st.deliveries.find((x) => x.id === id)
        if (!d) return
        d.status = 'failed'
        d.failReason = reason.trim()
        d.timeline.unshift({ at: nowIso(), text: `Falha: ${reason.trim()}`, actorId: st.currentMemberId, tone: 'danger' })
        const c = st.couriers.find((v) => v.id === d.courierId)
        if (c && !c.partner) c.status = 'available'
        notify(st, { kind: 'delivery', severity: 'warning', title: 'Entrega com falha', body: reason.trim(), href: `/erp/delivery/${d.id}` })
      })
      return { ok: true }
    },
    retryDelivery(id: string) {
      commit('Reabriu entrega para nova tentativa', { type: 'Entrega', id, label: id }, (st) => {
        const d = st.deliveries.find((x) => x.id === id)
        if (!d || d.status !== 'failed') return
        d.status = 'ready'
        d.courierId = null
        d.timeline.unshift({ at: nowIso(), text: 'Nova tentativa: voltou para despacho', actorId: st.currentMemberId, tone: 'info' })
      })
    },
    saveZone(input: Omit<DeliveryZone, 'id'> & { id?: string }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Dê um nome à região.' }
      if (input.feeCents < 0 || input.etaMin < 5) return { ok: false, error: 'Taxa não pode ser negativa e o prazo mínimo é 5 min.' }
      const id = input.id ?? uid('zon')
      commit(input.id ? 'Editou região de entrega' : 'Criou região de entrega', { type: 'Região', id, label: input.name }, (st) => {
        const z = st.deliveryZones.find((x) => x.id === id)
        if (z) Object.assign(z, input, { id })
        else st.deliveryZones.push({ ...input, id })
      })
      return { ok: true, id }
    },
    toggleZone(id: string) {
      commit('Alterou região de entrega', { type: 'Região', id, label: s().deliveryZones.find((z) => z.id === id)?.name ?? '' }, (st) => {
        const z = st.deliveryZones.find((x) => x.id === id)
        if (z) z.active = !z.active
      })
    },
    saveCourier(input: Omit<Courier, 'id' | 'status'> & { id?: string }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Informe o nome.' }
      const id = input.id ?? uid('cou')
      commit(input.id ? 'Editou entregador' : 'Cadastrou entregador', { type: 'Entregador', id, label: input.name }, (st) => {
        const c = st.couriers.find((x) => x.id === id)
        if (c) Object.assign(c, input, { id })
        else st.couriers.push({ ...input, id, status: 'available' })
      })
      return { ok: true, id }
    },
    setCourierStatus(id: string, status: Courier['status']) {
      commit('Alterou disponibilidade do entregador', { type: 'Entregador', id, label: s().couriers.find((c) => c.id === id)?.name ?? '' }, (st) => {
        const c = st.couriers.find((x) => x.id === id)
        if (c) c.status = status
      })
    },

    /* ---------- Salão ---------- */
    setTableStatus(id: string, status: TableStatus, partyName: string | null = null) {
      commit(status === 'free' ? 'Liberou mesa' : status === 'cleaning' ? 'Mesa em limpeza' : status === 'occupied' ? 'Ocupou mesa' : 'Reservou mesa', { type: 'Mesa', id, label: s().tables.find((t) => t.id === id)?.label ?? id }, (st) => {
        const t = st.tables.find((x) => x.id === id)
        if (!t) return
        t.status = status
        t.since = status === 'free' ? null : nowIso()
        t.partyName = status === 'occupied' || status === 'reserved' ? partyName : null
      })
    },
    createReservation(input: { customerName: string; phone: string; partySize: number; at: string; tableId: string | null; notes: string }): OpResult {
      const st0 = s()
      if (!input.customerName.trim()) return { ok: false, error: 'Informe o nome da reserva.' }
      if (input.partySize < 1) return { ok: false, error: 'Pelo menos 1 pessoa.' }
      if (new Date(input.at).getTime() < Date.now() - 5 * 60_000) return { ok: false, error: 'Escolha um horário no futuro.' }
      const table = input.tableId ? st0.tables.find((t) => t.id === input.tableId) : null
      if (table && table.seats < input.partySize) return { ok: false, error: `${table.label} tem ${table.seats} lugares.` }
      const durationMin = st0.operations.reservationDurationMin
      const conflict = findReservationConflict(st0.reservations, { tableId: input.tableId, at: input.at, durationMin })
      if (conflict) return { ok: false, error: `${table?.label} já está reservada para ${conflict.customerName} às ${fmtTime(conflict.at)}.` }
      const id = uid('rsv')
      commit('Criou reserva', { type: 'Reserva', id, label: input.customerName }, (st) => {
        st.reservations.unshift({ ...input, id, customerName: input.customerName.trim(), durationMin, status: 'booked', history: [{ at: nowIso(), text: `Reserva para ${input.partySize} em ${fmtDay(input.at)} às ${fmtTime(input.at)}`, actorId: st.currentMemberId }] })
      })
      return { ok: true, id }
    },
    setReservationStatus(id: string, status: ReservationStatus): OpResult {
      const r = s().reservations.find((x) => x.id === id)
      if (!r) return { ok: false, error: 'Reserva não encontrada.' }
      const allowed: Record<ReservationStatus, ReservationStatus[]> = { booked: ['confirmed', 'seated', 'canceled', 'no_show'], confirmed: ['seated', 'canceled', 'no_show'], seated: [], no_show: [], canceled: [] }
      if (!allowed[r.status].includes(status)) return { ok: false, error: 'Essa mudança não é permitida neste estado.' }
      const label: Record<ReservationStatus, string> = { booked: 'Reservado', confirmed: 'Reserva confirmada', seated: 'Cliente sentou', no_show: 'Não compareceu', canceled: 'Reserva cancelada' }
      commit(label[status], { type: 'Reserva', id, label: r.customerName }, (st) => {
        const x = st.reservations.find((v) => v.id === id)!
        x.status = status
        x.history.unshift({ at: nowIso(), text: label[status], actorId: st.currentMemberId })
        if (status === 'seated' && x.tableId) {
          const t = st.tables.find((v) => v.id === x.tableId)
          if (t) Object.assign(t, { status: 'occupied', since: nowIso(), partyName: x.customerName })
        }
      })
      return { ok: true }
    },
    addToWaitlist(input: { name: string; phone: string; partySize: number }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Informe um nome para chamar.' }
      if (input.partySize < 1) return { ok: false, error: 'Pelo menos 1 pessoa.' }
      const id = uid('wl')
      commit('Entrou na fila de espera', { type: 'Fila', id, label: input.name }, (st) => {
        st.waitlist.push({ ...input, id, name: input.name.trim(), joinedAt: nowIso(), status: 'waiting', calledAt: null, tableId: null })
      })
      return { ok: true, id }
    },
    callWaitlist(id: string) {
      commit('Chamou da fila', { type: 'Fila', id, label: s().waitlist.find((w) => w.id === id)?.name ?? '' }, (st) => {
        const w = st.waitlist.find((x) => x.id === id)
        if (w) Object.assign(w, { status: 'called', calledAt: nowIso() })
      })
    },
    seatWaitlist(id: string, tableId: string): OpResult {
      const st0 = s()
      const w = st0.waitlist.find((x) => x.id === id)
      const t = st0.tables.find((x) => x.id === tableId)
      if (!w || !t) return { ok: false, error: 'Escolha uma mesa.' }
      if (t.status !== 'free') return { ok: false, error: `${t.label} não está livre.` }
      if (t.seats < w.partySize) return { ok: false, error: `${t.label} tem ${t.seats} lugares para ${w.partySize} pessoas.` }
      commit('Acomodou cliente da fila', { type: 'Fila', id, label: w.name }, (st) => {
        const ww = st.waitlist.find((x) => x.id === id)!
        Object.assign(ww, { status: 'seated', tableId })
        const tt = st.tables.find((x) => x.id === tableId)!
        Object.assign(tt, { status: 'occupied', since: nowIso(), partyName: ww.name })
      })
      return { ok: true }
    },
    leaveWaitlist(id: string) {
      commit('Saiu da fila de espera', { type: 'Fila', id, label: s().waitlist.find((w) => w.id === id)?.name ?? '' }, (st) => {
        const w = st.waitlist.find((x) => x.id === id)
        if (w) w.status = 'left'
      })
    },

    /* ---------- Locations & transfers ---------- */
    saveLocation(input: Omit<StockLocation, 'id' | 'main' | 'active'> & { id?: string }): OpResult {
      if (!input.name.trim()) return { ok: false, error: 'Dê um nome ao local.' }
      const id = input.id ?? uid('loc')
      commit(input.id ? 'Editou local' : 'Criou local', { type: 'Local', id, label: input.name }, (st) => {
        const l = st.locations.find((x) => x.id === id)
        if (l) Object.assign(l, input, { id })
        else st.locations.push({ ...input, id, name: input.name.trim(), main: false, active: true })
      })
      return { ok: true, id }
    },
    toggleLocation(id: string): OpResult {
      const st0 = s()
      const l = st0.locations.find((x) => x.id === id)
      if (!l) return { ok: false, error: 'Local não encontrado.' }
      if (l.main) return { ok: false, error: 'O local principal não pode ser desativado.' }
      if (st0.transfers.some((t) => t.status === 'sent' && (t.toId === id || t.fromId === id))) return { ok: false, error: 'Há transferências em trânsito para este local.' }
      commit(l.active ? 'Desativou local' : 'Reativou local', { type: 'Local', id, label: l.name }, (st) => {
        const x = st.locations.find((v) => v.id === id)
        if (x) x.active = !x.active
      })
      return { ok: true }
    },
    createTransfer(input: { fromId: string; toId: string; items: { ingredientId: string; quantity: number }[]; notes: string }): OpResult {
      if (input.fromId === input.toId) return { ok: false, error: 'Origem e destino precisam ser diferentes.' }
      const items = input.items.filter((i) => i.ingredientId && i.quantity > 0)
      if (items.length === 0) return { ok: false, error: 'Adicione pelo menos um item com quantidade.' }
      const id = uid('trf')
      const code = `TR-${101 + s().transfers.length}`
      commit('Criou transferência', { type: 'Transferência', id, label: code }, (st) => {
        st.transfers.unshift({ id, code, fromId: input.fromId, toId: input.toId, items: items.map((i) => ({ ...i, received: null })), status: 'draft', createdAt: nowIso(), sentAt: null, receivedAt: null, notes: input.notes, history: [{ at: nowIso(), text: 'Rascunho criado', actorId: st.currentMemberId }] })
      })
      return { ok: true, id }
    },
    sendTransfer(id: string): OpResult {
      const st0 = s()
      const t = st0.transfers.find((x) => x.id === id)
      if (!t || t.status !== 'draft') return { ok: false, error: 'Só rascunhos podem ser enviados.' }
      const totals = new Map([...derive(st0).ingredientById.values()].map((i) => [i.id, i.balance]))
      const short = transferShortfalls(t, locationBalances(st0, totals))
      if (short.length) return { ok: false, error: `A origem não tem saldo suficiente de: ${short.map((i) => derive(st0).ingredientById.get(i)?.name ?? i).join(', ')}.` }
      commit('Enviou transferência', { type: 'Transferência', id, label: t.code }, (st) => {
        const x = st.transfers.find((v) => v.id === id)!
        x.status = 'sent'
        x.sentAt = nowIso()
        x.history.unshift({ at: nowIso(), text: 'Enviado · saldo sai da origem e fica em trânsito', actorId: st.currentMemberId, tone: 'info' })
      })
      return { ok: true }
    },
    receiveTransfer(id: string, received: Record<string, number>, note: string): OpResult {
      const st0 = s()
      const t = st0.transfers.find((x) => x.id === id)
      if (!t || t.status !== 'sent') return { ok: false, error: 'Só transferências em trânsito podem ser recebidas.' }
      const lines = t.items.map((it) => ({ ...it, got: received[it.ingredientId] ?? it.quantity }))
      if (lines.some((l) => l.got < 0 || l.got > l.quantity)) return { ok: false, error: 'Quantidade recebida deve ficar entre 0 e o enviado.' }
      const divergent = lines.filter((l) => l.got !== l.quantity)
      if (divergent.length && !note.trim()) return { ok: false, error: 'Houve divergência: explique o que aconteceu.' }
      commit('Recebeu transferência', { type: 'Transferência', id, label: t.code }, (st) => {
        const x = st.transfers.find((v) => v.id === id)!
        const at = nowIso()
        x.items = lines.map(({ got, ...it }) => ({ ...it, received: got }))
        x.status = 'received'
        x.receivedAt = at
        for (const l of divergent) st.movements.unshift({ id: uid('mov'), ingredientId: l.ingredientId, type: 'loss', quantity: -(l.quantity - l.got), reason: 'Divergência em transferência', note: note.trim(), at, actorId: st.currentMemberId, ref: { kind: 'transfer', id: x.id, label: x.code } })
        x.history.unshift({ at, text: divergent.length ? `Recebido com divergência em ${divergent.length} item(ns): ${note.trim()}` : 'Recebido e conferido', actorId: st.currentMemberId, tone: divergent.length ? 'warning' : 'success' })
        if (divergent.length) notify(st, { kind: 'stock', severity: 'warning', title: `${x.code} recebida com divergência`, body: note.trim(), href: `/erp/transfers/${x.id}` })
      })
      return { ok: true }
    },
    cancelTransfer(id: string): OpResult {
      const t = s().transfers.find((x) => x.id === id)
      if (!t || t.status !== 'draft') return { ok: false, error: 'Só rascunhos podem ser cancelados. Em trânsito, registre o recebimento.' }
      commit('Cancelou transferência', { type: 'Transferência', id, label: t.code }, (st) => {
        const x = st.transfers.find((v) => v.id === id)!
        x.status = 'canceled'
        x.history.unshift({ at: nowIso(), text: 'Cancelada', actorId: st.currentMemberId, tone: 'danger' })
      })
      return { ok: true }
    },

    /* ---------- Devices & integrations ---------- */
    testDevice(id: string) {
      const d = s().devices.find((x) => x.id === id)
      if (!d) return
      const ok = d.status === 'online'
      const note = ok ? 'Teste simulado concluído: o dispositivo respondeu' : d.status === 'not_configured' ? 'Dispositivo ainda não configurado' : 'Sem resposta — verifique cabo, energia e rede'
      commit('Testou dispositivo', { type: 'Dispositivo', id, label: d.name }, (st) => {
        const x = st.devices.find((v) => v.id === id)!
        x.lastTest = { at: nowIso(), ok, note }
        if (!ok) notify(st, { kind: 'system', severity: 'warning', title: `${x.name}: teste falhou`, body: note, href: '/erp/settings/devices' })
      }, undefined, note)
      return ok
    },
    setDeviceStatus(id: string, status: 'online' | 'offline' | 'not_configured', station?: string) {
      commit(status === 'online' ? 'Configurou dispositivo' : 'Alterou dispositivo', { type: 'Dispositivo', id, label: s().devices.find((d) => d.id === id)?.name ?? '' }, (st) => {
        const x = st.devices.find((v) => v.id === id)
        if (!x) return
        x.status = status
        if (station) x.station = station
        if (status === 'online') x.lastSeenAt = nowIso()
      })
    },
    connectIntegration(id: IntegrationId): OpResult {
      const i = s().integrations.find((x) => x.id === id)
      if (!i) return { ok: false, error: 'Integração não encontrada.' }
      if (i.status === 'coming_soon') return { ok: false, error: 'Ainda não disponível nesta versão.' }
      commit('Ativou conexão demonstrativa', { type: 'Integração', id, label: id }, (st) => {
        const x = st.integrations.find((v) => v.id === id)!
        x.status = 'demo'
        x.connectedAt = nowIso()
        x.logs.unshift({ at: nowIso(), text: 'Conexão demonstrativa ativada · nenhuma credencial foi pedida ou enviada', tone: 'success' })
        notify(st, { kind: 'integrations', severity: 'info', title: 'Integração em modo demonstração', body: 'Nada é enviado para serviços externos neste protótipo.', href: `/erp/settings/integrations` })
      })
      return { ok: true }
    },
    disconnectIntegration(id: IntegrationId) {
      commit('Desconectou integração', { type: 'Integração', id, label: id }, (st) => {
        const x = st.integrations.find((v) => v.id === id)
        if (!x) return
        x.status = 'not_connected'
        x.connectedAt = null
        x.logs.unshift({ at: nowIso(), text: 'Desconectada', tone: 'warning' })
      })
    },
    updateOperations(patch: Partial<OperationsSettings>) {
      commit('Atualizou regras de operação', { type: 'Configurações', id: 'operations', label: 'Operação' }, (st) => {
        st.operations = { ...st.operations, ...patch }
      })
    },
  }
}

export type OpsActions = ReturnType<typeof createOpsActions>
