'use client'

import { Copy, ExternalLink, Link2 } from 'lucide-react'
import { useState } from 'react'
import { availableSlots, bookableServices, bookingSettings } from '@/domain/operations/booking'
import { addDays, localDay } from '@/domain/operations/time'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { BookingSettings } from '@/mocks/types'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, Dialog, useToast } from '@matriz/blocks'
import { Badge, Button, Checkbox, Field, Input, Select, Switch, Textarea } from '@matriz/primitives'

/** Owner-side setup of the public booking link: on/off, rules, which services, live preview count. */
export function BookingLinkDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { snapshot } = useExperience()
  const { toast } = useToast()
  const now = useNow(60_000)
  const [draft, setDraft] = useState<BookingSettings>(() => bookingSettings(state))
  const [error, setError] = useState<string | null>(null)
  const path = `/agendar/${snapshot.company.slug}`
  const url = typeof window === 'undefined' ? path : `${window.location.origin}${path}`
  const set = <K extends keyof BookingSettings>(k: K, v: BookingSettings[K]) => {
    setDraft((d) => ({ ...d, [k]: v }))
    setError(null)
  }
  const activeServices = state.services.filter((s) => s.active)
  const visible = bookableServices(state.services, state.professionals, draft)
  const pros = state.professionals.filter((p) => p.status === 'active')
  const nextWeekSlots = visible[0]
    ? Array.from({ length: 7 }, (_, i) => addDays(localDay(now), i)).reduce((n, day) => n + availableSlots({ service: visible[0], professionals: pros, professionalId: null, appointments: state.appointments, day, nowMs: now, settings: draft }).length, 0)
    : 0

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Link de agendamento"
      description="Seus clientes escolhem serviço e horário sozinhos. Os horários respeitam expediente, duração, intervalo e a agenda já ocupada."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.saveBookingSettings(draft)
              if (!r.ok) return setError(r.error)
              toast({ title: draft.enabled ? 'Link de agendamento atualizado' : 'Agendamento online pausado', tone: 'success' })
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Link2 className="size-4" aria-hidden="true" />
              Agendamento online
              <Badge tone={draft.enabled ? 'success' : 'neutral'}>{draft.enabled ? 'Ativo' : 'Pausado'}</Badge>
            </p>
            <p className="truncate text-xs text-muted-foreground">{url}</p>
          </div>
          <Switch checked={draft.enabled} onCheckedChange={(v) => set('enabled', v)} aria-label="Ativar agendamento online" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Copy aria-hidden="true" />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                toast({ title: 'Link copiado', description: 'Cole na bio do Instagram ou no WhatsApp Business.', tone: 'success' })
              } catch {
                toast({ title: 'Não deu para copiar', description: url, tone: 'error' })
              }
            }}
          >
            Copiar link
          </Button>
          <a href={path} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium hover:bg-accent">
            <ExternalLink className="size-4" aria-hidden="true" />
            Abrir como cliente
          </a>
        </div>
        {draft.enabled && visible.length > 0 && (
          <p className="rounded-xl bg-sunken px-4 py-2.5 text-sm">
            Com essas regras, <strong>{visible[0].name}</strong> tem <strong className="tabular">{nextWeekSlots}</strong> horários livres nos próximos 7 dias.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Antecedência mínima" hint="Evita marcação em cima da hora.">
            <Select value={String(draft.minNoticeMin)} onChange={(e) => set('minNoticeMin', Number(e.target.value))} options={[{ value: '0', label: 'Sem mínimo' }, { value: '60', label: '1 hora' }, { value: '120', label: '2 horas' }, { value: '240', label: '4 horas' }, { value: '1440', label: '1 dia' }]} />
          </Field>
          <Field label="Até quantos dias à frente">
            <Input type="number" min={1} max={90} value={draft.maxDaysAhead} onChange={(e) => set('maxDaysAhead', Number(e.target.value))} />
          </Field>
          <Field label="Horários a cada">
            <Select value={String(draft.slotStepMin)} onChange={(e) => set('slotStepMin', Number(e.target.value))} options={[{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '60', label: '1 hora' }]} />
          </Field>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <Checkbox checked={draft.autoConfirm} onCheckedChange={(v) => set('autoConfirm', v === true)} className="mt-0.5" />
          <span>
            <span className="font-medium">Confirmar automaticamente</span>
            <span className="block text-xs text-muted-foreground">Sem isso, o agendamento entra como “agendado” e você confirma pelo WhatsApp.</span>
          </span>
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Serviços no link</legend>
          {activeServices.length === 0 && <p className="text-sm text-muted-foreground">Nenhum serviço ativo.</p>}
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {activeServices.map((s) => {
              const shown = !draft.hiddenServiceIds.includes(s.id)
              return (
                <li key={s.id}>
                  <label className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-accent/40">
                    <Checkbox checked={shown} onCheckedChange={() => set('hiddenServiceIds', shown ? [...draft.hiddenServiceIds, s.id] : draft.hiddenServiceIds.filter((x) => x !== s.id))} />
                    <span className="truncate">{s.name}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </fieldset>
        <Field label="Mensagem de boas-vindas" optional>
          <Textarea rows={2} maxLength={200} value={draft.welcome} onChange={(e) => set('welcome', e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
