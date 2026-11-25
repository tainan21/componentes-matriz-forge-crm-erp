'use client'

import { AlertTriangle, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, MessageCircle, Plus, RefreshCw, X } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Badge, Button, GlowFrame, Skeleton } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { brl } from '../lab/fixtures'

/* =========================== Agenda / reservas =========================== */

const START = 8
const END = 18
const SLOT_H = 44
const HOURS = Array.from({ length: END - START }, (_, i) => START + i)

const PROS = [
  { id: 'ana', name: 'Ana Souza', role: 'Cabelo' },
  { id: 'bia', name: 'Bia Lima', role: 'Unhas' },
  { id: 'caio', name: 'Caio Reis', role: 'Barba' },
]

type Status = 'confirmado' | 'aguardando' | 'atendendo' | 'concluido'

interface Booking {
  id: string
  pro: string
  start: number
  duration: number
  client: string
  service: string
  price: number
  status: Status
}

const STATUS: Record<Status, { label: string; tone: 'success' | 'warning' | 'brand' | 'neutral'; block: string }> = {
  confirmado: { label: 'Confirmado', tone: 'success', block: 'border-success/40 bg-success/12' },
  aguardando: { label: 'Aguardando confirmação', tone: 'warning', block: 'border-warning/50 bg-warning/12 bg-hatch' },
  atendendo: { label: 'Em atendimento', tone: 'brand', block: 'border-primary bg-primary/18' },
  concluido: { label: 'Concluído', tone: 'neutral', block: 'border-border bg-muted text-muted-foreground' },
}

const INITIAL: Booking[] = [
  { id: 'b1', pro: 'ana', start: 8.5, duration: 1, client: 'Helena Prado', service: 'Corte e escova', price: 120, status: 'concluido' },
  { id: 'b2', pro: 'ana', start: 10, duration: 1.5, client: 'Marina Costa', service: 'Coloração', price: 260, status: 'atendendo' },
  { id: 'b3', pro: 'ana', start: 14, duration: 1, client: 'Lúcia Ferraz', service: 'Corte', price: 90, status: 'confirmado' },
  { id: 'b4', pro: 'bia', start: 9, duration: 1, client: 'João Batista', service: 'Manicure', price: 45, status: 'concluido' },
  { id: 'b5', pro: 'bia', start: 11, duration: 1.5, client: 'Studio Bambu', service: 'Pé e mão', price: 80, status: 'confirmado' },
  { id: 'b6', pro: 'bia', start: 15.5, duration: 1, client: 'Rafael Nogueira', service: 'Spa dos pés', price: 70, status: 'aguardando' },
  { id: 'b7', pro: 'caio', start: 9.5, duration: 0.5, client: 'Pedro Alves', service: 'Barba', price: 40, status: 'concluido' },
  { id: 'b8', pro: 'caio', start: 13, duration: 1, client: 'Tiago Melo', service: 'Corte e barba', price: 95, status: 'confirmado' },
  { id: 'b9', pro: 'caio', start: 16, duration: 1, client: 'Lucas Prates', service: 'Corte', price: 60, status: 'aguardando' },
]

const NOW = 10.75
const fmt = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, '0') : '00'}`
const DAYS = [
  { d: 'Seg', n: 11 },
  { d: 'Ter', n: 12 },
  { d: 'Qua', n: 13 },
  { d: 'Qui', n: 14 },
  { d: 'Sex', n: 15 },
  { d: 'Sáb', n: 16 },
]

/** Day view with one column per professional. Click an empty slot to book, a booking to inspect. */
export function AgendaScreen() {
  const [bookings, setBookings] = useState(INITIAL)
  const [selected, setSelected] = useState<string | null>('b2')
  const [day, setDay] = useState(3)
  const current = bookings.find((b) => b.id === selected) ?? null
  const revenue = bookings.filter((b) => b.status !== 'aguardando').reduce((s, b) => s + b.price, 0)
  const pending = bookings.filter((b) => b.status === 'aguardando').length

  const book = (pro: string, start: number) => {
    const clash = bookings.some((b) => b.pro === pro && start < b.start + b.duration && start + 1 > b.start)
    if (clash || start + 1 > END) return
    const id = `n${Date.now()}`
    setBookings((bs) => [...bs, { id, pro, start, duration: 1, client: 'Novo cliente', service: 'Horário reservado', price: 0, status: 'aguardando' }])
    setSelected(id)
  }
  const setStatus = (id: string, status: Status) => setBookings((bs) => bs.map((b) => (b.id === id ? { ...b, status } : b)))
  const remove = (id: string) => {
    setBookings((bs) => bs.filter((b) => b.id !== id))
    setSelected(null)
  }

  return (
    <div className="flex min-h-[680px] flex-col gap-5 p-4 @2xl:p-6">
      <header className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Agenda · novembro</span>
          <h2 className="font-display text-3xl">Quinta, 14</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border bg-card p-0.5">
            <Button variant="ghost" size="icon-sm" aria-label="Dia anterior" onClick={() => setDay((d) => Math.max(0, d - 1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <ol className="flex" aria-label="Dias da semana">
              {DAYS.map((d, i) => (
                <li key={d.n}>
                  <button
                    type="button"
                    onClick={() => setDay(i)}
                    aria-current={i === day ? 'date' : undefined}
                    className={cn('flex w-11 flex-col items-center rounded-lg py-1 text-[11px] transition-colors', i === day ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
                  >
                    {d.d}
                    <span className="tabular text-sm">{d.n}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Button variant="ghost" size="icon-sm" aria-label="Próximo dia" onClick={() => setDay((d) => Math.min(DAYS.length - 1, d + 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />} onClick={() => book('caio', 11)}>
            Novo horário
          </Button>
        </div>
      </header>

      <ul className="grid grid-cols-3 gap-3" aria-label="Resumo do dia">
        <li className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card p-3.5">
          <span className="text-xs text-muted-foreground">Horários</span>
          <span className="tabular font-display text-xl">{bookings.length}</span>
        </li>
        <li className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card p-3.5">
          <span className="text-xs text-muted-foreground">Previsto no dia</span>
          <span className="tabular font-display text-xl">{brl(revenue)}</span>
        </li>
        <li className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card p-3.5">
          <span className="text-xs text-muted-foreground">A confirmar</span>
          <span className={cn('tabular font-display text-xl', pending > 0 && 'text-warning')}>{pending}</span>
        </li>
      </ul>

      <div className="flex min-w-0 flex-1 flex-col gap-4 @4xl:flex-row">
        <div className="min-w-0 flex-1 overflow-x-auto rounded-2xl border border-border bg-card">
          <div className="grid min-w-[520px]" style={{ gridTemplateColumns: `56px repeat(${PROS.length}, minmax(0, 1fr))` }}>
            <div className="border-b border-border" />
            {PROS.map((p) => (
              <div key={p.id} className="flex items-center gap-2 border-b border-l border-border px-3 py-2.5">
                <Avatar name={p.name} size="sm" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{p.name}</span>
                  <span className="text-[11px] text-muted-foreground">{p.role}</span>
                </span>
              </div>
            ))}

            <div className="relative" style={{ height: HOURS.length * SLOT_H }}>
              {HOURS.map((h, i) => (
                <span key={h} className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-muted-foreground" style={{ top: i * SLOT_H }}>
                  {i === 0 ? '' : `${h}h`}
                </span>
              ))}
            </div>
            {PROS.map((p) => (
              <div key={p.id} className="relative border-l border-border" style={{ height: HOURS.length * SLOT_H }}>
                {HOURS.map((h, i) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => book(p.id, h)}
                    aria-label={`Reservar ${fmt(h)} com ${p.name}`}
                    className="group/slot absolute inset-x-0 flex items-center justify-center border-t border-border/60 text-[11px] text-muted-foreground outline-none hover:bg-foreground/[0.03] focus-visible:bg-primary/10"
                    style={{ top: i * SLOT_H, height: SLOT_H }}
                  >
                    <span className="flex items-center gap-1 opacity-0 transition-opacity group-hover/slot:opacity-100 group-focus-visible/slot:opacity-100">
                      <Plus className="size-3" aria-hidden="true" />
                      {fmt(h)}
                    </span>
                  </button>
                ))}
                {bookings
                  .filter((b) => b.pro === p.id)
                  .map((b) => {
                    const on = b.id === selected
                    const block = (
                      <button
                        type="button"
                        onClick={() => setSelected(b.id)}
                        aria-pressed={on}
                        className={cn('flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-lg border px-2 py-1 text-left text-xs leading-tight transition-shadow', STATUS[b.status].block, on && 'shadow-elev-2')}
                      >
                        <span className="flex min-w-0 items-baseline justify-between gap-2">
                          <span className="truncate font-semibold">{b.client}</span>
                          {b.duration >= 1 && <span className="tabular shrink-0 opacity-70">{fmt(b.start)}</span>}
                        </span>
                        {b.duration >= 1 && <span className="truncate opacity-80">{b.service}</span>}
                      </button>
                    )
                    return (
                      <div key={b.id} className="absolute inset-x-1 z-10" style={{ top: (b.start - START) * SLOT_H + 2, height: b.duration * SLOT_H - 4 }}>
                        {b.status === 'atendendo' ? (
                          <GlowFrame variant="pulse" className="h-full rounded-lg">
                            {block}
                          </GlowFrame>
                        ) : (
                          block
                        )}
                      </div>
                    )
                  })}
                {day === 3 && (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-destructive" style={{ top: (NOW - START) * SLOT_H }}>
                    {p.id === PROS[0].id && <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-destructive" />}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <aside aria-label="Detalhe do horário" className="flex w-full shrink-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 @4xl:w-72">
          {current ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <Badge tone={STATUS[current.status].tone} dot>
                    {STATUS[current.status].label}
                  </Badge>
                  <p className="pt-1 font-display text-lg leading-snug">{current.client}</p>
                  <p className="text-sm text-muted-foreground">{current.service}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Fechar detalhe" onClick={() => setSelected(null)}>
                  <X aria-hidden="true" />
                </Button>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Horário</dt>
                  <dd className="tabular flex items-center gap-1.5 font-medium">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {fmt(current.start)}–{fmt(current.start + current.duration)}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Com</dt>
                  <dd className="font-medium">{PROS.find((p) => p.id === current.pro)?.name.split(' ')[0]}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Valor</dt>
                  <dd className="tabular font-medium">{current.price ? brl(current.price) : 'A definir'}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Dia</dt>
                  <dd className="flex items-center gap-1.5 font-medium">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {DAYS[day].d}, {DAYS[day].n}
                  </dd>
                </div>
              </dl>
              <div className="mt-auto flex flex-col gap-2">
                {current.status === 'aguardando' && (
                  <Button variant="primary" size="sm" icon={<Check aria-hidden="true" />} onClick={() => setStatus(current.id, 'confirmado')}>
                    Confirmar horário
                  </Button>
                )}
                {current.status === 'confirmado' && (
                  <Button variant="primary" size="sm" onClick={() => setStatus(current.id, 'atendendo')}>
                    Iniciar atendimento
                  </Button>
                )}
                {current.status === 'atendendo' && (
                  <Button variant="primary" size="sm" icon={<Check aria-hidden="true" />} onClick={() => setStatus(current.id, 'concluido')}>
                    Concluir atendimento
                  </Button>
                )}
                <Button variant="secondary" size="sm" icon={<MessageCircle aria-hidden="true" />}>
                  Lembrar pelo WhatsApp
                </Button>
                {current.status !== 'concluido' && (
                  <Button variant="ghost" size="sm" onClick={() => remove(current.id)}>
                    Cancelar horário
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
              <CalendarDays className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">Nenhum horário selecionado</p>
              <p className="text-xs leading-relaxed text-muted-foreground">Toque em um horário para ver os detalhes ou num espaço vazio para reservar.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

/* =========================== Estados de dashboard =========================== */

/** Loading: the real grid with skeletons, so the page does not jump when data arrives. */
export function DashboardLoading() {
  return (
    <div className="flex min-h-[680px] flex-col gap-5 p-4 @2xl:p-8" role="status" aria-label="Carregando painel">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-2 w-full" />
          </div>
        ))}
      </div>
      <div className="grid flex-1 gap-3 @3xl:grid-cols-3">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 @3xl:col-span-2">
          <Skeleton className="h-4 w-40" />
          <div className="flex flex-1 items-end gap-2 pt-4">
            {[40, 65, 50, 80, 72, 95, 60, 85, 70, 100, 78, 90].map((h, i) => (
              <Skeleton key={i} className="flex-1 rounded-md" style={{ height: `${h * 1.8}px` }} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-4 w-28" />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Carregando os dados do painel…</span>
    </div>
  )
}

/** Error: what failed, what still works, and one clear way to retry. */
export function DashboardError({ onRetry }: { onRetry: () => void }) {
  const [retrying, setRetrying] = useState(false)
  return (
    <div className="flex min-h-[680px] flex-col gap-5 p-4 @2xl:p-8">
      <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/40 bg-destructive/[0.06] p-5 @2xl:flex-row @2xl:items-center">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <p className="font-display text-lg">Não conseguimos atualizar o painel</p>
          <p className="text-sm leading-relaxed text-muted-foreground">A conexão com o serviço de vendas caiu às 10:42. Os números abaixo são da última leitura e podem estar desatualizados.</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={<RefreshCw className={cn(retrying && 'animate-spin')} aria-hidden="true" />}
          disabled={retrying}
          onClick={() => {
            setRetrying(true)
            window.setTimeout(onRetry, 900)
          }}
        >
          {retrying ? 'Tentando…' : 'Tentar de novo'}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 opacity-60 @3xl:grid-cols-4" aria-label="Última leitura">
        {[
          ['Receita do mês', 'R$ 15,2 mil'],
          ['Pedidos', '1.284'],
          ['Ticket médio', 'R$ 118'],
          ['Clientes novos', '96'],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 rounded-2xl border border-dashed border-border bg-card p-4">
            <span className="text-xs text-muted-foreground">{k}</span>
            <span className="tabular font-display text-xl">{v}</span>
            <span className="text-[11px] text-muted-foreground">às 10:42</span>
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-10 text-center">
        <p className="text-sm font-medium">Gráficos pausados</p>
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">Eles voltam sozinhos assim que a conexão for restabelecida. Vender, cadastrar e receber continuam funcionando normalmente.</p>
      </div>
    </div>
  )
}
