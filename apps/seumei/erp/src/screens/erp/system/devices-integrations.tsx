'use client'

import { CircleCheck, CircleX, Plug, Unplug, Wrench } from 'lucide-react'
import { useState } from 'react'
import type { Capability } from '@/domain/experience/capabilities'
import { relative } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import type { DeviceKind, IntegrationId } from '@/mocks/types'
import { useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, ConfirmDialog, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Input } from '@matriz/primitives'
import { DEVICE_KIND, DEVICE_STATUS, INTEGRATION_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { SettingsFrame } from './settings-screen'

/** Which capability makes each device kind relevant. `null` = useful to everyone. */
const DEVICE_REQUIRES: Record<DeviceKind, Capability | null> = {
  printer: null,
  kitchen_display: 'food.kitchen',
  pickup_display: 'fulfillment.pickup',
  scanner: 'catalog.products',
  scale: 'stock.inventory',
  card_terminal: 'sales.pos',
}

export function DevicesScreen() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const { experience } = useExperience()
  const [configuring, setConfiguring] = useState<string | null>(null)
  const [station, setStation] = useState('')
  const relevant = state.devices.filter((d) => {
    const req = DEVICE_REQUIRES[d.kind]
    return req === null || experience.has(req)
  })
  const hidden = state.devices.length - relevant.length
  const loc = new Map(state.locations.map((l) => [l.id, l.name]))
  return (
    <SettingsFrame active="devices" title="Dispositivos" description="Equipamentos da operação. Testes e estados são simulados: nenhum hardware é acessado.">
      <Callout tone="simulation">Neste protótipo o “teste” só verifica o estado registrado. A conexão real com impressoras e leitores vem com o app de estação.</Callout>
      <Panel flush>
        <ul className="divide-y divide-border">
          {relevant.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{d.name}</p>
                <p className="text-sm text-muted-foreground">
                  {DEVICE_KIND[d.kind]} · {d.station}
                  {d.locationId && ` · ${loc.get(d.locationId)}`}
                  {d.lastSeenAt && ` · visto ${relative(d.lastSeenAt)}`}
                </p>
                {d.lastTest && (
                  <p className={d.lastTest.ok ? 'mt-1 flex items-center gap-1.5 text-xs text-success' : 'mt-1 flex items-center gap-1.5 text-xs text-destructive'}>
                    {d.lastTest.ok ? <CircleCheck className="size-3.5" aria-hidden="true" /> : <CircleX className="size-3.5" aria-hidden="true" />}
                    {d.lastTest.note} · {relative(d.lastTest.at)}
                  </p>
                )}
              </div>
              <VocabBadge meta={DEVICE_STATUS[d.status]} />
              {d.status === 'not_configured' ? (
                configuring === d.id ? (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      actions.setDeviceStatus(d.id, 'online', station.trim() || d.station)
                      setConfiguring(null)
                      undoToast('Dispositivo configurado (simulado)', d.name)
                    }}
                  >
                    <Input aria-label="Estação" placeholder="Estação" value={station} onChange={(e) => setStation(e.target.value)} className="w-36" />
                    <Button size="sm" type="submit" variant="primary">
                      Salvar
                    </Button>
                  </form>
                ) : (
                  <Button size="sm" variant="secondary" icon={<Wrench aria-hidden="true" />} onClick={() => { setStation(d.station); setConfiguring(d.id) }}>
                    Configurar
                  </Button>
                )
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const ok = actions.testDevice(d.id)
                      toast(ok ? { title: 'Teste concluído', description: d.name, tone: 'success' } : { title: 'Teste falhou', description: 'Verifique cabo, energia e rede. Uma notificação foi criada.', tone: 'error' })
                    }}
                  >
                    Testar
                  </Button>
                  {d.status === 'offline' && (
                    <Button size="sm" variant="ghost" onClick={() => { actions.setDeviceStatus(d.id, 'online'); undoToast('Marcado como reconectado', d.name) }}>
                      Reconectei
                    </Button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      {hidden > 0 && <p className="text-sm text-muted-foreground">{hidden} dispositivo(s) de áreas fora da sua configuração estão ocultos. Eles voltam se o módulo for ligado.</p>}
    </SettingsFrame>
  )
}

const INTEGRATIONS: Record<IntegrationId, { label: string; description: string; requires: Capability | null }> = {
  whatsapp: { label: 'WhatsApp', description: 'Avisos de pedido pronto e confirmação de agenda. Só para clientes com consentimento.', requires: null },
  payments: { label: 'Gateway de pagamento', description: 'Pix e cartão com captura automática no balcão e na loja.', requires: 'sales.orders' },
  fiscal: { label: 'Emissão fiscal (NFC-e / NF-e)', description: 'Notas emitidas a partir das vendas.', requires: 'sales.orders' },
  marketplace: { label: 'Marketplace de delivery', description: 'Receber pedidos de apps de entrega no mesmo painel.', requires: 'sales.orders' },
  accounting: { label: 'Contabilidade', description: 'Exportação diária de lançamentos para o escritório contábil.', requires: 'finance.entries' },
  /** Legacy record (pre-apps). Never listed; kept so persisted states still type-check. */
  crm_app: { label: 'SeuMei CRM (aplicação)', description: 'Gerenciado em Configurações → Aplicativos.', requires: null },
}

export function IntegrationsScreen() {
  return (
    <SettingsFrame active="integrations" title="Integrações" description="Conexões com serviços externos. Aqui tudo é demonstração: nenhuma credencial é pedida e nada sai do navegador.">
      <SystemIntegrationsList />
    </SettingsFrame>
  )
}

/** System connections (printer bridge, fiscal, marketplace...): demo-only, shared by Settings and the Integrations hub. */
export function SystemIntegrationsList() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { toast } = useToast()
  const { experience } = useExperience()
  const [disconnecting, setDisconnecting] = useState<IntegrationId | null>(null)
  const list = state.integrations.filter((i) => {
    // The CRM is an installed app now (Configurações → Aplicativos), not a system connection.
    if (i.id === 'crm_app') return false
    const req = INTEGRATIONS[i.id].requires
    return req === null || experience.has(req)
  })
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2">
        {list.map((i) => {
          const meta = INTEGRATIONS[i.id]
          return (
            <li key={i.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{meta.label}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{meta.description}</p>
                </div>
                <VocabBadge meta={INTEGRATION_STATUS[i.status]} />
              </div>
              {i.logs.length > 0 && (
                <ul className="flex flex-col gap-1 rounded-xl bg-sunken/70 px-3 py-2 text-xs">
                  {i.logs.slice(0, 3).map((l, n) => (
                    <li key={n} className="flex justify-between gap-3">
                      <span>{l.text}</span>
                      <span className="shrink-0 text-muted-foreground">{relative(l.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto flex items-center justify-between gap-2">
                {i.status === 'coming_soon' ? (
                  <Badge tone="info">Depende de contrato com parceiro</Badge>
                ) : i.status === 'demo' ? (
                  <Button size="sm" variant="ghost" icon={<Unplug aria-hidden="true" />} onClick={() => setDisconnecting(i.id)}>
                    Desconectar
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plug aria-hidden="true" />}
                    onClick={() => {
                      const r = actions.connectIntegration(i.id)
                      if (!r.ok) return toast({ title: 'Não disponível', description: r.error, tone: 'warning' })
                      undoToast('Conexão demonstrativa ativada', meta.label)
                    }}
                  >
                    Ativar demonstração
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog
        open={disconnecting !== null}
        onOpenChange={(o) => !o && setDisconnecting(null)}
        title={disconnecting ? `Desconectar ${INTEGRATIONS[disconnecting].label}?` : ''}
        consequences={['A demonstração para de gerar registros.', 'O histórico de eventos continua visível.']}
        confirmLabel="Desconectar"
        onConfirm={() => {
          if (disconnecting) actions.disconnectIntegration(disconnecting)
          undoToast('Integração desconectada')
          setDisconnecting(null)
        }}
      />
    </>
  )
}
