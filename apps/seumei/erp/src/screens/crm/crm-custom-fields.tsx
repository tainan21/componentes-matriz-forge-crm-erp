'use client'

import { Plus, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useErp, useErpActions } from '@/mocks/store'
import { Panel, useToast } from '@matriz/blocks'
import { Button, Field, Input } from '@matriz/primitives'

export function CustomFieldsPanel({ customerId }: { customerId: string }) {
  const erp = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const [newLabel, setNewLabel] = useState('')

  const customer = erp.customers.find((c) => c.id === customerId)
  if (!customer) return null
  const defs = erp.settings.crmCustomFields ?? []
  const values = customer.customFields ?? {}

  const saveValue = (fieldId: string, raw: string) => {
    const value = raw.trim()
    if ((values[fieldId] ?? '') === value) return
    actions.updateCustomer(customer.id, { customFields: { ...values, [fieldId]: value } }, 'Campo personalizado')
    toast({ title: 'Campo salvo', tone: 'success' })
  }

  const addField = (e: FormEvent) => {
    e.preventDefault()
    const label = newLabel.trim()
    if (!label) return
    if (defs.some((d) => d.label.toLowerCase() === label.toLowerCase())) {
      toast({ title: 'Já existe um campo com esse nome', tone: 'warning' })
      return
    }
    actions.updateSettings({ crmCustomFields: [...defs, { id: `cf_${Date.now().toString(36)}`, label }] }, 'Criou campo personalizado')
    setNewLabel('')
    toast({ title: `Campo "${label}" criado`, description: 'Ele aparece em todos os clientes.', tone: 'success' })
  }

  const removeField = (id: string, label: string) => {
    actions.updateSettings({ crmCustomFields: defs.filter((d) => d.id !== id) }, 'Removeu campo personalizado')
    toast({ title: `Campo "${label}" removido`, description: 'Os valores já preenchidos ficam guardados.', tone: 'info' })
  }

  return (
    <Panel title="Campos personalizados" description="Informações que só o seu negócio precisa. Valem para todos os clientes.">
      <div className="flex flex-col gap-4">
        {defs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum campo ainda. Crie o primeiro abaixo, como &quot;Tamanho preferido&quot; ou &quot;Indicado por&quot;.</p>
        ) : (
          defs.map((d) => (
            <Field
              key={d.id}
              label={d.label}
              action={
                <Button variant="ghost" size="icon" aria-label={`Remover campo ${d.label}`} onClick={() => removeField(d.id, d.label)}>
                  <X className="size-4" aria-hidden="true" />
                </Button>
              }
            >
              <Input
                key={`${customer.id}-${d.id}`}
                defaultValue={values[d.id] ?? ''}
                placeholder="Não informado"
                onBlur={(e) => saveValue(d.id, e.currentTarget.value)}
              />
            </Field>
          ))
        )}
        <form onSubmit={addField} className="flex items-end gap-2">
          <Field label="Novo campo" className="flex-1">
            <Input value={newLabel} onChange={(e) => setNewLabel(e.currentTarget.value)} placeholder="Nome do campo" maxLength={40} />
          </Field>
          <Button type="submit" variant="outline" disabled={!newLabel.trim()}>
            <Plus className="size-4" aria-hidden="true" />
            Criar
          </Button>
        </form>
      </div>
    </Panel>
  )
}
