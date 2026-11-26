'use client'

import { ArrowDownToLine, ArrowUpFromLine, CircleCheck, Plug, RefreshCw, TriangleAlert, Unplug } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { appMetrics, SYNC_OPTIONS, sanitizeConnectedApps, syncOn } from '@/domain/apps/connected'
import { CONNECTOR_STATE_META, type ConnectorManifest, type EntityRef, manifestFor } from '@/domain/apps/connectors'
import { explainUnavailable } from '@/domain/modules/explain'
import { INTEGRATION_CATEGORIES, integrationById } from '@/domain/onboarding/integrations'
import { useErp, useErpActions } from '@/mocks/store'
import { DemoNotice } from '@/screens/erp/common/demo-notice'
import { IntegrationMark } from '@/screens/onboarding/scenes/integrations-scene'
import { useConnectors } from '@/screens/suite/use-connectors'
import { OutboxPanel } from '@/screens/suite/outbox-panel'
import { CrmConnectionScreen } from './crm-connection-screen'
import { Callout, ConfirmDialog, PageHeader, PageLayout, Panel, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, buttonVariants, Switch } from '@matriz/primitives'
import { MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

type Tab = 'overview' | 'sync' | 'activity' | 'events'

const rel = (iso: string, now: number) => {
  const min = Math.round((now - Date.parse(iso)) / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

/** Workspace of an activated integration: it behaves like an app of the company. */
export function IntegrationAppScreen({ id }: { id: string }) {
  if (id === 'crm') return <CrmConnectionScreen />
  return <ConnectorAppScreen id={id} />
}

function ConnectorAppScreen({ id }: { id: string }) {
  const state = useErp()
  const actions = useErpActions()
  const now = useNow()
  const { toast } = useToast()
  const [tab, setTab] = useState<Tab>('overview')
  const [confirmOff, setConfirmOff] = useState(false)
  const connectors = useConnectors()
  const item = integrationById(id)
  const app = sanitizeConnectedApps(state.connectedApps).find((a) => a.id === id)

  if (!item || !app) {
    return (
      <PageLayout>
        <EmptyState
          icon={<Plug aria-hidden="true" />}
          title={item ? `${item.name} não está conectado` : 'Integração não encontrada'}
          description={item ? 'Conecte em Integrações para ele virar um app da empresa.' : 'O endereço pode estar errado ou a integração foi removida.'}
          action={
            <MzLink href="/erp/integrations" className={buttonVariants({ variant: 'primary' })}>
              Ir para Integrações
            </MzLink>
          }
        />
      </PageLayout>
    )
  }

  const options = SYNC_OPTIONS[item.category]
  const active = options.filter((o) => syncOn(app, o.id)).length
  const metrics = appMetrics(id)
  const status = connectors.of(id)
  const meta = CONNECTOR_STATE_META[status.state]
  const manifest = manifestFor(id)
  const why = status.reason ? explainUnavailable(status.reason, item.name) : null

  return (
    <PageLayout width="wide">
      <PageHeader
        eyebrow={<IntegrationMark item={item} size="lg" />}
        title={item.name}
        description={`${item.description} · ${INTEGRATION_CATEGORIES[item.category]}`}
        meta={
          <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge tone={meta.tone} icon={status.state === 'operating' ? <CircleCheck aria-hidden="true" /> : undefined}>
              {meta.label}
            </Badge>
            {app.account} · desde {new Date(app.connectedAt).toLocaleDateString('pt-BR')}
          </span>
        }
        actions={
          <Button
            icon={<RefreshCw aria-hidden="true" />}
            disabled={status.state === 'paused'}
            onClick={() => {
              actions.simulateAppSync(id)
              toast({ title: status.state === 'error' ? 'Nova tentativa concluída' : 'Sincronização concluída', description: 'Demonstração: nenhum dado saiu do navegador.', tone: 'success' })
            }}
          >
            {status.state === 'error' ? 'Tentar de novo' : 'Sincronizar agora'}
          </Button>
        }
        tabs={
          <Tabs
            label={`Seções de ${item.name}`}
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'overview', label: 'Visão geral' },
              { value: 'sync', label: 'Sincronização', count: active },
              { value: 'activity', label: 'Atividade', count: app.logs.length },
              { value: 'events', label: 'Eventos' },
            ]}
          />
        }
      />
      <DemoNotice title="App demonstrativo">O fluxo e as telas são os mesmos da integração real, mas nenhuma conta do {item.name} é acessada e os números são de exemplo.</DemoNotice>

      {status.state === 'paused' && why && (
        <Callout tone="warning" title={`${item.name} está pausada`}>
          <span className="flex flex-col gap-2">
            <span>{`${why.short}. A sincronização parou e nada foi apagado: quando a área voltar, ela retoma de onde parou.`}</span>
            <MzLink href={why.href} className="self-start font-semibold underline underline-offset-4">
              {why.cta}
            </MzLink>
          </span>
        </Callout>
      )}
      {status.state === 'error' && app.lastError && (
        <Callout tone="danger" title="A última sincronização falhou">
          {app.lastError.message}
        </Callout>
      )}
      {status.state === 'needs-setup' && (
        <Callout tone="info" title="Falta escolher o que sincroniza">
          Todas as sincronizações estão pausadas. Ligue pelo menos uma na aba Sincronização.
        </Callout>
      )}

      {tab === 'overview' && (
        <>
          {manifest && <ConnectorContract manifest={manifest} />}
          {metrics.length > 0 && (
            <section aria-label="Indicadores" className={statGridClass()}>
              {metrics.map((m) => (
                <StatCard key={m.label} label={m.label} value={m.value} provenance="estimate" footer={<span>{m.hint}</span>} />
              ))}
            </section>
          )}
          <Panel title="O que está ligado" description={`${active} de ${options.length} sincronizações ativas.`} actions={<Button size="sm" variant="ghost" onClick={() => setTab('sync')}>Ajustar</Button>}>
            <ul className="flex flex-col divide-y divide-border">
              {options.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">{o.label}</span>
                    <span className="truncate text-xs text-muted-foreground">{o.hint}</span>
                  </span>
                  <Badge tone={syncOn(app, o.id) ? 'success' : 'neutral'}>{syncOn(app, o.id) ? 'Ligado' : 'Pausado'}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}

      {tab === 'sync' && (
        <Panel title="Sincronização" description="Pausar não apaga nada: o que já entrou no ERP continua lá.">
          <ul className="flex flex-col gap-4">
            {options.map((o) => (
              <li key={o.id}>
                <Switch checked={syncOn(app, o.id)} onCheckedChange={(on) => actions.setAppSync(id, o.id, on)} label={o.label} description={o.hint} />
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {tab === 'activity' && (
        <Panel title="Atividade" description="Últimos eventos desta conexão.">
          {app.logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum evento ainda.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {app.logs.map((l, i) => (
                <li key={`${l.at}-${i}`} className="flex items-start gap-3 text-sm">
                  <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${l.tone === 'success' ? 'bg-success' : l.tone === 'warning' ? 'bg-warning' : 'bg-muted-foreground/50'}`} />
                  <span className="flex-1">{l.text}</span>
                  <time dateTime={l.at} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {rel(l.at, now)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      )}

      {tab === 'events' && <OutboxPanel channel={id} emptyHint={`Nenhum evento passou pelo ${item.name} ainda. Quando um disparo, uma resposta ou um pedido trafegar por aqui, ele aparece com o status de entrega.`} />}

      <Panel title="Conexão" description="Desconectar tira o app do menu. Pedidos, clientes e lançamentos já criados ficam no ERP.">
        <div className="flex flex-wrap gap-2">
          <Button variant="danger-ghost" icon={<Unplug aria-hidden="true" />} onClick={() => setConfirmOff(true)}>
            Desconectar {item.name}
          </Button>
          {status.state === 'operating' && (
            <Button variant="ghost" icon={<TriangleAlert aria-hidden="true" />} onClick={() => actions.simulateAppSyncFailure(id)}>
              Simular falha (treinamento)
            </Button>
          )}
        </div>
      </Panel>

      <ConfirmDialog
        open={confirmOff}
        onOpenChange={setConfirmOff}
        title={`Desconectar ${item.name}?`}
        description="O app sai do menu e a sincronização para. Nada do que já está no ERP é apagado."
        confirmLabel="Desconectar"
        tone="danger"
        onConfirm={() => {
          actions.disconnectApp(id)
          toast({ title: `${item.name} desconectado.` })
        }}
      />
    </PageLayout>
  )
}

const ENTITY_LABEL: Record<EntityRef, string> = {
  company: 'Dados da empresa',
  catalog: 'Catálogo',
  stock: 'Estoque',
  orders: 'Pedidos',
  customers: 'Clientes',
  finance: 'Financeiro',
  appointments: 'Agenda',
  messages: 'Mensagens',
  campaigns: 'Campanhas',
}

/** "Qual sistema grava cada dado": what the connector reads from the ERP and what it delivers back. */
function ConnectorContract({ manifest }: { manifest: ConnectorManifest }) {
  const row = (icon: ReactNode, title: string, refs: EntityRef[]) =>
    refs.length > 0 && (
      <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl border border-border p-3">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-3.5">
          {icon}
          {title}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {refs.map((r) => (
            <li key={r}>
              <Badge tone="neutral">
                {ENTITY_LABEL[r]}
                {manifest.owner[r] === 'provider' ? ' · do parceiro' : manifest.owner[r] === 'erp' ? ' · do ERP' : ''}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <Panel title="Como os dados circulam" description={manifest.contract}>
      <div className="flex flex-col gap-3 sm:flex-row">
        {row(<ArrowUpFromLine aria-hidden="true" />, 'Lê do ERP', manifest.reads)}
        {row(<ArrowDownToLine aria-hidden="true" />, 'Entrega ao ERP', manifest.writes)}
      </div>
      {manifest.appearsIn.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          {'Aparece em: '}
          {manifest.appearsIn.map((a, i) => (
            <span key={a.href}>
              {i > 0 && ', '}
              <MzLink href={a.href} className="font-medium text-foreground underline-offset-4 hover:underline">
                {a.label}
              </MzLink>
            </span>
          ))}
        </p>
      )}
    </Panel>
  )
}
