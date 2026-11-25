'use client'

import { ArrowLeft, CalendarCheck, CalendarPlus, Check, Clock, Scissors, UserRound } from 'lucide-react'
import { useState } from 'react'
import { availableSlots, bookableDays, bookableServices, bookingSettings, formatPhone, isValidPhone } from '@/domain/operations/booking'
import { dayShort, hhmm, localDay } from '@/domain/operations/time'
import { money } from '@/formatters'
import { ErpStoreProvider, StoreGate, useErp, useErpActions, useNow } from '@/mocks/store'
import type { SeedOptions } from '@/mocks/seed'
import type { ServiceOffering } from '@/mocks/types'
import { Callout } from '@matriz/blocks'
import { Button, Field, Input, Skeleton, Textarea } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

type Props = { companyId: string; companyName: string; seedOptions: SeedOptions; isServices: boolean }

/**
 * Public booking page (what the customer opens from Instagram/WhatsApp). Runs outside the ERP
 * shell: no menu, no login. In this prototype it shares the browser's mock store, so a booking
 * made here shows up in the Agenda right away.
 */
export function PublicBookingApp({ companyId, companyName, seedOptions, isServices }: Props) {
  return (
    <ErpStoreProvider companyId={companyId} seedOptions={seedOptions}>
      <div className="min-h-dvh bg-background text-foreground">
        <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-8 sm:py-12">
          <header className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary font-display text-lg font-bold text-primary-foreground" aria-hidden="true">
              {companyName.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold">{companyName}</h1>
              <p className="text-sm text-muted-foreground">Agendamento online</p>
            </div>
          </header>
          <StoreGate fallback={<Loading />}>{isServices ? <Booking companyName={companyName} /> : <Callout tone="info">Este negócio ainda não oferece agendamento online.</Callout>}</StoreGate>
          <footer className="pt-4 text-center text-xs text-muted-foreground">Agendamento feito com SeuMei · seus dados são usados só para este atendimento.</footer>
        </main>
      </div>
    </ErpStoreProvider>
  )
}

function Loading() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando horários">
      <Skeleton className="h-6 w-48" />
      {[0, 1, 2].map((n) => (
        <Skeleton key={n} className="h-20 w-full" />
      ))}
    </div>
  )
}

type Step = 'service' | 'time' | 'details' | 'done'

function Booking({ companyName }: { companyName: string }) {
  const state = useErp()
  const actions = useErpActions()
  const now = useNow(60_000)
  const cfg = bookingSettings(state)
  const services = bookableServices(state.services, state.professionals, cfg)
  const [step, setStep] = useState<Step>('service')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [professionalId, setProfessionalId] = useState<string | null>(null)
  const [day, setDay] = useState(() => localDay(now))
  const [slot, setSlot] = useState<{ startAt: string; professionalId: string } | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ id: string; code: string } | null>(null)

  const service = services.find((s) => s.id === serviceId) ?? null
  const pros = state.professionals.filter((p) => p.status === 'active' && service?.professionalIds.includes(p.id))
  const days = bookableDays(now, cfg)
  const slots = service ? availableSlots({ service, professionals: pros, professionalId, appointments: state.appointments, day, nowMs: now, settings: cfg }) : []

  if (!cfg.enabled) return <Callout tone="info" title="Agendamento pausado">No momento os horários estão sendo marcados só pelo WhatsApp ou telefone.</Callout>
  if (services.length === 0) return <Callout tone="info">Nenhum serviço disponível para agendar online agora.</Callout>

  if (step === 'done' && done && service && slot) {
    return <Confirmation companyName={companyName} code={done.code} id={done.id} service={service} startAt={slot.startAt} professional={state.professionals.find((p) => p.id === slot.professionalId)?.name ?? ''} phone={phone} onNew={() => { setStep('service'); setServiceId(null); setSlot(null); setDone(null); setNotes('') }} />
  }

  const stepIndex = { service: 0, time: 1, details: 2, done: 3 }[step]

  return (
    <div className="flex flex-col gap-5">
      {step === 'service' && <p className="text-pretty leading-relaxed text-muted-foreground">{cfg.welcome}</p>}
      <ol className="flex items-center gap-2 text-xs" aria-label="Etapas">
        {['Serviço', 'Horário', 'Seus dados'].map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-1.5" aria-current={i === stepIndex ? 'step' : undefined}>
            <span className={cn('h-1 rounded-full', i <= stepIndex ? 'bg-primary' : 'bg-sunken')} />
            <span className={cn(i === stepIndex ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{label}</span>
          </li>
        ))}
      </ol>

      {step !== 'service' && (
        <button type="button" onClick={() => { setError(null); setStep(step === 'details' ? 'time' : 'service') }} className="flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </button>
      )}

      {step === 'service' && (
        <section aria-labelledby="pick-service" className="flex flex-col gap-3">
          <h2 id="pick-service" className="font-display text-lg font-semibold">
            Qual serviço?
          </h2>
          <ul className="flex flex-col gap-2">
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => { setServiceId(s.id); setProfessionalId(null); setSlot(null); setStep('time') }}
                  className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-border-strong hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sunken text-muted-foreground">
                    <Scissors className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.name}</span>
                    {s.description && <span className="block truncate text-sm text-muted-foreground">{s.description}</span>}
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {s.durationMin} min
                    </span>
                  </span>
                  <span className="tabular shrink-0 font-semibold">{money(s.priceCents)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 'time' && service && (
        <section aria-labelledby="pick-time" className="flex flex-col gap-5">
          <h2 id="pick-time" className="font-display text-lg font-semibold">
            {service.name} · quando?
          </h2>
          {pros.length > 1 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Com quem</legend>
              <div className="flex flex-wrap gap-2">
                {[{ id: null, name: 'Qualquer profissional' }, ...pros].map((p) => (
                  <Chip key={p.id ?? 'any'} selected={professionalId === p.id} onClick={() => { setProfessionalId(p.id); setSlot(null) }}>
                    {p.name}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Dia</legend>
            <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
              {days.map((d) => {
                const lbl = dayShort(d)
                const sel = d === day
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => { setDay(d); setSlot(null) }}
                    aria-pressed={sel}
                    className={cn('flex w-16 shrink-0 snap-start flex-col items-center gap-0.5 rounded-2xl border py-2.5 transition-colors', sel ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-accent/50')}
                  >
                    <span className="text-xs capitalize">{d === localDay(now) ? 'hoje' : lbl.weekday}</span>
                    <span className="tabular text-base font-semibold">{lbl.date.slice(0, 2)}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Horário</legend>
            {slots.length === 0 ? (
              <p className="rounded-2xl bg-sunken px-4 py-5 text-center text-sm text-muted-foreground">Sem horários livres neste dia. Tente outro dia{pros.length > 1 && professionalId ? ' ou outro profissional' : ''}.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                {slots.map((s) => (
                  <Chip key={s.startAt} selected={slot?.startAt === s.startAt} onClick={() => setSlot(s)} className="justify-center tabular">
                    {hhmm(s.minutes)}
                  </Chip>
                ))}
              </div>
            )}
          </fieldset>
          <Button variant="primary" size="lg" disabled={!slot} onClick={() => setStep('details')}>
            Continuar
          </Button>
        </section>
      )}

      {step === 'details' && service && slot && (
        <form
          className="flex flex-col gap-4"
          aria-labelledby="your-details"
          onSubmit={(e) => {
            e.preventDefault()
            const r = actions.createOnlineBooking({ serviceId: service.id, professionalId: slot.professionalId, startAt: slot.startAt, customerName: name, phone, notes })
            if (!r.ok) {
              setError(r.error)
              if (r.error.includes('ocupado')) { setSlot(null); setStep('time') }
              return
            }
            setDone({ id: r.id!, code: r.code! })
            setStep('done')
          }}
        >
          <h2 id="your-details" className="font-display text-lg font-semibold">
            Seus dados
          </h2>
          <Summary service={service} startAt={slot.startAt} professional={state.professionals.find((p) => p.id === slot.professionalId)?.name ?? ''} />
          {error && <Callout tone="danger">{error}</Callout>}
          <Field label="Nome" required>
            <Input value={name} onChange={(e) => { setName(e.target.value); setError(null) }} autoComplete="name" />
          </Field>
          <Field label="WhatsApp" required hint="Com DDD. Usamos para confirmar e lembrar do horário.">
            <Input value={phone} onChange={(e) => { setPhone(formatPhone(e.target.value)); setError(null) }} inputMode="tel" autoComplete="tel" placeholder="(11) 91234-5678" aria-invalid={phone.length > 0 && !isValidPhone(phone)} />
          </Field>
          <Field label="Observação" optional>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={280} />
          </Field>
          <Button type="submit" variant="primary" size="lg" icon={<CalendarCheck aria-hidden="true" />}>
            Confirmar agendamento
          </Button>
        </form>
      )}
      {step === 'time' && error && <Callout tone="warning">{error}</Callout>}
    </div>
  )
}

function Chip({ selected, onClick, children, className }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn('flex items-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors', selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-accent/50', className)}
    >
      {children}
    </button>
  )
}

const fmtWhen = (iso: string) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

function Summary({ service, startAt, professional }: { service: ServiceOffering; startAt: string; professional: string }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-2xl bg-sunken px-4 py-3 text-sm">
      <dt className="text-muted-foreground">Serviço</dt>
      <dd className="font-medium">{service.name} · {money(service.priceCents)}</dd>
      <dt className="text-muted-foreground">Quando</dt>
      <dd className="font-medium first-letter:uppercase">{fmtWhen(startAt)}</dd>
      <dt className="text-muted-foreground">Com</dt>
      <dd className="flex items-center gap-1.5 font-medium">
        <UserRound className="size-3.5" aria-hidden="true" />
        {professional}
      </dd>
    </dl>
  )
}

function icsFor(title: string, startAt: string, durationMin: number, where: string) {
  const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const s = Date.parse(startAt)
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SeuMei//Agendamento//PT', 'BEGIN:VEVENT', `UID:${s}@seumei`, `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(s)}`, `DTEND:${f(s + durationMin * 60_000)}`, `SUMMARY:${title}`, `LOCATION:${where}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`
}

function Confirmation(props: { companyName: string; code: string; id: string; service: ServiceOffering; startAt: string; professional: string; phone: string; onNew: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const apt = state.appointments.find((a) => a.id === props.id)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canceled = apt?.status === 'canceled'
  return (
    <section className="flex flex-col gap-5" aria-live="polite">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card px-6 py-8 text-center">
        <span className={cn('flex size-14 items-center justify-center rounded-full', canceled ? 'bg-sunken text-muted-foreground' : 'bg-success text-background')}>
          <Check className="size-7" strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 className="text-balance font-display text-2xl font-semibold">{canceled ? 'Agendamento cancelado' : apt?.status === 'confirmed' ? 'Horário confirmado!' : 'Pedido de horário recebido!'}</h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {canceled ? 'O horário foi liberado. Quando quiser, é só marcar de novo.' : apt?.status === 'confirmed' ? `Te esperamos. Código ${props.code}.` : `A ${props.companyName} vai confirmar pelo WhatsApp ${props.phone}. Código ${props.code}.`}
        </p>
      </div>
      <Summary service={props.service} startAt={props.startAt} professional={props.professional} />
      {error && <Callout tone="danger">{error}</Callout>}
      {!canceled && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={icsFor(`${props.service.name} · ${props.companyName}`, props.startAt, props.service.durationMin, props.companyName)}
            download={`agendamento-${props.code}.ics`}
            className="inline-flex h-11 items-center sm:flex-1 justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-accent/50"
          >
            <CalendarPlus className="size-4" aria-hidden="true" />
            Adicionar ao calendário
          </a>
          {confirmCancel ? (
            <Button
              variant="danger"
              className="sm:flex-1"
              onClick={() => {
                const r = actions.cancelOnlineBooking(props.id, props.phone)
                if (!r.ok) setError(r.error)
                setConfirmCancel(false)
              }}
            >
              Confirmar cancelamento
            </Button>
          ) : (
            <Button variant="ghost" className="sm:flex-1" onClick={() => setConfirmCancel(true)}>
              Cancelar agendamento
            </Button>
          )}
        </div>
      )}
      <Button variant="secondary" onClick={props.onNew}>
        Marcar outro horário
      </Button>
    </section>
  )
}
