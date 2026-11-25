'use client'

import { ArrowLeft, Check, Play, ShoppingBag, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Input, Progress, SegmentedControl, Switch } from '@matriz/primitives'
import { Sparkline } from '@matriz/blocks/charts'
import { cn } from '@matriz/react-utils'
import { THEME_COLLECTIONS, ThemeScope, findTheme, themesByCollection, visibleThemes, type ColorMode, type ThemeCollectionId, type ThemeDefinition } from '@matriz/themes'
import { SectionIntro, Tag } from '../lab/kit'
import type { LabSection } from '../lab/state'
import { brl, REVENUE } from '../lab/fixtures'

const TRAIT_LABEL = {
  type: { grotesca: 'Grotesca', sans: 'Sans', serifa: 'Serifa', mono: 'Mono' },
  shape: { reto: 'Reto', equilibrado: 'Equilibrado', macio: 'Macio' },
  depth: { carimbo: 'Carimbo', suave: 'Suave', contorno: 'Contorno' },
  motion: { ágil: 'Ágil', equilibrado: 'Equilibrado', calmo: 'Calmo' },
} as const

export function DesignSystemsSection({ selected, onNavigate }: { selected: string | null; onNavigate: (s: LabSection, sub?: string) => void }) {
  const theme = selected ? findTheme('seumei', selected) : undefined
  if (theme) return <SystemDetail theme={theme} onBack={() => onNavigate('design-systems')} onOpen={(id) => onNavigate('design-systems', id)} />
  return <SystemGallery onOpen={(id) => onNavigate('design-systems', id)} />
}

/* ---------- Gallery ---------- */

function SystemGallery({ onOpen }: { onOpen: (id: string) => void }) {
  const [collection, setCollection] = useState<ThemeCollectionId | 'todos'>('todos')
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const groups = themesByCollection().filter((g) => collection === 'todos' || g.collection.id === collection)
  const total = visibleThemes().length

  return (
    <div className="flex flex-col">
      <SectionIntro
        eyebrow="Design Systems"
        title="Identidades com personalidade própria"
        description={`${total} sistemas que variam tipografia, forma, profundidade e movimento, não só a cor. Cada um tem paleta clara e escura com contraste verificado.`}
        aside={
          <SegmentedControl
            label="Modo das prévias"
            size="sm"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Escuro' },
            ]}
          />
        }
      />
      <div className="sticky top-(--lab-top) z-20 flex gap-1.5 overflow-x-auto border-y border-border bg-background/80 px-4 py-2 backdrop-blur-lg no-scrollbar md:px-10" role="toolbar" aria-label="Filtrar por coleção">
        {[{ id: 'todos' as const, label: 'Todos' }, ...THEME_COLLECTIONS].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={collection === c.id}
            onClick={() => setCollection(c.id)}
            className={cn(
              'h-8 shrink-0 rounded-md border px-3 text-sm font-medium transition-colors',
              collection === c.id ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-12 px-4 py-10 md:px-10">
        {groups.map(({ collection: c, themes }) => (
          <section key={c.id} aria-labelledby={`ml-col-${c.id}`} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id={`ml-col-${c.id}`} className="font-display text-xl">{c.label}</h2>
              <p className="text-sm text-muted-foreground">{c.description}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {themes.map((t) => (
                <li key={t.id}>
                  <SystemCard theme={t} mode={mode} onOpen={() => onOpen(t.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

function SystemCard({ theme, mode, onOpen }: { theme: ThemeDefinition; mode: ColorMode; onOpen: () => void }) {
  return (
    <ThemeScope theme={theme.id} mode={mode} className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border font-sans transition-shadow hover:shadow-elev-3">
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="font-display text-2xl leading-tight">
              <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:rounded-2xl after:focus-visible:outline-2 after:focus-visible:-outline-offset-2">
                {theme.label}
              </button>
            </h3>
            <p className="truncate text-xs text-muted-foreground">{theme.personality}</p>
          </div>
          {theme.accessibility && <Badge tone="info">Acessível</Badge>}
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {['bg-background', 'bg-card', 'bg-primary', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-foreground'].map((c) => (
            <span key={c} className={cn('h-8 flex-1 rounded-md ring-1 ring-border', c)} />
          ))}
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-elev-1" aria-hidden="true">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <TrendingUp className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[11px] text-muted-foreground">Receita do mês</span>
            <span className="tabular font-display text-lg leading-tight">{brl(16900)}</span>
          </span>
          <span className="pointer-events-none">
            <Button variant="primary" size="sm" tabIndex={-1}>Ver</Button>
          </span>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap gap-1.5 border-t border-border px-5 py-3">
        {theme.traits &&
          (['type', 'shape', 'depth', 'motion'] as const).map((k) => (
            <span key={k} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              {TRAIT_LABEL[k][theme.traits![k] as keyof (typeof TRAIT_LABEL)[typeof k]]}
            </span>
          ))}
      </div>
    </ThemeScope>
  )
}

/* ---------- Detail ---------- */

const PALETTE: { label: string; cls: string; token: string }[] = [
  { label: 'Fundo', cls: 'bg-background', token: '--background' },
  { label: 'Cartão', cls: 'bg-card', token: '--card' },
  { label: 'Afundado', cls: 'bg-sunken', token: '--sunken' },
  { label: 'Mudo', cls: 'bg-muted', token: '--muted' },
  { label: 'Borda', cls: 'bg-border', token: '--border' },
  { label: 'Texto', cls: 'bg-foreground', token: '--foreground' },
  { label: 'Primária', cls: 'bg-primary', token: '--primary' },
  { label: 'Primária forte', cls: 'bg-primary-strong', token: '--primary-strong' },
]
const STATUS = [
  { label: 'Sucesso', cls: 'bg-success', token: '--success' },
  { label: 'Atenção', cls: 'bg-warning', token: '--warning' },
  { label: 'Erro', cls: 'bg-destructive', token: '--destructive' },
  { label: 'Info', cls: 'bg-info', token: '--info' },
  { label: 'Simulação', cls: 'bg-simulation', token: '--simulation' },
]
const CHARTS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6']

function SystemDetail({ theme, onBack, onOpen }: { theme: ThemeDefinition; onBack: () => void; onOpen: (id: string) => void }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const all = visibleThemes()
  const idx = all.findIndex((t) => t.id === theme.id)
  const next = all[(idx + 1) % all.length]

  return (
    <div className="flex flex-col">
      <div className="sticky top-(--lab-top) z-20 flex flex-wrap items-center gap-3 border-b border-border bg-background/80 px-4 py-2 backdrop-blur-lg md:px-10">
        <Button variant="ghost" size="sm" icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          Todos os sistemas
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <SegmentedControl
            label="Modo de cor"
            size="sm"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Escuro' },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={() => onOpen(next.id)}>
            Próximo: {next.label}
          </Button>
        </div>
      </div>

      <ThemeScope theme={theme.id} mode={mode} className="flex flex-col font-sans">
        <header className="flex flex-col gap-6 px-4 pb-10 pt-12 md:px-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {THEME_COLLECTIONS.find((c) => c.id === theme.collection)?.label ?? 'Design System'}
            </span>
            <h1 className="font-display text-5xl md:text-7xl">{theme.label}</h1>
            <p className="text-pretty text-lg leading-relaxed text-muted-foreground">{theme.description}</p>
            {theme.usage && <p className="text-sm text-muted-foreground">Quando usar: {theme.usage}</p>}
          </div>
          {theme.traits && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(['type', 'shape', 'depth', 'motion'] as const).map((k) => (
                <div key={k} className="flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3">
                  <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{{ type: 'Tipografia', shape: 'Forma', depth: 'Profundidade', motion: 'Movimento' }[k]}</dt>
                  <dd className="font-display text-base">{TRAIT_LABEL[k][theme.traits![k] as keyof (typeof TRAIT_LABEL)[typeof k]]}</dd>
                </div>
              ))}
            </dl>
          )}
        </header>

        <div className="flex flex-col gap-14 border-t border-border px-4 py-12 md:px-10">
          <DetailBlock title="Paleta" note="Tokens semânticos. Os componentes nunca usam cor fixa.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {PALETTE.map((p) => (
                <Swatch key={p.token} {...p} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {STATUS.map((p) => (
                <Swatch key={p.token} {...p} />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">Visualização de dados</span>
              <div className="flex h-10 overflow-hidden rounded-xl ring-1 ring-border" aria-hidden="true">
                {CHARTS.map((c) => (
                  <span key={c} className={cn('flex-1', c)} />
                ))}
              </div>
            </div>
          </DetailBlock>

          <DetailBlock title="Tipografia" note="Títulos em display, corpo em sans. Pesos e espaçamento vêm do sistema.">
            <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
              <div className="flex flex-col gap-4">
                <p className="font-display text-6xl leading-none md:text-7xl">Aa Bb Cc</p>
                <p className="font-display text-3xl">Venda mais, controle melhor.</p>
                <p className="font-display text-xl">Pedidos, estoque e financeiro num só lugar</p>
                <p className="max-w-xl leading-relaxed text-muted-foreground">
                  O texto de leitura usa a família sans com entrelinha confortável, pensada para longas jornadas de trabalho em telas de balcão e escritório.
                </p>
              </div>
              <ol className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
                {[
                  ['Display XL', 'font-display text-4xl'],
                  ['Display', 'font-display text-2xl'],
                  ['Título', 'font-display text-lg'],
                  ['Corpo', 'text-base'],
                  ['Apoio', 'text-sm text-muted-foreground'],
                  ['Rótulo', 'text-xs uppercase tracking-wider text-muted-foreground'],
                  ['Números', 'tabular font-display text-xl'],
                ].map(([label, cls]) => (
                  <li key={label} className="flex items-baseline justify-between gap-4 px-4 py-3">
                    <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
                    <span className={cn('truncate', cls)}>{label === 'Números' ? '1.234.567,89' : 'Matriz'}</span>
                  </li>
                ))}
              </ol>
            </div>
          </DetailBlock>

          <div className="grid gap-14 lg:grid-cols-2">
            <DetailBlock title="Forma" note="Raios derivados de um único token --radius.">
              <div className="flex flex-wrap items-end gap-4">
                {['rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-2xl', 'rounded-3xl'].map((r) => (
                  <div key={r} className="flex flex-col items-center gap-2">
                    <span className={cn('size-16 border-2 border-border-strong bg-primary/30', r)} />
                    <span className="font-mono text-[10px] text-muted-foreground">{r.replace('rounded-', '')}</span>
                  </div>
                ))}
              </div>
            </DetailBlock>
            <DetailBlock title="Profundidade" note="Elevações suaves e a sombra-assinatura do sistema.">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['elev-1', 'shadow-elev-1'],
                  ['elev-2', 'shadow-elev-2'],
                  ['elev-3', 'shadow-elev-3'],
                  ['assinatura', 'shadow-hard border-2 border-border-strong'],
                ].map(([l, cls]) => (
                  <div key={l} className="flex flex-col items-center gap-2">
                    <span className={cn('h-16 w-full rounded-xl bg-card', cls)} />
                    <span className="font-mono text-[10px] text-muted-foreground">{l}</span>
                  </div>
                ))}
              </div>
            </DetailBlock>
          </div>

          <div className="grid gap-14 lg:grid-cols-2">
            <MotionDemo />
            <DetailBlock title="Densidade" note="O mesmo bloco em densidade padrão e compacta.">
              <div className="grid gap-4 sm:grid-cols-2">
                {(['standard', 'compact'] as const).map((d) => (
                  <ThemeScope key={d} theme={theme.id} mode={mode} density={d} className="flex flex-col gap-3 rounded-2xl border border-border p-4">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{d === 'standard' ? 'Padrão' : 'Compacto'}</span>
                    <Input placeholder="Buscar cliente" aria-label={`Buscar cliente (${d})`} />
                    <div className="flex gap-2">
                      <Button variant="primary" size="sm">Salvar</Button>
                      <Button variant="secondary" size="sm">Cancelar</Button>
                    </div>
                  </ThemeScope>
                ))}
              </div>
            </DetailBlock>
          </div>

          <DetailBlock title="Em aplicação" note="Uma composição real, lado a lado nos dois modos.">
            <div className="grid gap-4 lg:grid-cols-2">
              {(['light', 'dark'] as const).map((m) => (
                <ThemeScope key={m} theme={theme.id} mode={m} className="rounded-2xl border border-border p-4">
                  <ApplicationSample label={m === 'light' ? 'Claro' : 'Escuro'} />
                </ThemeScope>
              ))}
            </div>
          </DetailBlock>
        </div>
      </ThemeScope>
    </div>
  )
}

function DetailBlock({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  )
}

function Swatch({ label, cls, token }: { label: string; cls: string; token: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={cn('h-16 rounded-xl ring-1 ring-border', cls)} aria-hidden="true" />
      <span className="flex flex-col">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono text-[10px] text-muted-foreground">{token}</span>
      </span>
    </div>
  )
}

function MotionDemo() {
  const [on, setOn] = useState(false)
  return (
    <DetailBlock title="Movimento" note="Duração e curva do sistema. Respeita a preferência de movimento reduzido.">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
        <div className="relative h-12 rounded-xl bg-muted">
          <span
            className="absolute top-1.5 size-9 rounded-lg border-2 border-border-strong bg-primary shadow-hard"
            style={{ left: on ? 'calc(100% - 2.75rem)' : '0.375rem', transition: 'left calc(var(--dur-base) * 2) var(--ease-out)' }}
            aria-hidden="true"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] text-muted-foreground">--dur-base · --ease-out</span>
          <Button size="sm" variant="secondary" icon={<Play aria-hidden="true" />} onClick={() => setOn((v) => !v)}>
            Animar
          </Button>
        </div>
      </div>
    </DetailBlock>
  )
}

function ApplicationSample({ label }: { label: string }) {
  const [notify, setNotify] = useState(true)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="font-display text-lg">Resumo da loja</span>
        <Tag>{label}</Tag>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-elev-1">
          <span className="text-xs text-muted-foreground">Receita · 12 meses</span>
          <span className="tabular font-display text-2xl">{brl(16900)}</span>
          <Sparkline values={REVENUE} ariaLabel="Receita nos últimos 12 meses" />
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-elev-1">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShoppingBag className="size-3.5" aria-hidden="true" /> Meta de pedidos
          </span>
          <span className="tabular font-display text-2xl">412 / 500</span>
          <Progress value={412} max={500} label="Meta de pedidos" />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <Switch checked={notify} onCheckedChange={setNotify} label="Avisar novos pedidos" size="sm" />
        <div className="flex gap-2">
          <Badge tone="success" icon={<Check aria-hidden="true" />}>Sincronizado</Badge>
          <Button variant="primary" size="sm">Publicar</Button>
        </div>
      </div>
    </div>
  )
}
