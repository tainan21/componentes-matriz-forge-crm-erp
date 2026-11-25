'use client'

import { Clock, Eye, MapPin, Paintbrush, Plus, Power, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { fmtDateTime, money } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { StoreSettings } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, PageHeader, PageLayout, Panel, SaveBar, Tabs } from '@matriz/blocks'
import { Badge, Button, Field, Input, Switch, Textarea } from '@matriz/primitives'
import { ProductThumb } from '@matriz/product-ui/seumei-erp'
import { cn, useUnsavedChangesGuard } from '@matriz/react-utils'
import { Timeline } from '@matriz/ui'

const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export function StoreScreen() {
  return (
    <ModuleGate module="store">
      <StoreInner />
    </ModuleGate>
  )
}

function isOpenNow(hours: StoreSettings['hours']) {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
  const h = hours.find((x) => x.day === now.getDay())
  if (!h || h.closed) return false
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return hm >= h.open && hm < h.close
}

function StoreInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { snapshot } = useExperience()
  const [tab, setTab] = useState<'operation' | 'hours' | 'contact' | 'history'>('operation')
  const [draft, setDraft] = useState<StoreSettings>(state.store)
  const dirty = JSON.stringify({ ...draft, history: [] }) !== JSON.stringify({ ...state.store, history: [] })
  useUnsavedChangesGuard(dirty)
  const online = state.products.filter((p) => p.status === 'active' && p.channels.includes('online'))
  const openNow = isOpenNow(state.store.hours) && state.store.acceptingOrders
  const slug = snapshot.store.storeSlug ?? snapshot.company.slug
  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const hoursError = draft.hours.some((h) => !h.closed && h.close <= h.open)

  return (
    <PageLayout>
      <PageHeader
        title="Loja"
        description="Como a loja online funciona por trás: se aceita pedidos, horários, retirada e contato. Modelo, visual e componentes da vitrine ficam no Store Studio."
        meta={
          <>
            <Badge tone={openNow ? 'success' : 'neutral'} size="md">
              {openNow ? 'Aberta agora' : state.store.acceptingOrders ? 'Fora do horário' : 'Pausada'}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">{slug}.seumei.app</span>
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/erp/store/preview" variant="secondary" icon={<Eye aria-hidden="true" />}>
              Ver prévia
            </LinkButton>
            <LinkButton href="?loja=editar" variant="primary" icon={<Paintbrush aria-hidden="true" />}>
              Store Studio
            </LinkButton>
          </div>
        }
        tabs={
          <Tabs
            label="Loja"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'operation', label: 'Operação' },
              { value: 'hours', label: 'Horários' },
              { value: 'contact', label: 'Endereços e contato' },
              { value: 'history', label: 'Histórico' },
            ]}
          />
        }
      />

      {tab === 'operation' && (
        <>
          <div className={cn('flex flex-wrap items-center gap-4 rounded-2xl border-2 p-5', draft.acceptingOrders ? 'border-border-strong bg-primary/12' : 'border-border bg-sunken/70')}>
            <span className={cn('flex size-12 items-center justify-center rounded-xl border-2 border-border-strong', draft.acceptingOrders ? 'bg-primary text-primary-foreground shadow-hard' : 'bg-card')}>
              <Power className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold">{draft.acceptingOrders ? 'Recebendo pedidos online' : 'Pedidos online pausados'}</p>
              <p className="text-sm text-muted-foreground">Pausar não tira a loja do ar: clientes veem o cardápio e um aviso de “voltamos já”.</p>
            </div>
            <Switch checked={draft.acceptingOrders} onCheckedChange={(v) => set('acceptingOrders', v)} aria-label="Aceitar pedidos online" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Retirada">
              <div className="flex flex-col gap-4">
                <Switch checked={draft.pickupEnabled} onCheckedChange={(v) => set('pickupEnabled', v)} label="Permitir retirada no balcão" />
                <Field label="Instruções de retirada" hint="Aparece na confirmação do pedido.">
                  <Textarea value={draft.pickupInstructions} onChange={(e) => set('pickupInstructions', e.target.value)} rows={3} disabled={!draft.pickupEnabled} />
                </Field>
              </div>
            </Panel>
            <Panel title="Entrega e preparo">
              <div className="flex flex-col gap-4">
                <Switch checked={draft.deliveryEnabled} onCheckedChange={(v) => set('deliveryEnabled', v)} label="Oferecer entrega" description="Taxas e raio de entrega ficam para a integração de logística." />
                <Field label="Tempo médio de preparo" hint="Usado para prometer horário ao cliente.">
                  <Input type="number" min={5} max={180} value={draft.prepTimeMinutes} onChange={(e) => set('prepTimeMinutes', Math.max(5, Number(e.target.value) || 5))} suffix="min" />
                </Field>
              </div>
            </Panel>
          </div>
          <Panel title="No cardápio online" description={`${online.length} produtos ativos marcados para a loja.`} flush>
            <ul className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
              {online.slice(0, 9).map((p) => (
                <li key={p.id} className="flex items-center gap-3 bg-card px-4 py-3">
                  <ProductThumb name={p.name} image={p.image} color={state.categories.find((c) => c.id === p.categoryId)?.color} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                  <span className="tabular text-sm">{money(Math.min(...p.variants.map((v) => v.priceCents)))}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}

      {tab === 'hours' && (
        <Panel title="Horário de funcionamento" description="Fora do horário a loja aceita só encomendas para o próximo período.">
          {hoursError && (
            <Callout tone="danger" className="mb-4">
              Algum dia fecha antes de abrir. Corrija para salvar.
            </Callout>
          )}
          <ul className="flex flex-col divide-y divide-border">
            {[...draft.hours].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7)).map((h) => (
              <li key={h.day} className="flex flex-wrap items-center gap-4 py-3">
                <span className="w-24 font-medium">{DAYS[h.day]}</span>
                <Switch size="sm" checked={!h.closed} onCheckedChange={(v) => set('hours', draft.hours.map((x) => (x.day === h.day ? { ...x, closed: !v } : x)))} aria-label={`Abre ${DAYS[h.day]}`} />
                {h.closed ? (
                  <span className="text-sm text-muted-foreground">Fechado</span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Input type="time" value={h.open} onChange={(e) => set('hours', draft.hours.map((x) => (x.day === h.day ? { ...x, open: e.target.value } : x)))} aria-label={`Abre às, ${DAYS[h.day]}`} className="w-28" />
                    <span className="text-muted-foreground">até</span>
                    <Input type="time" value={h.close} onChange={(e) => set('hours', draft.hours.map((x) => (x.day === h.day ? { ...x, close: e.target.value } : x)))} aria-label={`Fecha às, ${DAYS[h.day]}`} className="w-28" aria-invalid={h.close <= h.open || undefined} />
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            icon={<Clock aria-hidden="true" />}
            onClick={() => {
              const ref = draft.hours.find((h) => h.day === 1)
              if (ref) set('hours', draft.hours.map((h) => (h.day >= 1 && h.day <= 5 ? { ...h, open: ref.open, close: ref.close, closed: ref.closed } : h)))
            }}
          >
            Copiar segunda para os dias úteis
          </Button>
        </Panel>
      )}

      {tab === 'contact' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Contato">
            <div className="flex flex-col gap-4">
              <Field label="Telefone">
                <Input value={draft.phone} onChange={(e) => set('phone', e.target.value)} inputMode="tel" />
              </Field>
              <Field label="WhatsApp" hint="Botão “Fale conosco” na loja.">
                <Input value={draft.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} inputMode="tel" />
              </Field>
            </div>
          </Panel>
          <Panel
            title="Endereços"
            actions={
              <Button size="sm" variant="ghost" icon={<Plus aria-hidden="true" />} onClick={() => set('addresses', [...draft.addresses, { id: `addr-${Date.now()}`, label: 'Novo endereço', line: '', pickup: true, primary: draft.addresses.length === 0 }])}>
                Adicionar
              </Button>
            }
          >
            <ul className="flex flex-col gap-3">
              {draft.addresses.map((a) => (
                <li key={a.id} className="flex flex-col gap-3 rounded-xl border border-border p-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
                    <Input value={a.label} onChange={(e) => set('addresses', draft.addresses.map((x) => (x.id === a.id ? { ...x, label: e.target.value } : x)))} aria-label="Nome do endereço" className="flex-1" />
                    {a.primary ? (
                      <Badge tone="brand" icon={<Star aria-hidden="true" />}>
                        Principal
                      </Badge>
                    ) : (
                      <Button variant="ghost" size="xs" onClick={() => set('addresses', draft.addresses.map((x) => ({ ...x, primary: x.id === a.id })))}>
                        Tornar principal
                      </Button>
                    )}
                    <Button variant="ghost" size="icon-xs" disabled={a.primary} onClick={() => set('addresses', draft.addresses.filter((x) => x.id !== a.id))} aria-label={`Remover ${a.label}`}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                  <Input value={a.line} onChange={(e) => set('addresses', draft.addresses.map((x) => (x.id === a.id ? { ...x, line: e.target.value } : x)))} placeholder="Rua, número, bairro, cidade" aria-label="Endereço" />
                  <Switch size="sm" checked={a.pickup} onCheckedChange={(v) => set('addresses', draft.addresses.map((x) => (x.id === a.id ? { ...x, pickup: v } : x)))} label="Ponto de retirada" />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {tab === 'history' && (
        <Panel title="Alterações na loja">
          <Timeline items={state.store.history.map((h) => ({ id: h.id, title: h.text, time: fmtDateTime(h.at), actor: derive(state).memberName.get(h.actorId) }))} />
        </Panel>
      )}

      <SaveBar
        dirty={dirty}
        message={hoursError ? 'Corrija os horários para salvar' : 'Alterações na loja ainda não salvas'}
        onDiscard={() => setDraft(state.store)}
        onSave={() => {
          if (hoursError) {
            setTab('hours')
            return
          }
          actions.updateStore({ ...draft, history: state.store.history }, 'Atualizou operação da loja')
          undoToast('Loja atualizada')
        }}
      />

    </PageLayout>
  )
}
