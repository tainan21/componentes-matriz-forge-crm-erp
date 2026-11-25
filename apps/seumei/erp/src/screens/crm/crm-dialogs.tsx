'use client'

import { useMemo, useState } from 'react'
import { type CustomerRef, DEAL_STAGES, type DealStage, INTERACTION_KINDS, INTERACTION_META, type InteractionKind, STAGE_META } from '@/domain/crm/contracts'
import { customerRefsFromErp } from '@/adapters/erp-crm-port'
import { useCrmActions } from '@/mocks/crm-store'
import { useErp } from '@/mocks/store'
import { Dialog, useToast } from '@matriz/blocks'
import { Button, CurrencyInput, Field, Input, Select, Textarea } from '@matriz/primitives'

/** ERP customers as the CRM sees them (read-only port). */
export function useCustomerRefs(): CustomerRef[] {
  const erp = useErp()
  return useMemo(() => customerRefsFromErp(erp), [erp])
}

export function useMembers() {
  const erp = useErp()
  return { members: erp.members.filter((m) => m.status === 'active'), me: erp.currentMemberId, nameOf: (id: string) => erp.members.find((m) => m.id === id)?.name ?? 'Pessoa' }
}

export function DealDialog({ customerId = null, onClose }: { customerId?: string | null; onClose: () => void }) {
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { members, me } = useMembers()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [customer, setCustomer] = useState(customerId ?? '')
  const [valueCents, setValueCents] = useState<number | null>(null)
  const [stage, setStage] = useState<DealStage>('lead')
  const [owner, setOwner] = useState(me)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const submit = () => {
    if (!actions) return
    const res = actions.createDeal({ title, customerId: customer || null, valueCents: valueCents ?? 0, stage, ownerId: owner })
    if (!res.ok) {
      setErrors(res.fieldErrors)
      return
    }
    toast({ title: 'Oportunidade criada', description: title.trim(), tone: 'success' })
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova oportunidade"
      description="O cliente vem do cadastro do ERP. Nada é cadastrado duas vezes."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Criar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="O que está sendo negociado" error={errors.title}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="Ex.: Coffee break mensal" />
        </Field>
        <Field label="Cliente" optional>
          <Select value={customer} onChange={(e) => setCustomer(e.target.value)} options={[{ value: '', label: 'Ainda sem cadastro' }, ...customers.map((c) => ({ value: c.id, label: c.name }))]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor estimado" error={errors.valueCents}>
            <CurrencyInput valueCents={valueCents} onValueChange={setValueCents} />
          </Field>
          <Field label="Etapa">
            <Select value={stage} onChange={(e) => setStage(e.target.value as DealStage)} options={DEAL_STAGES.filter((s) => s !== 'lost').map((s) => ({ value: s, label: STAGE_META[s].label }))} />
          </Field>
        </div>
        <Field label="Responsável">
          <Select value={owner} onChange={(e) => setOwner(e.target.value)} options={members.map((m) => ({ value: m.id, label: m.name }))} />
        </Field>
      </form>
    </Dialog>
  )
}

function inTwoDays(): string {
  return new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
}

export function TaskDialog({ customerId = null, dealId = null, onClose }: { customerId?: string | null; dealId?: string | null; onClose: () => void }) {
  const actions = useCrmActions()
  const customers = useCustomerRefs()
  const { members, me } = useMembers()
  const { toast } = useToast()
  const preset = customers.find((c) => c.id === customerId)
  const [title, setTitle] = useState(preset ? `Falar com ${preset.name.split(' ')[0]}` : '')
  const [customer, setCustomer] = useState(customerId ?? '')
  const [due, setDue] = useState(inTwoDays)
  const [assignee, setAssignee] = useState(me)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const submit = () => {
    if (!actions) return
    const res = actions.addTask({ title, customerId: customer || null, dealId, dueAt: `${due}T12:00:00-03:00`, assigneeId: assignee })
    if (!res.ok) {
      setErrors(res.fieldErrors)
      return
    }
    toast({ title: 'Tarefa criada', tone: 'success' })
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova tarefa"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Criar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="O que fazer" error={errors.title}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </Field>
        <Field label="Cliente" optional>
          <Select value={customer} onChange={(e) => setCustomer(e.target.value)} options={[{ value: '', label: 'Nenhum' }, ...customers.map((c) => ({ value: c.id, label: c.name }))]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prazo" error={errors.dueAt}>
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Responsável">
            <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} options={members.map((m) => ({ value: m.id, label: m.name }))} />
          </Field>
        </div>
      </form>
    </Dialog>
  )
}

export function InteractionForm({ customerId, dealId = null }: { customerId: string; dealId?: string | null }) {
  const actions = useCrmActions()
  const { toast } = useToast()
  const [kind, setKind] = useState<InteractionKind>('whatsapp')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | undefined>()
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!actions) return
        const res = actions.logInteraction({ customerId, dealId, kind, text })
        if (!res.ok) {
          setError(res.fieldErrors.text ?? res.message)
          return
        }
        setText('')
        setError(undefined)
        toast({ title: 'Contato registrado', tone: 'success' })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <Field label="Canal">
          <Select value={kind} onChange={(e) => setKind(e.target.value as InteractionKind)} options={INTERACTION_KINDS.map((k) => ({ value: k, label: INTERACTION_META[k].label }))} />
        </Field>
        <Field label="O que aconteceu" error={error}>
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex.: Pediu proposta até sexta." />
        </Field>
      </div>
      <Button type="submit" variant="secondary" size="sm" className="self-end">
        Registrar contato
      </Button>
    </form>
  )
}
