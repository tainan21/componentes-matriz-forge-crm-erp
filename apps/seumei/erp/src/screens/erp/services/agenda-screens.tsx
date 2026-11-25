'use client'

import { CalendarPlus, Check, ChevronLeft, ChevronRight, CircleDollarSign, Globe, Link2, Play, UserX, X } from 'lucide-react'
import { BookingLinkDialog } from './booking-link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { addDays, dayLabel, dayShort, hhmm, localDay, localIso, localMinutes, parseHhmm, weekStart } from '@/domain/operations/time'
import { fmtDateTime, fmtTime, money, relative } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Appointment, AppointmentStatus, PaymentMethod } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, SegmentedControl, Select, Textarea } from '@matriz/primitives'
import { APPOINTMENT_STATUS, PAYMENT_METHOD, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { EmptyState, Timeline } from '@matriz/ui'
import { cn, MzLink } from '@matriz/react-utils'

const SLOT_MIN = 30

/* ====================================================================== */
/* Agenda (day / week)                                                    */
/* ====================================================================== */

export function AgendaScreen() {
  return (
    <ModuleGate requires="services.appointments">
      <Agenda />
    </ModuleGate>
  )
}

function Agenda() {
  const state = useErp()
  const now = useNow(60_000)
  const today = localDay(now)
  const [day, setDay] = useState(today)
  const [view, setView] = useState<'day' | 'week'>('day')
  const [creating, setCreating] = useState<{ professionalId?: string; minutes?: number; day: string } | null>(null)
  const pros = state.professionals.filter((p) => p.status === 'active')
  const ofDay = state.appointments.filter((a) => localDay(a.startAt) === day)
  const active = ofDay.filter((a) => a.status !== 'canceled')
  const toCollect = state.appointments.filter((a) => a.status === 'completed' && a.paymentStatus === 'pending')
  const step = view === 'day' ? 1 : 7
  const [linkOpen, setLinkOpen] = useState(false)
  const onlineToConfirm = state.appointments.filter((a) => a.source === 'online' && a.status === 'scheduled' && Date.parse(a.startAt) > now)
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Agenda"
        description={view === 'day' ? <span className="inline-block first-letter:uppercase">{dayLabel(day)}</span> : `Semana de ${dayShort(weekStart(day)).date} a ${dayShort(addDays(weekStart(day), 6)).date}`}
        actions={
          <>
            <LinkButton href="/erp/appointments" variant="ghost">
              Lista de atendimentos
            </LinkButton>
            <Button variant="secondary" icon={<Link2 aria-hidden="true" />} onClick={() => setLinkOpen(true)}>
              Link de agendamento
            </Button>
            <Button variant="primary" icon={<CalendarPlus aria-hidden="true" />} onClick={() => setCreating({ day })}>
              Novo agendamento
            </Button>
          </>
        }
      />
      {onlineToConfirm.length > 0 && (
        <Callout tone="info" title={`${onlineToConfirm.length} agendamento(s) online para confirmar`}>
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {onlineToConfirm.slice(0, 4).map((a) => (
              <MzLink key={a.id} href={`/erp/appointments/${a.id}`} className="font-medium underline underline-offset-4">
                {a.customerName} · {fmtDateTime(a.startAt)}
              </MzLink>
            ))}
          </span>
        </Callout>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon-sm" onClick={() => setDay((d) => addDays(d, -step))} aria-label={view === 'day' ? 'Dia anterior' : 'Semana anterior'}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDay(today)} disabled={day === today}>
            Hoje
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => setDay((d) => addDays(d, step))} aria-label={view === 'day' ? 'Próximo dia' : 'Próxima semana'}>
            <ChevronRight aria-hidden="true" />
          </Button>
          <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Ir para a data" className="ml-1 w-40" />
        </div>
        <SegmentedControl label="Visualização" value={view} onValueChange={setView} options={[{ value: 'day', label: 'Dia' }, { value: 'week', label: 'Semana' }]} />
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { k: 'Atendimentos no dia', v: active.length },
          { k: 'Confirmados', v: ofDay.filter((a) => a.status === 'confirmed').length },
          { k: 'Previsto no dia', v: money(active.filter((a) => a.status !== 'no_show').reduce((s, a) => s + a.priceCents, 0)), hint: 'previsão, não recebido' },
          { k: 'Concluídos a receber', v: toCollect.length, href: '/erp/appointments?status=to_collect' },
        ].map((m) => (
          <div key={m.k} className="flex flex-col gap-0.5 rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">{m.k}</dt>
            <dd className="tabular font-display text-xl font-semibold">{m.href ? <MzLink href={m.href} className="underline-offset-4 hover:underline">{m.v}</MzLink> : m.v}</dd>
            {m.hint && <dd className="text-[11px] text-muted-foreground">{m.hint}</dd>}
          </div>
        ))}
      </dl>
      {pros.length === 0 ? (
        <EmptyState title="Nenhum profissional ativo" description="Cadastre ou reative um profissional para montar a agenda." action={<LinkButton href="/erp/professionals">Ver profissionais</LinkButton>} />
      ) : view === 'day' ? (
        <DayGrid day={day} now={now} onSlot={(professionalId, minutes) => setCreating({ day, professionalId, minutes })} />
      ) : (
        <WeekList start={weekStart(day)} onPickDay={(d) => { setDay(d); setView('day') }} />
      )}
      {creating && <AppointmentDialog initial={creating} onClose={() => setCreating(null)} />}
      {linkOpen && <BookingLinkDialog onClose={() => setLinkOpen(false)} />}
    </PageLayout>
  )
}

function DayGrid({ day, now, onSlot }: { day: string; now: number; onSlot: (professionalId: string, minutes: number) => void }) {
  const state = useErp()
  const pros = state.professionals.filter((p) => p.status === 'active')
  const start = Math.min(...pros.map((p) => parseHhmm(p.workStart)))
  const end = Math.max(...pros.map((p) => parseHhmm(p.workEnd)))
  const rows = Math.ceil((end - start) / SLOT_MIN)
  const svc = new Map(state.services.map((s) => [s.id, s]))
  const nowMin = localDay(now) === day ? localMinutes(new Date(now).toISOString()) : null
  return (
    <Panel flush>
      <div className="overflow-x-auto">
        <div className="grid min-w-[40rem]" style={{ gridTemplateColumns: `4rem repeat(${pros.length}, minmax(11rem, 1fr))` }}>
          <div className="sticky left-0 z-10 border-b border-border bg-card" />
          {pros.map((p) => (
            <div key={p.id} className="border-b border-l border-border px-3 py-2.5">
              <p className="truncate text-sm font-semibold">{p.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {p.specialty} · {p.workStart}–{p.workEnd}
              </p>
            </div>
          ))}
          <div className="sticky left-0 z-10 grid bg-card" style={{ gridTemplateRows: `repeat(${rows}, 3rem)` }}>
            {Array.from({ length: rows }, (_, i) => (
              <span key={i} className="tabular -translate-y-2 pr-2 text-right text-[11px] text-muted-foreground">
                {(start + i * SLOT_MIN) % 60 === 0 ? hhmm(start + i * SLOT_MIN) : ''}
              </span>
            ))}
          </div>
          {pros.map((p) => {
            const list = state.appointments.filter((a) => a.professionalId === p.id && localDay(a.startAt) === day && a.status !== 'canceled')
            const ws = parseHhmm(p.workStart)
            const we = parseHhmm(p.workEnd)
            return (
              <div key={p.id} className="relative grid border-l border-border" style={{ gridTemplateRows: `repeat(${rows}, 3rem)` }}>
                {Array.from({ length: rows }, (_, i) => {
                  const m = start + i * SLOT_MIN
                  const working = m >= ws && m < we
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!working}
                      onClick={() => onSlot(p.id, m)}
                      className={cn('border-b border-border/60 text-left transition-colors', working ? 'hover:bg-accent/60 focus-visible:bg-accent' : 'cursor-not-allowed bg-sunken/60')}
                      aria-label={working ? `Agendar com ${p.name} às ${hhmm(m)}` : `${p.name} fora do expediente às ${hhmm(m)}`}
                      style={{ gridRow: `${i + 1}` }}
                    />
                  )
                })}
                {list.map((a) => {
                  const s = localMinutes(a.startAt)
                  const e = localMinutes(a.endAt)
                  const top = (s - start) / SLOT_MIN
                  const span = Math.max(1, (e - s) / SLOT_MIN)
                  const meta = APPOINTMENT_STATUS[a.status]
                  return (
                    <MzLink
                      key={a.id}
                      href={`/erp/appointments/${a.id}`}
                      className={cn(
                        'absolute inset-x-1 z-[1] flex flex-col gap-0.5 overflow-hidden rounded-lg border px-2 py-1 text-xs shadow-elev-1 transition-transform hover:-translate-y-px',
                        a.status === 'no_show' ? 'border-dashed border-border bg-card/70 text-muted-foreground' : a.status === 'completed' ? 'border-border bg-sunken' : a.status === 'in_service' ? 'border-primary bg-primary/10' : 'border-border bg-card',
                      )}
                      style={{ top: `calc(${top} * 3rem + 2px)`, height: `calc(${span} * 3rem - 4px)` }}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className="tabular font-semibold">{fmtTime(a.startAt)}</span>
                        <span className="truncate text-[10px] text-muted-foreground">{meta.label}</span>
                      </span>
                      <span className="truncate font-medium">{a.customerName}</span>
                      {span > 1 && <span className="truncate text-muted-foreground">{svc.get(a.serviceId)?.name}</span>}
                    </MzLink>
                  )
                })}
                {nowMin !== null && nowMin >= start && nowMin <= end && <span className="pointer-events-none absolute inset-x-0 z-[2] h-0.5 bg-destructive" style={{ top: `calc(${(nowMin - start) / SLOT_MIN} * 3rem)` }} aria-hidden="true" />}
              </div>
            )
          })}
        </div>
      </div>
    </Panel>
  )
}

function WeekList({ start, onPickDay }: { start: string; onPickDay: (day: string) => void }) {
  const state = useErp()
  const svc = new Map(state.services.map((s) => [s.id, s.name]))
  const pro = new Map(state.professionals.map((p) => [p.id, p.name]))
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((d) => {
        const list = state.appointments.filter((a) => localDay(a.startAt) === d && a.status !== 'canceled').toSorted((a, b) => a.startAt.localeCompare(b.startAt))
        const label = dayShort(d)
        return (
          <section key={d} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-3" aria-label={dayLabel(d)}>
            <button type="button" onClick={() => onPickDay(d)} className="flex items-baseline justify-between text-left underline-offset-4 hover:underline">
              <span className="text-sm font-semibold capitalize">{label.weekday}</span>
              <span className="tabular text-xs text-muted-foreground">{label.date}</span>
            </button>
            <p className="text-xs text-muted-foreground">{list.length ? `${list.length} atendimentos` : 'Livre'}</p>
            <ul className="flex flex-col gap-1.5">
              {list.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <MzLink href={`/erp/appointments/${a.id}`} className="flex flex-col rounded-lg bg-sunken/70 px-2 py-1.5 text-xs hover:bg-accent">
                    <span className="tabular font-semibold">{fmtTime(a.startAt)} · {a.customerName}</span>
                    <span className="truncate text-muted-foreground">{svc.get(a.serviceId)} · {pro.get(a.professionalId)?.split(' ')[0]}</span>
                  </MzLink>
                </li>
              ))}
              {list.length > 6 && (
                <li>
                  <button type="button" onClick={() => onPickDay(d)} className="text-xs font-medium underline-offset-4 hover:underline">
                    +{list.length - 6} no dia
                  </button>
                </li>
              )}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/* ====================================================================== */
/* Create / reschedule                                                    */
/* ====================================================================== */

function AppointmentDialog({ initial, onClose }: { initial: { professionalId?: string; minutes?: number; day: string }; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const services = state.services.filter((s) => s.active)
  const pros = state.professionals.filter((p) => p.status === 'active')
  const firstSvc = services.find((s) => !initial.professionalId || s.professionalIds.includes(initial.professionalId)) ?? services[0]
  const [serviceId, setServiceId] = useState(firstSvc?.id ?? '')
  const [professionalId, setProfessionalId] = useState(initial.professionalId ?? firstSvc?.professionalIds[0] ?? '')
  const [day, setDay] = useState(initial.day)
  const [time, setTime] = useState(hhmm(initial.minutes ?? 9 * 60))
  const [customerName, setCustomerName] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const svc = services.find((s) => s.id === serviceId)
  const eligible = pros.filter((p) => svc?.professionalIds.includes(p.id))
  const customers = state.customers.filter((c) => !c.mergedInto)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Novo agendamento"
      description="Confirmação ao cliente é manual neste protótipo: nada é enviado."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const match = customers.find((c) => c.name.toLowerCase() === customerName.trim().toLowerCase())
              const r = actions.createAppointment({ serviceId, professionalId, startAt: localIso(day, parseHhmm(time)), customerId: match?.id ?? null, customerName, notes })
              if (!r.ok) return setError(r.error)
              toast({ title: 'Agendamento criado', description: `${customerName.trim()} · ${time}`, tone: 'success' })
              onClose()
            }}
          >
            Agendar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Serviço" required>
            <Select
              value={serviceId}
              onChange={(e) => {
                setServiceId(e.target.value)
                const s = services.find((x) => x.id === e.target.value)
                if (s && !s.professionalIds.includes(professionalId)) setProfessionalId(s.professionalIds[0] ?? '')
                setError(null)
              }}
              options={services.map((s) => ({ value: s.id, label: `${s.name} · ${s.durationMin} min · ${money(s.priceCents)}` }))}
            />
          </Field>
          <Field label="Profissional" required hint={eligible.length === 0 ? 'Nenhum profissional ativo faz este serviço.' : undefined}>
            <Select value={professionalId} onChange={(e) => { setProfessionalId(e.target.value); setError(null) }} options={eligible.map((p) => ({ value: p.id, label: p.name }))} />
          </Field>
          <Field label="Data" required>
            <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setError(null) }} />
          </Field>
          <Field label="Horário" required hint={svc ? `Termina às ${hhmm(parseHhmm(time) + svc.durationMin)} + ${svc.bufferMin} min de intervalo` : undefined}>
            <Input type="time" step={900} value={time} onChange={(e) => { setTime(e.target.value); setError(null) }} />
          </Field>
          <Field label="Cliente" required hint="Escolha da lista ou digite um nome novo.">
            <Input list="apt-customers" value={customerName} onChange={(e) => { setCustomerName(e.target.value); setError(null) }} autoComplete="off" />
          </Field>
          <datalist id="apt-customers">
            {customers.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
          <Field label="Observação" optional>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}

function RescheduleDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const svc = state.services.find((s) => s.id === appointment.serviceId)
  const eligible = state.professionals.filter((p) => p.status === 'active' && svc?.professionalIds.includes(p.id))
  const [day, setDay] = useState(localDay(appointment.startAt))
  const [time, setTime] = useState(hhmm(localMinutes(appointment.startAt)))
  const [professionalId, setProfessionalId] = useState(appointment.professionalId)
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Remarcar ${appointment.code}`}
      description="O horário anterior fica registrado no histórico."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.rescheduleAppointment(appointment.id, localIso(day, parseHhmm(time)), professionalId)
              if (!r.ok) return setError(r.error)
              undoToast('Agendamento remarcado', `${day.split('-').reverse().join('/')} às ${time}`)
              onClose()
            }}
          >
            Remarcar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Data">
            <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setError(null) }} />
          </Field>
          <Field label="Horário">
            <Input type="time" step={900} value={time} onChange={(e) => { setTime(e.target.value); setError(null) }} />
          </Field>
          <Field label="Profissional">
            <Select value={professionalId} onChange={(e) => { setProfessionalId(e.target.value); setError(null) }} options={eligible.map((p) => ({ value: p.id, label: p.name }))} />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}

/* ====================================================================== */
/* List                                                                   */
/* ====================================================================== */

type ListFilter = 'upcoming' | 'today' | 'to_collect' | 'no_show' | 'canceled' | 'all'

export function AppointmentsScreen() {
  return (
    <ModuleGate requires="services.appointments">
      <AppointmentsList />
    </ModuleGate>
  )
}

function AppointmentsList() {
  const state = useErp()
  const params = useSearchParams()
  const now = useNow(60_000)
  const initial = (params.get('status') as ListFilter | null) ?? 'upcoming'
  const [filter, setFilter] = useState<ListFilter>(['upcoming', 'today', 'to_collect', 'no_show', 'canceled', 'all'].includes(initial) ? initial : 'upcoming')
  const [query, setQuery] = useState('')
  const today = localDay(now)
  const match: Record<ListFilter, (a: Appointment) => boolean> = {
    upcoming: (a) => ['scheduled', 'confirmed', 'in_service'].includes(a.status) && new Date(a.endAt).getTime() >= now,
    today: (a) => localDay(a.startAt) === today,
    to_collect: (a) => a.status === 'completed' && a.paymentStatus === 'pending',
    no_show: (a) => a.status === 'no_show',
    canceled: (a) => a.status === 'canceled',
    all: () => true,
  }
  const svc = new Map(state.services.map((s) => [s.id, s.name]))
  const pro = new Map(state.professionals.map((p) => [p.id, p.name]))
  const q = query.trim().toLowerCase()
  const rows = state.appointments
    .filter(match[filter])
    .filter((a) => !q || a.customerName.toLowerCase().includes(q) || a.code.toLowerCase().includes(q))
    .toSorted((a, b) => (filter === 'upcoming' || filter === 'today' ? a.startAt.localeCompare(b.startAt) : b.startAt.localeCompare(a.startAt)))
  const count = (f: ListFilter) => state.appointments.filter(match[f]).length
  return (
    <PageLayout>
      <PageHeader
        title="Atendimentos"
        description="Todos os agendamentos, com estado de atendimento e de pagamento separados."
        actions={<LinkButton href="/erp/agenda" variant="primary">Abrir agenda</LinkButton>}
        tabs={
          <Tabs
            label="Filtro"
            value={filter}
            onValueChange={setFilter}
            items={[
              { value: 'upcoming', label: 'Próximos', count: count('upcoming') },
              { value: 'today', label: 'Hoje', count: count('today') },
              { value: 'to_collect', label: 'A receber', count: count('to_collect') },
              { value: 'no_show', label: 'Faltas', count: count('no_show') },
              { value: 'canceled', label: 'Cancelados', count: count('canceled') },
              { value: 'all', label: 'Todos' },
            ]}
          />
        }
      />
      <Input type="search" placeholder="Buscar por cliente ou código" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar atendimentos" className="max-w-sm" />
      {rows.length === 0 ? (
        <EmptyState variant="no-results" title="Nada por aqui" description="Nenhum atendimento neste filtro." />
      ) : (
        <Panel flush>
          <ul className="divide-y divide-border">
            {rows.slice(0, 80).map((a) => (
              <li key={a.id}>
                <MzLink href={`/erp/appointments/${a.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-accent">
                  <span className="tabular w-28 shrink-0 text-sm font-semibold">{fmtDateTime(a.startAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{a.customerName}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {svc.get(a.serviceId)} · {pro.get(a.professionalId)}
                    </span>
                  </span>
                  <span className="tabular text-sm">{money(a.priceCents)}</span>
                  {a.source === 'online' && <Badge tone="info" icon={<Globe aria-hidden="true" />}>Online</Badge>}
                  {a.status === 'completed' && <Badge tone={a.paymentStatus === 'paid' ? 'success' : 'warning'}>{a.paymentStatus === 'paid' ? 'Pago' : 'A receber'}</Badge>}
                  <VocabBadge meta={APPOINTMENT_STATUS[a.status]} />
                </MzLink>
              </li>
            ))}
          </ul>
          {rows.length > 80 && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">Mostrando 80 de {rows.length}. Refine a busca.</p>}
        </Panel>
      )}
    </PageLayout>
  )
}

/* ====================================================================== */
/* Detail                                                                 */
/* ====================================================================== */

export function AppointmentDetail({ id }: { id: string }) {
  return (
    <ModuleGate requires="services.appointments">
      <Detail id={id} />
    </ModuleGate>
  )
}

function Detail({ id }: { id: string }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const [rescheduling, setRescheduling] = useState(false)
  const [reasonFor, setReasonFor] = useState<'canceled' | 'no_show' | null>(null)
  const [reason, setReason] = useState('')
  const [method, setMethod] = useState<PaymentMethod>(state.settings.defaults.paymentMethod)
  const a = state.appointments.find((x) => x.id === id)
  if (!a) return <RecordNotFound entity="Atendimento" backHref="/erp/appointments" backLabel="Voltar para atendimentos" />
  const svc = state.services.find((s) => s.id === a.serviceId)
  const pro = state.professionals.find((p) => p.id === a.professionalId)
  const memberName = (mid: string | null) => (mid ? state.members.find((m) => m.id === mid)?.name : 'Sistema')
  const go = (to: AppointmentStatus, label: string, why?: string) => {
    const r = actions.setAppointmentStatus(a.id, to, why)
    if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
    undoToast(label, a.customerName)
  }
  return (
    <PageLayout>
      <PageHeader
        title={a.customerName}
        eyebrow={<span className="tabular text-sm text-muted-foreground">{a.code}</span>}
        description={`${svc?.name ?? 'Serviço'} com ${pro?.name ?? 'profissional'} · ${fmtDateTime(a.startAt)}–${fmtTime(a.endAt)}`}
        meta={
          <span className="flex flex-wrap gap-2">
            <VocabBadge meta={APPOINTMENT_STATUS[a.status]} />
            <Badge tone={a.paymentStatus === 'paid' ? 'success' : 'warning'}>{a.paymentStatus === 'paid' ? 'Pago' : 'Pagamento pendente'}</Badge>
            {a.source === 'online' && <Badge tone="info" icon={<Globe aria-hidden="true" />}>Via link · {a.customerPhone}</Badge>}
          </span>
        }
        actions={
          <>
            {['scheduled', 'confirmed'].includes(a.status) && (
              <Button variant="ghost" onClick={() => setRescheduling(true)}>
                Remarcar
              </Button>
            )}
            {a.status === 'scheduled' && (
              <Button variant="secondary" icon={<Check aria-hidden="true" />} onClick={() => go('confirmed', 'Presença confirmada')}>
                Confirmar presença
              </Button>
            )}
            {['scheduled', 'confirmed'].includes(a.status) && (
              <Button variant="primary" icon={<Play aria-hidden="true" />} onClick={() => go('in_service', 'Atendimento iniciado')}>
                Iniciar
              </Button>
            )}
            {a.status === 'in_service' && (
              <Button variant="primary" icon={<Check aria-hidden="true" />} onClick={() => go('completed', 'Atendimento concluído')}>
                Concluir
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          {a.status === 'completed' && a.paymentStatus === 'pending' && (
            <Panel title="Registrar pagamento" description="Concluir o atendimento não registra o recebimento. Faça aqui quando o cliente pagar.">
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Forma de pagamento">
                  <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} options={['pix', 'card', 'cash', 'voucher'].map((m) => ({ value: m, label: PAYMENT_METHOD[m] }))} />
                </Field>
                <Button
                  variant="primary"
                  icon={<CircleDollarSign aria-hidden="true" />}
                  onClick={() => {
                    const r = actions.payAppointment(a.id, method)
                    if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                    undoToast('Pagamento registrado', `${money(a.priceCents)} no financeiro`)
                  }}
                >
                  Receber {money(a.priceCents)}
                </Button>
              </div>
            </Panel>
          )}
          <Panel title="Histórico">
            <Timeline items={a.history.map((h, i) => ({ id: String(i), title: h.text, time: relative(h.at), actor: memberName(h.actorId), tone: h.tone }))} />
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Detalhes">
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Valor do serviço</dt><dd className="tabular font-medium">{money(a.priceCents)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Duração</dt><dd>{svc?.durationMin ?? '—'} min</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Cliente</dt><dd>{a.customerId ? <MzLink href={`/erp/customers/${a.customerId}`} className="font-medium underline-offset-4 hover:underline">Ver ficha</MzLink> : 'Sem cadastro'}</dd></div>
              {a.notes && <div className="flex flex-col gap-0.5"><dt className="text-muted-foreground">Observação</dt><dd>{a.notes}</dd></div>}
              {a.reason && <div className="flex flex-col gap-0.5"><dt className="text-muted-foreground">Motivo</dt><dd>{a.reason}</dd></div>}
            </dl>
          </Panel>
          {['scheduled', 'confirmed', 'in_service'].includes(a.status) && (
            <Panel title="Não vai acontecer?">
              <div className="flex flex-wrap gap-2">
                {a.status !== 'in_service' && (
                  <Button variant="secondary" size="sm" icon={<UserX aria-hidden="true" />} onClick={() => { setReason(''); setReasonFor('no_show') }}>
                    Registrar falta
                  </Button>
                )}
                <Button variant="secondary" size="sm" icon={<X aria-hidden="true" />} onClick={() => { setReason(''); setReasonFor('canceled') }}>
                  Cancelar
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Falta e cancelamento são registrados separados para os relatórios.</p>
            </Panel>
          )}
        </div>
      </div>
      {rescheduling && <RescheduleDialog appointment={a} onClose={() => setRescheduling(false)} />}
      <Dialog
        open={reasonFor !== null}
        onOpenChange={(o) => !o && setReasonFor(null)}
        title={reasonFor === 'no_show' ? 'Registrar falta' : 'Cancelar agendamento'}
        description="O horário volta a ficar livre na agenda."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReasonFor(null)}>
              Voltar
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              onClick={() => {
                if (!reasonFor) return
                go(reasonFor, reasonFor === 'no_show' ? 'Falta registrada' : 'Agendamento cancelado', reason)
                setReasonFor(null)
              }}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <Field label="Motivo" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={reasonFor === 'no_show' ? 'Ex.: não atendeu as ligações' : 'Ex.: cliente pediu para remarcar depois'} />
        </Field>
      </Dialog>
    </PageLayout>
  )
}
