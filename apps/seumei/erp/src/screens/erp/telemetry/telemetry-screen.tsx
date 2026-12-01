'use client'

import { Globe2, Link2, MessageCircle, Monitor, RefreshCw, Smartphone, Store, Tablet, Users } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useTransition } from 'react'
import type { TelemetryRange, TelemetryReport } from '@/domain/edge/aggregate'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge, Button, SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const nf = new Intl.NumberFormat('pt-BR')
const pf = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

const SOURCE_LABEL: Record<string, string> = { instagram: 'Instagram', google: 'Google', whatsapp: 'WhatsApp', direto: 'Direto', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', youtube: 'YouTube' }
const MEDIUM_LABEL: Record<string, string> = { social: 'Rede social', organic: 'Busca orgânica', cpc: 'Anúncio pago', none: 'Digitou o endereço', referral: 'Outro site', email: 'E-mail' }
const SURFACE: Record<string, { label: string; icon: typeof Store }> = {
  store: { label: 'Loja', icon: Store }, chat: { label: 'Chat', icon: MessageCircle }, link: { label: 'Link', icon: Link2 }, booking: { label: 'Agenda', icon: Store },
}
const KIND: Record<string, string> = { view: 'abriu', click: 'clicou', chat_open: 'abriu o chat', chat_message: 'mandou mensagem', checkout: 'comprou' }

export function TelemetryScreen({ report }: { report: TelemetryReport }) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, start] = useTransition()
  const refresh = () => start(() => router.refresh())

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') start(() => router.refresh())
    }, 15_000)
    return () => clearInterval(t)
  }, [router])

  const setRange = (r: TelemetryRange) => start(() => router.replace(`${pathname}?range=${r}`, { scroll: false }))
  const max = Math.max(1, ...report.series.map((s) => s.store + s.chat + s.link))
  const t = report.totals

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Telemetria"
        description="Quem chegou na sua loja, no chat e nos seus links: de onde veio, por qual caminho e em qual aparelho. Sem cookies, anônimo por padrão."
        meta={
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-success" /></span>
            {nf.format(report.lastHour)} eventos na última hora · atualiza sozinho
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <SegmentedControl
              label="Período"
              value={report.range}
              onValueChange={(v) => setRange(v as TelemetryRange)}
              options={[{ value: '24h', label: '24h' }, { value: '7d', label: '7 dias' }, { value: '30d', label: '30 dias' }]}
            />
            <Button variant="secondary" onClick={refresh} aria-label="Atualizar agora">
              <RefreshCw className={cn('size-4', pending && 'animate-spin')} aria-hidden="true" />
            </Button>
          </div>
        }
      />

      <div className={cn('flex flex-col gap-6 transition-opacity', pending && 'opacity-70')}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi icon={Users} label="Visitantes únicos" value={t.visitors} delta={report.deltas.visitors} />
          <Kpi icon={Store} label="Visitas na loja" value={t.storeViews} delta={report.deltas.storeViews} />
          <Kpi icon={MessageCircle} label="Conversas abertas" value={t.chats} delta={report.deltas.chats} />
          <Kpi icon={Link2} label="Cliques em links" value={t.linkClicks} delta={report.deltas.linkClicks} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
          <Panel title="Tráfego no período" description="Barras empilhadas por canal de entrada.">
            <div className="flex flex-col gap-4">
              <div className="flex h-56 items-end gap-1" role="img" aria-label={`Gráfico de tráfego: ${report.series.map((s) => `${s.label}: ${s.store + s.chat + s.link}`).join(', ')}`}>
                {report.series.map((s) => (
                  <div key={s.label} className="group relative flex h-full flex-1 flex-col justify-end">
                    <div className="flex flex-col overflow-hidden rounded-t-sm transition-all group-hover:opacity-80" style={{ height: `${((s.store + s.chat + s.link) / max) * 100}%` }}>
                      <span className="bg-chart-3" style={{ flex: s.link }} />
                      <span className="bg-chart-2" style={{ flex: s.chat }} />
                      <span className="bg-primary" style={{ flex: s.store }} />
                    </div>
                    <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-popover px-2 py-1 text-xs text-popover-foreground shadow group-hover:block">
                      {s.label} · {s.store + s.chat + s.link}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>{report.series[0]?.label}</span>
                <span>{report.series[Math.floor(report.series.length / 2)]?.label}</span>
                <span>{report.series.at(-1)?.label}</span>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <Legend className="bg-primary" label="Loja e agenda" />
                <Legend className="bg-chart-2" label="Chat" />
                <Legend className="bg-chart-3" label="Links da bio" />
              </div>
            </div>
          </Panel>

          <Panel title="Funil" description={`Conversão ${pf.format(t.conversion)}`}>
            <ol className="flex flex-col gap-3">
              {report.funnel.map((f, i) => {
                const base = report.funnel[0].value || 1
                return (
                  <li key={f.label} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-foreground">{f.label}</span>
                      <span className="tabular-nums text-muted-foreground">{nf.format(f.value)}{i > 0 ? ` · ${pf.format(f.value / base)}` : ''}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${(f.value / base) * 100}%`, opacity: 1 - i * 0.18 }} />
                    </div>
                  </li>
                )
              })}
            </ol>
          </Panel>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <Panel title="De onde vieram" description="UTM primeiro, depois o site de origem." flush>
            <ul className="divide-y divide-border">
              {report.sources.map((s) => (
                <li key={`${s.source}${s.medium}`} className="relative flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="absolute inset-y-0 left-0 bg-primary/8" style={{ width: `${s.share * 100}%` }} aria-hidden="true" />
                  <span className="relative flex flex-col">
                    <span className="font-medium text-foreground">{SOURCE_LABEL[s.source] ?? s.source}</span>
                    <span className="text-xs text-muted-foreground">{MEDIUM_LABEL[s.medium] ?? s.medium}</span>
                  </span>
                  <span className="relative tabular-nums text-muted-foreground">{nf.format(s.visits)} · {pf.format(s.share)}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Onde estão">
            <div className="flex flex-col gap-5">
              <ul className="flex flex-col gap-2.5">
                {report.places.map((p) => (
                  <li key={p.city} className="flex items-center gap-3 text-sm">
                    <Globe2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="flex-1 text-foreground">{p.city}<span className="text-muted-foreground"> · {p.country}</span></span>
                    <span className="tabular-nums text-muted-foreground">{nf.format(p.visits)}</span>
                  </li>
                ))}
                {report.places.length === 0 ? <li className="text-sm text-muted-foreground">Localização aparece quando o site está publicado na Vercel.</li> : null}
              </ul>
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Aparelho</p>
                <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                  {report.devices.map((d, i) => (
                    <span key={d.device} className={cn(i === 0 ? 'bg-primary' : i === 1 ? 'bg-chart-2' : 'bg-chart-3')} style={{ width: `${d.share * 100}%` }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  {report.devices.map((d) => {
                    const Icon = d.device === 'mobile' ? Smartphone : d.device === 'tablet' ? Tablet : Monitor
                    return <span key={d.device} className="inline-flex items-center gap-1.5"><Icon className="size-3.5" aria-hidden="true" />{d.device === 'mobile' ? 'Celular' : d.device === 'tablet' ? 'Tablet' : 'Computador'} {pf.format(d.share)}</span>
                  })}
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="Agora mesmo" description="Últimos eventos, anônimos." flush className="lg:col-span-2 xl:col-span-1">
            <ul className="divide-y divide-border">
              {report.live.map((e, i) => {
                const S = SURFACE[e.surface]
                return (
                  <li key={`${e.at}-${i}`} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground"><S.icon className="size-3.5" aria-hidden="true" /></span>
                    <span className="flex-1 truncate text-foreground">
                      Alguém {e.city ? `de ${e.city} ` : ''}{KIND[e.kind]} <span className="text-muted-foreground">via {SOURCE_LABEL[e.source] ?? e.source}</span>
                    </span>
                    <time className="shrink-0 text-xs tabular-nums text-muted-foreground" dateTime={new Date(e.at).toISOString()}>{ago(e.at, report.generatedAt)}</time>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </div>

        <Panel title="Links da bio" description="Cliques por link no período." actions={<Button variant="secondary" onClick={() => router.push('/erp/links')}>Gerenciar links</Button>}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {report.links.map((l) => (
              <div key={l.slug} className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">{l.title}</span>
                  <span className="font-mono text-xs text-muted-foreground">/l/{l.slug}</span>
                </span>
                <Badge tone="neutral">{nf.format(l.clicks)}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </PageLayout>
  )
}

function Kpi({ icon: Icon, label, value, delta }: { icon: typeof Users; label: string; value: number; delta: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {label}
        <Icon className="size-4" aria-hidden="true" />
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{nf.format(value)}</span>
        <span className={cn('text-xs font-medium tabular-nums', delta >= 0 ? 'text-success' : 'text-destructive')}>{delta >= 0 ? '+' : ''}{delta}%</span>
      </div>
    </div>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={cn('size-2.5 rounded-sm', className)} />{label}</span>
}

function ago(at: number, now: number) {
  const m = Math.max(0, Math.round((now - at) / 60_000))
  if (m < 1) return 'agora'
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} d`
}
