'use client'

import { Pencil, Plus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { localDay } from '@/domain/operations/time'
import { centsToInput, money, parseMoney } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Professional, ServiceOffering } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, Field, Input, Switch, Textarea } from '@matriz/primitives'
import { EmptyState } from '@matriz/ui'

/* ====================================================================== */
/* Serviços                                                               */
/* ====================================================================== */

export function ServicesScreen() {
  return (
    <ModuleGate requires="services.appointments">
      <Services />
    </ModuleGate>
  )
}

function Services() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [editing, setEditing] = useState<ServiceOffering | 'new' | null>(null)
  const pro = new Map(state.professionals.map((p) => [p.id, p.name.split(' ')[0]]))
  const booked = (id: string) => state.appointments.filter((a) => a.serviceId === id && ['scheduled', 'confirmed'].includes(a.status)).length
  return (
    <PageLayout>
      <PageHeader
        title="Serviços"
        description="O que você oferece, quanto dura e quem faz. A agenda usa a duração e o intervalo para evitar conflito."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing('new')}>
            Novo serviço
          </Button>
        }
      />
      {state.services.length === 0 ? (
        <EmptyState title="Nenhum serviço ainda" description="Cadastre o primeiro serviço para começar a agendar." action={<Button variant="primary" onClick={() => setEditing('new')}>Novo serviço</Button>} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {state.services.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                </div>
                <p className="tabular shrink-0 font-display text-lg font-semibold">{money(s.priceCents)}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge>{s.durationMin} min</Badge>
                {s.bufferMin > 0 && <Badge>+{s.bufferMin} min intervalo</Badge>}
                <Badge tone="info">{booked(s.id)} marcados</Badge>
              </div>
              <p className="text-sm text-muted-foreground">Quem faz: {s.professionalIds.map((id) => pro.get(id)).filter(Boolean).join(', ') || 'ninguém'}</p>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
                <Switch
                  checked={s.active}
                  onCheckedChange={() => {
                    actions.toggleService(s.id)
                    undoToast(s.active ? 'Serviço pausado' : 'Serviço reativado', s.active ? 'Agendamentos existentes continuam.' : undefined)
                  }}
                  label={s.active ? 'Disponível' : 'Pausado'}
                />
                <Button variant="ghost" size="sm" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(s)}>
                  Editar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <ServiceDialog service={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function ServiceDialog({ service, onClose }: { service: ServiceOffering | null; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [name, setName] = useState(service?.name ?? '')
  const [description, setDescription] = useState(service?.description ?? '')
  const [duration, setDuration] = useState(service?.durationMin ?? 60)
  const [buffer, setBuffer] = useState(service?.bufferMin ?? state.operations.appointmentBufferMin)
  const [price, setPrice] = useState(service ? centsToInput(service.priceCents) : '')
  const [pros, setPros] = useState<string[]>(service?.professionalIds ?? state.professionals.map((p) => p.id))
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={service ? `Editar ${service.name}` : 'Novo serviço'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const cents = parseMoney(price)
              if (cents === null) return setError('Preço inválido.')
              const r = actions.saveService({ id: service?.id, name, description, durationMin: duration, bufferMin: buffer, priceCents: cents, professionalIds: pros, active: service?.active ?? true })
              if (!r.ok) return setError(r.error)
              undoToast(service ? 'Serviço atualizado' : 'Serviço criado', name.trim())
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Preço" required>
            <Input value={price} onChange={(e) => setPrice(e.target.value)} prefix="R$" inputMode="decimal" placeholder="0,00" />
          </Field>
          <Field label="Duração" required>
            <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value) || 0)} suffix="min" />
          </Field>
          <Field label="Intervalo depois" hint="Limpeza, preparo ou deslocamento.">
            <Input type="number" min={0} step={5} value={buffer} onChange={(e) => setBuffer(Math.max(0, Number(e.target.value) || 0))} suffix="min" />
          </Field>
        </div>
        <Field label="Descrição" optional>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Quem faz</legend>
          {state.professionals.map((p) => (
            <Checkbox key={p.id} checked={pros.includes(p.id)} onCheckedChange={(v) => setPros((l) => (v ? [...l, p.id] : l.filter((x) => x !== p.id)))} label={`${p.name} · ${p.specialty}`} />
          ))}
        </fieldset>
      </div>
    </Dialog>
  )
}

/* ====================================================================== */
/* Profissionais                                                          */
/* ====================================================================== */

export function ProfessionalsScreen() {
  return (
    <ModuleGate requires="services.appointments">
      <Professionals />
    </ModuleGate>
  )
}

function Professionals() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(60_000)
  const today = localDay(now)
  const [editing, setEditing] = useState<Professional | 'new' | null>(null)
  return (
    <PageLayout>
      <PageHeader
        title="Profissionais"
        description="Quem atende, em que horário e quais serviços faz. Isto não é a equipe de acesso ao ERP."
        actions={
          <Button variant="primary" icon={<UserPlus aria-hidden="true" />} onClick={() => setEditing('new')}>
            Cadastrar profissional
          </Button>
        }
      />
      <Panel flush>
        <ul className="divide-y divide-border">
          {state.professionals.map((p) => {
            const todayCount = state.appointments.filter((a) => a.professionalId === p.id && localDay(a.startAt) === today && a.status !== 'canceled').length
            const svcs = state.services.filter((s) => s.professionalIds.includes(p.id)).map((s) => s.name)
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <Avatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {p.name}
                    {p.status === 'away' && <Badge tone="warning">Ausente</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {p.specialty} · {p.workStart}–{p.workEnd} · {svcs.join(', ') || 'sem serviços'}
                  </p>
                </div>
                <span className="text-sm">{todayCount} hoje</span>
                <Switch
                  checked={p.status === 'active'}
                  onCheckedChange={(v) => {
                    actions.setProfessionalStatus(p.id, v ? 'active' : 'away')
                    undoToast(v ? 'Profissional disponível' : 'Marcado como ausente', v ? undefined : 'Novos agendamentos ficam bloqueados; os existentes continuam.')
                  }}
                  label="Atendendo"
                />
                <Button variant="ghost" size="sm" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(p)}>
                  Editar
                </Button>
              </li>
            )
          })}
        </ul>
      </Panel>
      {editing && <ProfessionalDialog pro={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function ProfessionalDialog({ pro, onClose }: { pro: Professional | null; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [name, setName] = useState(pro?.name ?? '')
  const [specialty, setSpecialty] = useState(pro?.specialty ?? '')
  const [workStart, setStart] = useState(pro?.workStart ?? '09:00')
  const [workEnd, setEnd] = useState(pro?.workEnd ?? '18:00')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={pro ? `Editar ${pro.name}` : 'Cadastrar profissional'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.saveProfessional({ id: pro?.id, name, specialty, workStart, workEnd })
              if (!r.ok) return setError(r.error)
              undoToast(pro ? 'Profissional atualizado' : 'Profissional cadastrado', name.trim())
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Especialidade" optional>
            <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
          </Field>
          <Field label="Início do expediente">
            <Input type="time" value={workStart} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fim do expediente">
            <Input type="time" value={workEnd} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {!pro && <p className="text-sm text-muted-foreground">Depois de cadastrar, marque em Serviços o que essa pessoa faz.</p>}
      </div>
    </Dialog>
  )
}
