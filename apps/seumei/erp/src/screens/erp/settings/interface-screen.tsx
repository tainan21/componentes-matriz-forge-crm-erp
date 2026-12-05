'use client'

import { Check, RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  CANVAS_OPTIONS,
  CARD_OPTIONS,
  CHROME_PRESETS,
  matchChromePreset,
  MOBILE_NAV_OPTIONS,
  type MobileNavStyle,
  type CardStyle,
  type CanvasStyle,
  FX_OPTIONS,
  PRESENTATION_OPTIONS,
  SHELL_PRESETS,
  SIDEBAR_OPTIONS,
  type ShellLook,
  type SidebarPresentation,
  type SidebarStyle,
  TOPBAR_OPTIONS,
  type TopbarStyle,
} from '@/domain/theme/shell'
import { useChrome, useShellLook } from '@/screens/suite/appearance'
import { NavOrganizer } from './nav-organizer'
import { ShellLivePreview } from './shell-live-preview'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { LookTabs } from './look-tabs'
import { Panel, useToast } from '@matriz/blocks'
import { Badge, Button, SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

/* ---------- Miniatures: static drawings of each option (the real thing is applied live) ---------- */

function MiniTopbar({ v }: { v: TopbarStyle }) {
  return (
    <span className="flex h-16 flex-col gap-1.5 overflow-hidden rounded-lg border border-border bg-background p-1.5">
      <span
        className={cn(
          'flex h-4 shrink-0 items-center gap-1 px-1.5',
          v === 'standard' && 'border-b border-border',
          v === 'floating' && 'mx-1 rounded-md border border-border bg-card shadow-elev-1',
          v === 'glass' && 'rounded-sm bg-foreground/[0.06]',
          v === 'brand' && 'bg-primary/20 shadow-[inset_0_2px_0_0_var(--primary)]',
        )}
      >
        <span className="h-1.5 w-6 rounded-full bg-foreground/30" />
        <span className="ml-auto size-1.5 rounded-full bg-foreground/40" />
        <span className="size-1.5 rounded-full bg-primary" />
      </span>
      <span className="grid flex-1 grid-cols-3 gap-1">
        <span className="rounded-sm bg-foreground/[0.07]" />
        <span className="rounded-sm bg-foreground/[0.07]" />
        <span className="rounded-sm bg-foreground/[0.07]" />
      </span>
    </span>
  )
}

function MiniSidebar({ v }: { v: SidebarStyle }) {
  return (
    <span className="flex h-16 overflow-hidden rounded-lg border border-border bg-background">
      <span
        className={cn(
          'flex w-7 shrink-0 flex-col gap-1 p-1',
          v === 'standard' && 'border-r border-border bg-sidebar',
          v === 'floating' && 'm-1 w-6 rounded-md border border-border bg-sidebar shadow-elev-1',
          v === 'contrast' && 'bg-[#16171c]',
          v === 'tinted' && 'bg-primary/15',
        )}
      >
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn('h-1.5 rounded-full', i === 1 ? 'bg-primary' : v === 'contrast' ? 'bg-white/30' : 'bg-foreground/25')} />
        ))}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-1.5">
        <span className="h-1.5 w-8 rounded-full bg-foreground/30" />
        <span className="flex-1 rounded-sm bg-foreground/[0.07]" />
      </span>
    </span>
  )
}

const CARD_MINI: Record<CardStyle, string> = {
  theme: 'border border-border bg-card shadow-elev-1',
  elevated: 'bg-card shadow-elev-2',
  outline: 'border border-border-strong/40 bg-card',
  stamp: 'border-2 border-border-strong bg-card shadow-[3px_3px_0_0_var(--shadow-ink)]',
  glass: 'border border-foreground/10 bg-card/60 backdrop-blur shadow-[inset_0_1px_0_0_rgb(255_255_255/0.4)]',
  glow: 'border border-border bg-card bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--primary)_30%,transparent),transparent_60%)]',
  ticket: 'border-[1.5px] border-dashed border-border-strong/50 bg-card shadow-[inset_0_3px_0_0_var(--primary)]',
  tinted: 'border border-primary/30 bg-primary/10',
}

function MiniCard({ v }: { v: CardStyle }) {
  return (
    <span className="flex h-16 items-center justify-center rounded-lg bg-sunken/70 p-2">
      <span className={cn('flex h-full w-full flex-col justify-between rounded-md p-1.5', CARD_MINI[v])}>
        <span className="h-1.5 w-7 rounded-full bg-foreground/30" />
        <span className="h-2.5 w-10 rounded-sm bg-foreground/70" />
      </span>
    </span>
  )
}

const CANVAS_MINI: Record<CanvasStyle, string> = {
  plain: 'bg-background',
  dots: 'bg-background bg-[radial-gradient(circle_at_1px_1px,color-mix(in_oklab,var(--foreground)_22%,transparent)_1px,transparent_0)] bg-[length:8px_8px]',
  grid: 'bg-background bg-[linear-gradient(color-mix(in_oklab,var(--foreground)_10%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklab,var(--foreground)_10%,transparent)_1px,transparent_1px)] bg-[length:10px_10px]',
  grain: 'bg-background bg-hatch',
  ruled: 'bg-background bg-[linear-gradient(color-mix(in_oklab,var(--foreground)_14%,transparent)_1px,transparent_1px)] bg-[length:100%_9px]',
  hatch: 'bg-background bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--foreground)_12%,transparent)_0_1px,transparent_1px_6px)]',
}

function MiniShell({ look }: { look: Omit<ShellLook, 'sequences'> }) {
  return (
    <span className={cn('flex h-20 overflow-hidden rounded-lg border border-border', CANVAS_MINI[look.canvas])}>
      <span
        className={cn(
          'flex w-6 shrink-0 flex-col gap-1 p-1',
          look.sidebar === 'standard' && 'border-r border-border bg-sidebar',
          look.sidebar === 'floating' && 'm-1 w-5 rounded-md border border-border bg-sidebar shadow-elev-1',
          look.sidebar === 'contrast' && 'bg-[#16171c]',
          look.sidebar === 'tinted' && 'bg-primary/15',
        )}
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('h-1 rounded-full', i === 0 ? 'bg-primary' : look.sidebar === 'contrast' ? 'bg-white/30' : 'bg-foreground/25')} />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 p-1">
        <span
          className={cn(
            'h-3 shrink-0',
            look.topbar === 'standard' && 'border-b border-border',
            look.topbar === 'floating' && 'rounded border border-border bg-card',
            look.topbar === 'glass' && 'rounded-sm bg-foreground/[0.06]',
            look.topbar === 'brand' && 'bg-primary/20 shadow-[inset_0_2px_0_0_var(--primary)]',
          )}
        />
        <span className="grid flex-1 grid-cols-2 gap-1">
          <span className={cn('rounded', CARD_MINI[look.cards])} />
          <span className={cn('rounded', CARD_MINI[look.cards])} />
        </span>
      </span>
    </span>
  )
}

function OptionGrid<T extends string>({ legend, options, value, onChange, render, cols = 'sm:grid-cols-3 xl:grid-cols-5' }: { legend: string; options: { value: T; label: string; description: string }[]; value: T; onChange: (v: T) => void; render: (v: T) => ReactNode; cols?: string }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">{legend}</legend>
      <div className={cn('grid grid-cols-2 gap-3', cols)}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <label key={o.value} className={cn('group relative flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', on ? 'border-border-strong bg-accent/40' : 'border-border hover:border-border-strong/40')}>
              <input type="radio" name={legend} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              {render(o.value)}
              <span className="flex flex-col gap-0.5 px-0.5">
                <span className="flex items-center gap-1 text-sm font-semibold">
                  {on && <Check className="size-3.5" aria-hidden="true" />}
                  {o.label}
                </span>
                <span className="text-xs leading-snug text-muted-foreground">{o.description}</span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function MiniPresentation({ v }: { v: SidebarPresentation }) {
  return (
    <span className="relative flex h-16 overflow-hidden rounded-lg border border-border bg-background">
      <span className={cn('flex shrink-0 flex-col gap-1 border-r border-border bg-sidebar p-1', v === 'expanded' ? 'w-10' : 'w-4')}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn('h-1.5 rounded-full', i === 1 ? 'bg-primary' : 'bg-foreground/25')} />
        ))}
      </span>
      {v === 'overlay' && (
        <span className="absolute inset-y-0 left-0 flex w-12 flex-col gap-1 border-r border-border bg-sidebar p-1 shadow-elev-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn('h-1.5 rounded-full', i === 1 ? 'bg-primary' : 'bg-foreground/25')} />
          ))}
        </span>
      )}
      <span className="flex flex-1 flex-col gap-1 p-1.5">
        <span className="h-1.5 w-8 rounded-full bg-foreground/30" />
        <span className="flex-1 rounded-sm bg-foreground/[0.07]" />
      </span>
    </span>
  )
}

function MiniMobileNav({ v }: { v: MobileNavStyle }) {
  return (
    <span className="flex h-16 flex-col justify-end overflow-hidden rounded-lg border border-border bg-background">
      <span
        className={cn(
          'flex items-center justify-around px-1 py-1',
          v === 'bar' && 'border-t border-border bg-card',
          v === 'floating' && 'mx-1.5 mb-1.5 rounded-lg border border-border bg-card shadow-elev-1',
          v === 'pill' && 'border-t border-border bg-card',
        )}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('flex h-2.5 items-center rounded-full px-1', v === 'pill' && i === 0 && 'bg-primary/25')}>
            <span className={cn('size-1.5 rounded-full', i === 0 ? 'bg-primary' : 'bg-foreground/30')} />
          </span>
        ))}
      </span>
    </span>
  )
}

export function InterfaceScreen() {
  const shell = useShellLook()
  const { chrome, set: setChrome } = useChrome()
  const { toast } = useToast()
  const { look } = shell
  const set = (patch: Partial<ShellLook>) => shell.set(patch)
  const activeLayout = matchChromePreset(chrome)
  const activePreset = SHELL_PRESETS.find((p) => (Object.keys(p.look) as (keyof typeof p.look)[]).every((k) => p.look[k] === look[k]))

  return (
    <SettingsFrame
      active="interface"
      tabs={<LookTabs active="/erp/settings/interface" />}
      title="Aparência"
      description="A moldura compartilhada do ERP, CRM e próximos apps. Muda na hora, só para você."
      actions={
        shell.customized && (
          <Button
            variant="ghost"
            icon={<RotateCcw aria-hidden="true" />}
            onClick={() => {
              shell.reset()
              toast({ title: 'Interface padrão restaurada', tone: 'success' })
            }}
          >
            Restaurar padrão
          </Button>
        )
      }
    >
      <Panel title="Prévia ao vivo" description="Assim fica a moldura no ERP, no CRM e nos próximos apps.">
        <ShellLivePreview look={look} chrome={chrome} cardClass={CARD_MINI[look.cards]} canvasClass={CANVAS_MINI[look.canvas]} />
      </Panel>

      <Panel title="Layout" description="Como os menus se comportam. Vale para todos os apps.">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {CHROME_PRESETS.map((p) => {
            const on = activeLayout === p.id
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  data-glow={on ? 'theme' : undefined}
                  onClick={() => {
                    setChrome(p.prefs)
                    toast({ title: `Layout ${p.label} aplicado`, tone: 'success' })
                  }}
                  className={cn('flex h-full w-full flex-col gap-1 rounded-xl border-2 p-3 text-left transition-colors', on ? 'mz-glow border-border-strong bg-accent/40' : 'border-border hover:border-border-strong/40')}
                >
                  <span className="flex items-center gap-1 text-sm font-semibold">
                    {on && <Check className="size-3.5" aria-hidden="true" />}
                    {p.label}
                  </span>
                  <span className="text-xs text-muted-foreground">{p.description}</span>
                </button>
              </li>
            )
          })}
        </ul>
        {!activeLayout && <p className="mt-3 text-xs text-muted-foreground">Você está com um layout personalizado.</p>}
      </Panel>

      <Panel title="Navegação no celular" description="A barra de baixo nunca some: Início, Nova venda e Menu ficam sempre a um toque.">
        <div className="flex flex-col gap-4">
          <OptionGrid legend="Estilo da navegação no celular" options={MOBILE_NAV_OPTIONS} value={chrome.mobileNav} onChange={(v) => setChrome({ mobileNav: v })} render={(v) => <MiniMobileNav v={v} />} cols="sm:grid-cols-3" />
          <SegmentedControl
            label="Nomes sob os ícones"
            value={chrome.mobileLabels ? 'on' : 'off'}
            onValueChange={(v) => setChrome({ mobileLabels: v === 'on' })}
            options={[
              { value: 'on', label: 'Mostrar' },
              { value: 'off', label: 'Só ícones' },
            ]}
          />
        </div>
      </Panel>

      <Panel title="Estilos prontos" description="Combinações pensadas para funcionar juntas. Você ajusta peça por peça logo abaixo.">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" data-stagger>
          {SHELL_PRESETS.map((p) => {
            const on = activePreset?.id === p.id
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    set(p.look)
                    toast({ title: `Estilo ${p.label} aplicado`, description: p.description, tone: 'success' })
                  }}
                  data-surface="tile"
                  className={cn('flex h-full w-full flex-col gap-2 rounded-xl border-2 p-2 text-left', on ? 'border-border-strong' : 'border-border')}
                >
                  <MiniShell look={p.look} />
                  <span className="flex items-center justify-between gap-1 px-0.5">
                    <span className="text-sm font-semibold">{p.label}</span>
                    {on && <Badge tone="success">Em uso</Badge>}
                  </span>
                  <span className="px-0.5 text-xs text-muted-foreground">{p.description}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Panel>

      <Panel title="Barra superior" description="Onde ficam a busca, Nova venda, notificações e sua conta.">
        <OptionGrid legend="Estilo da barra superior" options={TOPBAR_OPTIONS} value={look.topbar} onChange={(v) => set({ topbar: v })} render={(v) => <MiniTopbar v={v} />} />
      </Panel>

      <Panel title="Menu lateral" description="Vale no computador. No celular o menu abre como painel.">
        <OptionGrid legend="Estilo do menu lateral" options={SIDEBAR_OPTIONS} value={look.sidebar} onChange={(v) => set({ sidebar: v })} render={(v) => <MiniSidebar v={v} />} cols="sm:grid-cols-4" />
      </Panel>

      <Panel title="Comportamento dos menus" description="Como o menu principal ocupa a tela e se os menus ficam sempre visíveis. Os itens são sempre os mesmos.">
        <div className="flex flex-col gap-5">
          <OptionGrid
            legend="Apresentação do menu principal"
            options={PRESENTATION_OPTIONS}
            value={chrome.sidebarPresentation}
            onChange={(v) => setChrome({ sidebarPresentation: v })}
            render={(v) => <MiniPresentation v={v} />}
            cols="sm:grid-cols-3"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SegmentedControl
              label="Menu principal"
              value={chrome.sidebar}
              onValueChange={(v) => setChrome({ sidebar: v })}
              options={[
                { value: 'smart', label: 'Automático' },
                { value: 'pinned', label: 'Fixo' },
              ]}
            />
            <SegmentedControl
              label="Menu de apps"
              value={chrome.apps}
              onValueChange={(v) => setChrome({ apps: v })}
              options={[
                { value: 'smart', label: 'Automático' },
                { value: 'pinned', label: 'Fixo' },
              ]}
            />
          </div>
          <p className="text-xs text-muted-foreground">Automático: some quando não está em uso e volta ao encostar o mouse na borda. Em telas menores que 1200px os menus ficam sempre automáticos, sem mudar sua escolha.</p>
        </div>
      </Panel>

      <NavOrganizer />

      <Panel title="Cards e painéis" description="Indicadores, painéis e atalhos em todas as telas.">
        <OptionGrid legend="Estilo dos cards" options={CARD_OPTIONS} value={look.cards} onChange={(v) => set({ cards: v })} render={(v) => <MiniCard v={v} />} cols="sm:grid-cols-3 xl:grid-cols-6" />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Fundo da área de trabalho" description="Só atrás do conteúdo; menus e cards continuam lisos.">
          <OptionGrid
            legend="Fundo"
            options={CANVAS_OPTIONS}
            value={look.canvas}
            onChange={(v) => set({ canvas: v })}
            render={(v) => <span className={cn('block h-12 rounded-lg border border-border', CANVAS_MINI[v])} />}
            cols="sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4"
          />
        </Panel>
        <Panel title="Efeitos e animações" description="Respeita “Reduzir animações” e a preferência do seu aparelho.">
          <div className="flex flex-col gap-4">
            <SegmentedControl label="Nível de efeitos" value={look.fx} onValueChange={(v) => set({ fx: v })} options={FX_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} />
            <p className="text-sm text-muted-foreground">{FX_OPTIONS.find((o) => o.value === look.fx)?.description}</p>
            <div className="grid grid-cols-3 gap-3" data-stagger key={look.fx}>
              {['Vendas', 'Ticket', 'Fila'].map((k, i) => (
                <div key={k} data-surface="stat" className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3">
                  <span className="text-xs text-muted-foreground">{k}</span>
                  <span className="tabular font-display text-lg font-bold">{['R$ 1.842', 'R$ 38', '6'][i]}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Passe o mouse nos cards acima para testar.</p>
          </div>
        </Panel>
      </div>
    </SettingsFrame>
  )
}
