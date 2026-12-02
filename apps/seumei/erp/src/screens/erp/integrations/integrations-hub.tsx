'use client'

import { ArrowRight, Check, CircleCheck, Code2, ExternalLink, Info, Plug, Search, ShieldCheck, Unplug } from 'lucide-react'
import { useState, useTransition } from 'react'
import { saveTrackingAction } from '@/actions/onboarding'
import { type ConnectedApp, demoAccounts, sanitizeConnectedApps } from '@/domain/apps/connected'
import { CONNECTOR_STATE_META, type ConnectorStatus } from '@/domain/apps/connectors'
import { connectorHint, useConnectors } from '@/screens/suite/use-connectors'
import { GTAG_ID_PATTERN } from '@/domain/onboarding/contracts'
import { INTEGRATION_CATEGORIES, INTEGRATIONS, type Integration, type IntegrationCategory, integrationById } from '@/domain/onboarding/integrations'
import { useExperience } from '@/screens/suite/experience'
import { IntegrationMark } from '@/screens/onboarding/scenes/integrations-scene'
import { ConnectorHealthList } from '@/screens/erp/system/devices-integrations'
import { Drawer, PageHeader, PageLayout, useToast } from '@matriz/blocks'
import { Badge, Button, buttonVariants, Field, Input } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { useErp, useErpActions } from '@/mocks/store'

type FeaturedId = 'gtag' | 'google-business' | 'meta-ads' | 'google-ads' | 'ifood'
const FEATURED: FeaturedId[] = ['gtag', 'google-business', 'meta-ads', 'google-ads', 'ifood']

/** Simulated providers: realistic flow, no real account is touched. */
type DemoFlow = { signIn: string; pick: string; options: (company: string) => string[]; connected: string }
const DEMO_FLOW: Partial<Record<string, DemoFlow>> = {
  'google-business': {
    signIn: 'Entrar com Google',
    pick: 'Perfil da empresa',
    options: (c) => [`${c} · Perfil principal`, `${c} · Filial centro`],
    connected: 'Horários, endereço e avaliações sincronizados com o Google e o Maps.',
  },
  'meta-ads': {
    signIn: 'Continuar com Facebook',
    pick: 'Conta de anúncios',
    options: (c) => [`${c} Ads (act_2048…913)`, `${c} Instagram (act_7712…204)`],
    connected: 'Pixel e catálogo prontos para anúncios no Instagram e Facebook.',
  },
  'google-ads': {
    signIn: 'Entrar com Google',
    pick: 'Conta do Google Ads',
    options: (c) => [`${c} (482-119-7730)`, 'Nova conta de anúncios'],
    connected: 'Conversões da loja enviadas para suas campanhas.',
  },
  ifood: {
    signIn: 'Entrar no Portal do Parceiro',
    pick: 'Loja no iFood',
    options: (c) => [`${c} · Delivery`, `${c} · Retirada`],
    connected: 'Pedidos do iFood entram direto em Pedidos e na Cozinha.',
  },
}

function flowFor(item: Integration): DemoFlow {
  return (
    DEMO_FLOW[item.id] ?? {
      signIn: `Entrar com ${item.name}`,
      pick: 'Conta para conectar',
      options: (c) => demoAccounts(item.id, c),
      connected: `${item.description}. Abra o app para ajustar o que sincroniza.`,
    }
  )
}

/** One status per connector, from the installation registry (gtag is real and has no lifecycle). */
function StatusPill({ status, realOn }: { status?: ConnectorStatus; realOn?: boolean }) {
  if (!status) return realOn ? <Badge tone="success" icon={<CircleCheck aria-hidden="true" />}>Ativo</Badge> : <Badge tone="neutral">Não conectado</Badge>
  const meta = CONNECTOR_STATE_META[status.state]
  return (
    <Badge tone={meta.tone} icon={status.state === 'operating' ? <CircleCheck aria-hidden="true" /> : undefined}>
      {meta.label}
    </Badge>
  )
}

function FeaturedCard({ item, on, status, detail, onOpen }: { item: Integration; on: boolean; status?: ConnectorStatus; detail?: string; onOpen: () => void }) {
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <IntegrationMark item={item} size="lg" />
        <StatusPill status={status} realOn={on} />
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-display text-base font-semibold leading-tight">{item.name}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{detail ?? item.description}</p>
      </div>
      <Button className="mt-auto self-start" size="sm" variant={on ? 'secondary' : 'outline'} icon={on ? undefined : <Plug aria-hidden="true" />} onClick={onOpen}>
        {on ? 'Gerenciar' : 'Conectar'}
      </Button>
    </li>
  )
}

/** Real integration: the Google tag ID is stored on the company and gtag.js is injected on the public pages. */
function GtagPanel({ initial, onSaved }: { initial: string | null; onSaved: (id: string | null) => void }) {
  const [value, setValue] = useState(initial ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const { toast } = useToast()
  const normalized = value.trim().toUpperCase()
  const valid = GTAG_ID_PATTERN.test(normalized)

  const save = (id: string | null) => {
    if (id !== null && !GTAG_ID_PATTERN.test(id)) {
      setError('Use um ID como G-XXXXXXX (Analytics) ou AW-XXXXXXX (Ads).')
      return
    }
    setError(null)
    startTransition(async () => {
      const res = await saveTrackingAction({ gtagId: id })
      if (!res.ok) {
        setError(res.code === 'VALIDATION' ? (res.fieldErrors.gtagId ?? res.message) : res.message)
        return
      }
      onSaved(id)
      if (id === null) setValue('')
      toast({ title: id ? 'Tag do Google ativa.' : 'Tag removida.', description: id ? 'Já carrega nas páginas públicas.' : undefined, tone: 'success' })
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          save(normalized)
        }}
        className="flex flex-col gap-3"
      >
        <Field label="ID da tag" hint="Fica em Google Analytics › Administrador › Fluxos de dados, ou no Google Ads › Ferramentas › Tag do Google." error={error}>
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            placeholder="G-XXXXXXXXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase"
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" loading={pending} disabled={!valid || normalized === initial} icon={<Check aria-hidden="true" />}>
            {initial ? 'Atualizar tag' : 'Ativar tag'}
          </Button>
          {initial && (
            <Button variant="danger-ghost" disabled={pending} icon={<Unplug aria-hidden="true" />} onClick={() => save(null)}>
              Remover
            </Button>
          )}
        </div>
      </form>

      <section aria-label="Código instalado" className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Code2 className="size-4 text-muted-foreground" aria-hidden="true" />
          O que instalamos para você
        </p>
        <pre className="overflow-x-auto rounded-xl border border-border bg-muted/50 p-3 font-mono text-xs leading-relaxed text-foreground">
          {`<script async src="https://www.googletagmanager.com/gtag/js?id=${valid ? normalized : 'G-XXXX'}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${valid ? normalized : 'G-XXXX'}');
</script>`}
        </pre>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Carrega só nas páginas públicas (loja e agendamento), nunca dentro do sistema.
        </p>
      </section>
    </div>
  )
}

function DemoPanel({ item, company, app, onConnect, onDisconnect }: { item: Integration; company: string; app: ConnectedApp | undefined; onConnect: (account: string) => void; onDisconnect: () => void }) {
  const flow = flowFor(item)
  const [step, setStep] = useState<'start' | 'signing' | 'pick'>('start')
  const [choice, setChoice] = useState(flow.options(company)[0])

  if (app) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4">
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">{app.account}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{flow.connected}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Agora o {item.name} é um app da empresa: aparece no menu de apps, dentro de Integrações.</p>
        <div className="flex flex-wrap gap-2">
          <MzLink href={`/erp/apps/${item.id}`} className={buttonVariants({ variant: 'primary' })}>
            Abrir app
            <ArrowRight className="size-4" aria-hidden="true" />
          </MzLink>
          <Button variant="danger-ghost" icon={<Unplug aria-hidden="true" />} onClick={onDisconnect}>
            Desconectar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {step !== 'pick' ? (
        <Button
          variant="primary"
          size="lg"
          loading={step === 'signing'}
          onClick={() => {
            setStep('signing')
            window.setTimeout(() => setStep('pick'), 900)
          }}
        >
          {flow.signIn}
        </Button>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{flow.pick}</legend>
          {flow.options(company).map((o) => (
            <label
              key={o}
              className={cn(
                'relative flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                choice === o ? 'mz-glow border-transparent bg-primary/[0.06]' : 'border-border hover:border-primary/40',
              )}
              data-glow={choice === o ? 'line' : undefined}
            >
              <input type="radio" name={`acc-${item.id}`} className="accent-[var(--primary)]" checked={choice === o} onChange={() => setChoice(o)} />
              {o}
            </label>
          ))}
          <Button variant="primary" className="mt-2 self-start" icon={<Check aria-hidden="true" />} onClick={() => onConnect(choice)}>
            Concluir conexão
          </Button>
        </fieldset>
      )}
    </div>
  )
}

/**
 * Integrations hub inside the ERP: featured connections (Google tag is real, the rest are
 * simulated), the full catalog with what was chosen in the onboarding, and system connections.
 */
export function IntegrationsHub() {
  const { snapshot } = useExperience()
  const company = snapshot.company.name || 'Sua empresa'
  const chosen = new Set(snapshot.setup.integrations ?? [])
  const [gtagId, setGtagId] = useState<string | null>(snapshot.setup.tracking?.gtagId ?? null)
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const connected = sanitizeConnectedApps(state.connectedApps)
  const connectors = useConnectors()
  const appOf = (id: string) => connected.find((a) => a.id === id)
  const [open, setOpen] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const catalog = INTEGRATIONS.filter((i) => !FEATURED.includes(i.id as FeaturedId)).filter(
    (i) => !q || `${i.name} ${i.description} ${INTEGRATION_CATEGORIES[i.category]}`.toLowerCase().includes(q),
  )
  const groups = (Object.keys(INTEGRATION_CATEGORIES) as IntegrationCategory[]).map((c) => ({ c, items: catalog.filter((i) => i.category === c) })).filter((g) => g.items.length)
  const openItem = open ? integrationById(open) : undefined
  const connectedCount = (gtagId ? 1 : 0) + connected.length

  return (
    <PageLayout>
      <PageHeader
        title="Integrações"
        description="Conecte seu negócio às plataformas que trazem cliente e pedido."
        meta={<span className="text-sm text-muted-foreground">{connectedCount ? `${connectedCount} conectada${connectedCount > 1 ? 's' : ''}` : 'Nenhuma conectada ainda'}</span>}
      />

      <section aria-labelledby="featured-title" className="flex flex-col gap-3">
        <h2 id="featured-title" className="font-display text-lg font-semibold">
          Principais
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {FEATURED.map((id) => {
            const item = integrationById(id)
            if (!item) return null
            const isDemo = id !== 'gtag'
            const on = isDemo ? Boolean(appOf(id)) : Boolean(gtagId)
            const status = isDemo ? connectors.of(id) : undefined
            const detail = id === 'gtag' && gtagId ? `Ativa: ${gtagId}` : status ? (connectorHint(status) ?? appOf(id)?.account) : undefined
            return <FeaturedCard key={id} item={item} on={on} status={status} detail={detail} onOpen={() => setOpen(id)} />
          })}
        </ul>
      </section>

      <section aria-labelledby="catalog-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="catalog-title" className="font-display text-lg font-semibold">
            Todas as integrações
          </h2>
          <label className="flex w-full items-center gap-2 rounded-xl border border-input bg-card px-3 sm:w-72">
            <Search className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Buscar integração</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" className="h-10 w-full bg-transparent text-sm outline-none" />
          </label>
        </div>
        {groups.map((g) => (
          <div key={g.c} className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{INTEGRATION_CATEGORIES[g.c]}</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <IntegrationMark item={item} size="md" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{item.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{item.description}</span>
                  </span>
                  {appOf(item.id) ? (
                    <span className="flex shrink-0 items-center gap-1.5">
                      {connectors.of(item.id).state !== 'operating' && <StatusPill status={connectors.of(item.id)} />}
                      <MzLink href={`/erp/apps/${item.id}`} className="rounded-lg px-2 py-1 text-xs font-semibold text-success underline-offset-4 hover:underline">
                        Abrir
                      </MzLink>
                    </span>
                  ) : (
                    <Button size="sm" variant={chosen.has(item.id) ? 'outline' : 'ghost'} onClick={() => setOpen(item.id)} aria-label={`Conectar ${item.name}`}>
                      {chosen.has(item.id) ? 'Conectar · escolhida' : 'Conectar'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {groups.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma integração encontrada.</p>}
      </section>

      <section aria-labelledby="system-title" className="flex flex-col gap-3">
        <h2 id="system-title" className="font-display text-lg font-semibold">
          Suas conexões
        </h2>
        <ConnectorHealthList />
      </section>

      <Drawer
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
        title={openItem?.name ?? ''}
        description={openItem?.description}
        eyebrow={openItem ? <IntegrationMark item={openItem} size="md" /> : undefined}
      >
        <div className="flex flex-col gap-5 p-5">
          {open && open !== 'gtag' && (
            <p className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Demonstração: o fluxo é igual ao real, mas nenhuma conta é acessada.
            </p>
          )}
          {open === 'gtag' && <GtagPanel initial={gtagId} onSaved={setGtagId} />}
          {open && open !== 'gtag' && openItem && (
            <DemoPanel
              key={open}
              item={openItem}
              company={company}
              app={appOf(open)}
              onConnect={(account) => {
                actions.connectApp(open, account)
                toast({ title: `${openItem.name} conectado.`, description: 'Já aparece no menu de apps, em Integrações.', tone: 'success' })
              }}
              onDisconnect={() => {
                actions.disconnectApp(open)
                toast({ title: `${openItem.name} desconectado.`, description: 'Os dados do ERP continuam intactos.' })
              }}
            />
          )}
          {open === 'gtag' && snapshot.company.slug && (
            <a href={`/agendar/${snapshot.company.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline">
              <ExternalLink className="size-4" aria-hidden="true" />
              Abrir página pública para testar
            </a>
          )}
        </div>
      </Drawer>
    </PageLayout>
  )
}
