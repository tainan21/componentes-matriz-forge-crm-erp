'use client'

import { BellRing, CalendarPlus, Check, Sparkles, UserPlus, Users, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { addDays, dayLabel, localDay, localIso, parseHhmm } from '@/domain/operations/time'
import { fmtDateTime, minutesSince } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { DiningTable, Reservation, ReservationStatus } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, Dialog, PageHeader, PageLayout, Panel, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, Select } from '@matriz/primitives'
import { RESERVATION_STATUS, TABLE_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { EmptyState } from '@matriz/ui'
import { cn } from '@matriz/react-utils'

/* ====================================================================== */
/* Salão                                                                  */
/* ====================================================================== */

export function TablesScreen() {
  return (
    <ModuleGate requires="dining.tables">
      <Tables />
    </ModuleGate>
  )
}

function Tables() {
  const state = useErp()
  const { experience } = useExperience()
  const params = useSearchParams()
  const hasQueue = experience.has('dining.reservations')
  const [tab, setTab] = useState<'tables' | 'queue'>(params.get('tab') === 'queue' && hasQueue ? 'queue' : 'tables')
  const waiting = state.waitlist.filter((w) => w.status === 'waiting' || w.status === 'called')
  const free = state.tables.filter((t) => t.status === 'free')
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Salão"
        description={`${free.length} de ${state.tables.length} mesas livres · ${state.tables.filter((t) => t.status === 'occupied').reduce((s, t) => s + t.seats, 0)} lugares ocupados`}
        tabs={
          hasQueue ? (
            <Tabs
              label="Salão"
              value={tab}
              onValueChange={setTab}
              items={[
                { value: 'tables', label: 'Mesas', count: state.tables.length },
                { value: 'queue', label: 'Fila de espera', count: waiting.length },
              ]}
            />
          ) : undefined
        }
      />
      {tab === 'tables' ? <TableMap /> : <Waitlist />}
    </PageLayout>
  )
}

function TableMap() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(30_000)
  const [seating, setSeating] = useState<DiningTable | null>(null)
  const areas = [...new Set(state.tables.map((t) => t.area))]
  const nextReservation = (t: DiningTable) =>
    state.reservations.filter((r) => r.tableId === t.id && ['booked', 'confirmed'].includes(r.status) && new Date(r.at).getTime() > now - 30 * 60_000).toSorted((a, b) => a.at.localeCompare(b.at))[0]
  return (
    <div className="flex flex-col gap-6">
      {areas.map((area) => (
        <section key={area} className="flex flex-col gap-3" aria-label={area}>
          <h2 className="font-display text-base font-semibold">{area}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {state.tables
              .filter((t) => t.area === area)
              .map((t) => {
                const nr = nextReservation(t)
                return (
                  <li key={t.id} className={cn('flex flex-col gap-2 rounded-2xl border-2 bg-card p-3', t.status === 'free' ? 'border-border' : t.status === 'occupied' ? 'border-primary' : t.status === 'cleaning' ? 'border-dashed border-warning' : 'border-dashed border-info')}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-semibold">{t.label.replace('Mesa ', '')}</span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="size-3.5" aria-hidden="true" />
                        {t.seats}
                      </span>
                    </div>
                    <VocabBadge meta={TABLE_STATUS[t.status]} />
                    <p className="min-h-10 text-xs text-muted-foreground">
                      {t.partyName && <span className="block truncate font-medium text-foreground">{t.partyName}</span>}
                      {t.since && t.status !== 'reserved' && `há ${minutesSince(t.since, now)} min`}
                      {!t.partyName && nr && <span className="block">Reserva {fmtDateTime(nr.at)}</span>}
                    </p>
                    {t.status === 'free' && (
                      <Button size="sm" variant="secondary" onClick={() => setSeating(t)}>
                        Ocupar
                      </Button>
                    )}
                    {t.status === 'occupied' && (
                      <Button size="sm" variant="secondary" onClick={() => { actions.setTableStatus(t.id, 'cleaning'); undoToast(`${t.label} em limpeza`) }}>
                        Fechar e limpar
                      </Button>
                    )}
                    {t.status === 'cleaning' && (
                      <Button size="sm" variant="primary" icon={<Sparkles aria-hidden="true" />} onClick={() => { actions.setTableStatus(t.id, 'free'); undoToast(`${t.label} livre`) }}>
                        Pronta
                      </Button>
                    )}
                    {t.status === 'reserved' && (
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="primary" className="flex-1" onClick={() => { actions.setTableStatus(t.id, 'occupied', t.partyName); undoToast('Cliente chegou', t.label) }}>
                          Chegou
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label={`Liberar ${t.label}`} onClick={() => { actions.setTableStatus(t.id, 'free'); undoToast(`${t.label} liberada`) }}>
                          <X aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">Ocupar uma mesa não abre pedido nem cobra nada. Lance o consumo pelo Balcão.</p>
      {seating && <SeatDialog table={seating} onClose={() => setSeating(null)} />}
    </div>
  )
}

function SeatDialog({ table, onClose }: { table: DiningTable; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const queue = state.waitlist.filter((w) => (w.status === 'waiting' || w.status === 'called') && w.partySize <= table.seats)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Ocupar ${table.label}`}
      description={`${table.seats} lugares · ${table.area}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              actions.setTableStatus(table.id, 'occupied', name.trim() || 'Cliente do balcão')
              undoToast(`${table.label} ocupada`)
              onClose()
            }}
          >
            Ocupar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome ou identificação" optional>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        {queue.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Ou acomode da fila (cabem nesta mesa)</p>
            <ul className="flex flex-col gap-1.5">
              {queue.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const r = actions.seatWaitlist(w.id, table.id)
                      if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                      undoToast(`${w.name} acomodado`, table.label)
                      onClose()
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    <span className="font-medium">{w.name}</span>
                    <span className="text-muted-foreground">{w.partySize} pessoas · {w.status === 'called' ? 'chamado' : 'aguardando'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Dialog>
  )
}

function Waitlist() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const now = useNow(30_000)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [size, setSize] = useState(2)
  const [seatFor, setSeatFor] = useState<Record<string, string>>({})
  const list = state.waitlist.filter((w) => w.status === 'waiting' || w.status === 'called').toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt))
  const free = state.tables.filter((t) => t.status === 'free')
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Panel flush title="Aguardando" description="A fila não garante horário. Chamar registra o momento; acomodar ocupa a mesa.">
        {list.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Ninguém na fila.</p>
        ) : (
          <ol className="divide-y divide-border">
            {list.map((w, i) => {
              const fits = free.filter((t) => t.seats >= w.partySize)
              return (
                <li key={w.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <span className="tabular flex size-8 items-center justify-center rounded-full bg-sunken text-sm font-semibold">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium">
                      {w.name}
                      {w.status === 'called' && <Badge tone="info">Chamado há {minutesSince(w.calledAt ?? w.joinedAt, now)} min</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {w.partySize} pessoas · esperando há {minutesSince(w.joinedAt, now)} min{w.phone ? ` · ${w.phone}` : ''}
                    </p>
                  </div>
                  {w.status === 'waiting' && (
                    <Button size="sm" variant="secondary" icon={<BellRing aria-hidden="true" />} onClick={() => { actions.callWaitlist(w.id); undoToast(`${w.name} chamado`) }}>
                      Chamar
                    </Button>
                  )}
                  <Select
                    size="sm"
                    aria-label={`Mesa para ${w.name}`}
                    value={seatFor[w.id] ?? ''}
                    placeholder={fits.length ? 'Mesa…' : 'Sem mesa livre'}
                    disabled={fits.length === 0}
                    onChange={(e) => setSeatFor((m) => ({ ...m, [w.id]: e.target.value }))}
                    options={fits.map((t) => ({ value: t.id, label: `${t.label} (${t.seats})` }))}
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!seatFor[w.id]}
                    onClick={() => {
                      const r = actions.seatWaitlist(w.id, seatFor[w.id])
                      if (!r.ok) return toast({ title: 'Não foi possível', description: r.error, tone: 'error' })
                      undoToast(`${w.name} acomodado`)
                    }}
                  >
                    Acomodar
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`${w.name} desistiu`} onClick={() => { actions.leaveWaitlist(w.id); undoToast(`${w.name} saiu da fila`) }}>
                    <X aria-hidden="true" />
                  </Button>
                </li>
              )
            })}
          </ol>
        )}
      </Panel>
      <Panel title="Adicionar à fila">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            const r = actions.addToWaitlist({ name, phone, partySize: size })
            if (!r.ok) return toast({ title: 'Confira os dados', description: r.error, tone: 'error' })
            undoToast(`${name.trim()} entrou na fila`)
            setName('')
            setPhone('')
            setSize(2)
          }}
        >
          <Field label="Nome para chamar" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Telefone" optional>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          </Field>
          <Field label="Pessoas">
            <Input type="number" min={1} max={20} value={size} onChange={(e) => setSize(Number(e.target.value) || 1)} />
          </Field>
          <Button type="submit" variant="primary" icon={<UserPlus aria-hidden="true" />}>
            Adicionar
          </Button>
        </form>
      </Panel>
    </div>
  )
}

/* ====================================================================== */
/* Reservas                                                               */
/* ====================================================================== */

export function ReservationsScreen() {
  return (
    <ModuleGate requires="dining.reservations">
      <Reservations />
    </ModuleGate>
  )
}

type DayFilter = 'today' | 'tomorrow' | 'week' | 'past'

function Reservations() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const now = useNow(60_000)
  const today = localDay(now)
  const [filter, setFilter] = useState<DayFilter>('today')
  const [creating, setCreating] = useState(false)
  const inFilter = (r: Reservation) => {
    const d = localDay(r.at)
    if (filter === 'today') return d === today
    if (filter === 'tomorrow') return d === addDays(today, 1)
    if (filter === 'week') return d >= today && d <= addDays(today, 7)
    return d < today
  }
  const rows = state.reservations.filter(inFilter).toSorted((a, b) => (filter === 'past' ? b.at.localeCompare(a.at) : a.at.localeCompare(b.at)))
  const table = new Map(state.tables.map((t) => [t.id, t]))
  const set = (r: Reservation, s: ReservationStatus, msg: string) => {
    const res = actions.setReservationStatus(r.id, s)
    if (!res.ok) return toast({ title: 'Não foi possível', description: res.error, tone: 'error' })
    undoToast(msg, r.customerName)
  }
  return (
    <PageLayout>
      <PageHeader
        title="Reservas"
        description="Reserva não cria pedido nem cobrança. Ao sentar, a mesa passa a ocupada."
        actions={
          <Button variant="primary" icon={<CalendarPlus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova reserva
          </Button>
        }
        tabs={
          <Tabs
            label="Período"
            value={filter}
            onValueChange={setFilter}
            items={[
              { value: 'today', label: 'Hoje', count: state.reservations.filter((r) => localDay(r.at) === today).length },
              { value: 'tomorrow', label: 'Amanhã' },
              { value: 'week', label: 'Próximos 7 dias' },
              { value: 'past', label: 'Anteriores' },
            ]}
          />
        }
      />
      {rows.length === 0 ? (
        <EmptyState variant="no-results" title="Sem reservas neste período" action={<Button variant="secondary" onClick={() => setCreating(true)}>Nova reserva</Button>} />
      ) : (
        <Panel flush>
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                <span className="tabular w-28 shrink-0 text-sm font-semibold">{fmtDateTime(r.at)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{r.customerName}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {r.partySize} pessoas · {r.tableId ? table.get(r.tableId)?.label : 'mesa a definir'} · {r.phone}
                    {r.notes && ` · ${r.notes}`}
                  </p>
                </div>
                <VocabBadge meta={RESERVATION_STATUS[r.status]} />
                {r.status === 'booked' && (
                  <Button size="sm" variant="ghost" icon={<Check aria-hidden="true" />} onClick={() => set(r, 'confirmed', 'Reserva confirmada')}>
                    Confirmar
                  </Button>
                )}
                {['booked', 'confirmed'].includes(r.status) && (
                  <>
                    <Button size="sm" variant="primary" onClick={() => set(r, 'seated', 'Cliente sentou')}>
                      Sentou
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => set(r, 'no_show', 'Não compareceu')}>
                      Não veio
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Cancelar reserva de ${r.customerName}`} onClick={() => set(r, 'canceled', 'Reserva cancelada')}>
                      <X aria-hidden="true" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {creating && <ReservationDialog defaultDay={filter === 'tomorrow' ? addDays(today, 1) : today} onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

function ReservationDialog({ defaultDay, onClose }: { defaultDay: string; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [customerName, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [partySize, setSize] = useState(2)
  const [day, setDay] = useState(defaultDay)
  const [time, setTime] = useState('20:00')
  const [tableId, setTableId] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const fits = state.tables.filter((t) => t.seats >= partySize)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova reserva"
      description={<span className="capitalize">{dayLabel(day)}</span>}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.createReservation({ customerName, phone, partySize, at: localIso(day, parseHhmm(time)), tableId: tableId || null, notes })
              if (!r.ok) return setError(r.error)
              undoToast('Reserva criada', `${customerName.trim()} · ${time}`)
              onClose()
            }}
          >
            Reservar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" required>
            <Input value={customerName} onChange={(e) => { setName(e.target.value); setError(null) }} autoFocus />
          </Field>
          <Field label="Telefone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          </Field>
          <Field label="Data">
            <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setError(null) }} />
          </Field>
          <Field label="Horário" hint={`Segura a mesa por ${state.operations.reservationDurationMin} min.`}>
            <Input type="time" step={900} value={time} onChange={(e) => { setTime(e.target.value); setError(null) }} />
          </Field>
          <Field label="Pessoas">
            <Input type="number" min={1} max={30} value={partySize} onChange={(e) => { setSize(Number(e.target.value) || 1); setError(null) }} />
          </Field>
          <Field label="Mesa" optional hint={fits.length === 0 ? 'Nenhuma mesa comporta este grupo; deixe sem mesa e junte mesas no dia.' : undefined}>
            <Select value={tableId} placeholder="Definir na chegada" onChange={(e) => { setTableId(e.target.value); setError(null) }} options={[{ value: '', label: 'Definir na chegada' }, ...fits.map((t) => ({ value: t.id, label: `${t.label} · ${t.seats} lugares · ${t.area}` }))]} />
          </Field>
        </div>
        <Field label="Observação" optional>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
