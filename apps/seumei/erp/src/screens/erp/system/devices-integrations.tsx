'use client'

import { CircleCheck, CircleX, Plug, Wrench } from 'lucide-react'
import { useState } from 'react'
import { CONNECTOR_STATE_META } from '@/domain/apps/connectors'
import type { Capability } from '@/domain/experience/capabilities'
import { integrationById } from '@/domain/onboarding/integrations'
import { relative } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import type { DeviceKind } from '@/mocks/types'
import { useUndoToast } from '@/screens/erp/common/helpers'
import { IntegrationMark } from '@/screens/onboarding/scenes/integrations-scene'
import { useExperience } from '@/screens/suite/experience'
import { connectorHint, useConnectors } from '@/screens/suite/use-connectors'
import { Callout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, buttonVariants, Input } from '@matriz/primitives'
import { DEVICE_KIND, DEVICE_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { MzLink } from '@matriz/react-utils'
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

export function IntegrationsScreen() {
  return (
    <SettingsFrame active="integrations" title="Integrações" description="Saúde das conexões da empresa. Aqui tudo é demonstração: nenhuma credencial é pedida e nada sai do navegador.">
      <ConnectorHealthList />
      <MzLink href="/erp/integrations" className={buttonVariants({ variant: 'secondary', className: 'self-start' })}>
        <Plug className="size-4" aria-hidden="true" />
        Conectar outras integrações
      </MzLink>
    </SettingsFrame>
  )
}

/**
 * Every installed connector with ONE status, read from the single installation registry through
 * `connectorStatus`. Shared by Configurações → Integrações and the Integrations hub.
 */
export function ConnectorHealthList() {
  const connectors = useConnectors()
  const state = useErp()
  if (connectors.installed.length === 0)
    return (
      <Callout tone="info" title="Nenhuma integração conectada">
        Conecte iFood, WhatsApp, Pix ou outra plataforma e ela aparece aqui com o estado dela.
      </Callout>
    )
  const attention = connectors.installed.filter((c) => c.state !== 'operating')
  return (
    <Panel
      title="Saúde das conexões"
      description={attention.length ? `${attention.length} de ${connectors.installed.length} precisa${attention.length > 1 ? 'm' : ''} de atenção.` : `Todas as ${connectors.installed.length} conexões estão operando.`}
    >
      <ul className="flex flex-col divide-y divide-border">
        {connectors.installed.map((c) => {
          const item = integrationById(c.id)
          if (!item) return null
          const meta = CONNECTOR_STATE_META[c.state]
          const lastLog = state.connectedApps?.find((a) => a.id === c.id)?.logs[0]
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <IntegrationMark item={item} size="md" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">{item.name}</span>
                <span className="text-xs text-muted-foreground">{connectorHint(c) ?? (lastLog ? `${lastLog.text} · ${relative(lastLog.at)}` : item.description)}</span>
              </span>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <MzLink href={`/erp/apps/${c.id}`} className="text-sm font-semibold underline-offset-4 hover:underline">
                Abrir
              </MzLink>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
