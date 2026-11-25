'use client'

import { BarChart3, Home, Package, Plus, Receipt, Search, Users } from 'lucide-react'
import { Badge, Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { type ColorMode, ThemeScope, findTheme } from '@matriz/themes'
import type { Density } from '@/domain/theme/policy'

export interface PreviewLook {
  theme: string
  colorMode: ColorMode
  layout: Density
}

const NAV = [
  { icon: Home, label: 'Início' },
  { icon: Receipt, label: 'Pedidos' },
  { icon: Package, label: 'Produtos' },
  { icon: Users, label: 'Clientes' },
  { icon: BarChart3, label: 'Relatórios' },
]
const BARS = [42, 68, 55, 80, 61, 92, 74]
const ROWS: [string, string, 'warning' | 'success' | 'neutral' | 'info', string][] = [
  ['#1042', 'Preparando', 'warning', 'R$ 64,90'],
  ['#1041', 'Pronto', 'success', 'R$ 38,00'],
  ['#1040', 'Confirmado', 'info', 'R$ 112,40'],
  ['#1039', 'Entregue', 'neutral', 'R$ 22,50'],
]

/**
 * A realistic miniature of the ERP rendered with the real primitives inside a ThemeScope:
 * nothing on <html> changes. `inert` keeps it out of the tab order (it is a picture, not UI).
 */
export function LookPreview({ look, device = 'desktop', label }: { look: PreviewLook; device?: 'desktop' | 'mobile'; label?: string }) {
  const name = findTheme('seumei', look.theme)?.label ?? look.theme
  const description = `Prévia do ERP com o tema ${name}, modo ${look.colorMode === 'dark' ? 'escuro' : look.colorMode === 'light' ? 'claro' : 'do sistema'}, densidade ${look.layout === 'compact' ? 'compacta' : 'confortável'}`
  return (
    <figure className="flex flex-col gap-2" aria-label={label ?? description}>
      <ThemeScope
        theme={look.theme}
        mode={look.colorMode}
        density={look.layout}
        inert
        className={cn('overflow-hidden border border-border font-sans shadow-elev-2', device === 'mobile' ? 'mx-auto w-full max-w-[300px] rounded-[1.75rem] border-[6px] border-foreground/80' : 'rounded-2xl')}
      >
        {device === 'desktop' ? <DesktopPreview /> : <MobilePreview />}
      </ThemeScope>
      <figcaption className="sr-only">{description}</figcaption>
    </figure>
  )
}

function DesktopPreview() {
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] text-foreground">
      <div className="flex flex-col gap-1 border-r border-border bg-sidebar p-2.5">
        <span className="mb-2 flex items-center gap-2 px-1">
          <span className="size-6 rounded-md bg-primary shadow-hard" />
          <span className="font-display text-sm font-bold">SeuMei</span>
        </span>
        {NAV.map((n, i) => (
          <span key={n.label} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs', i === 1 ? 'bg-sidebar-active font-semibold shadow-elev-1' : 'text-muted-foreground')}>
            <n.icon className={cn('size-3.5', i === 1 && 'text-primary-strong')} aria-hidden="true" />
            {n.label}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 flex-1 items-center gap-1.5 rounded-lg border border-input bg-card px-2 text-[11px] text-muted-foreground">
            <Search className="size-3" aria-hidden="true" />
            Buscar…
          </span>
          <Button variant="primary" size="xs" icon={<Plus aria-hidden="true" />}>
            Nova venda
          </Button>
        </div>
        <div className="flex items-end justify-between gap-2">
          <span className="font-display text-lg font-bold leading-none">Pedidos de hoje</span>
          <Badge tone="brand">12 abertos</Badge>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ['Vendas', 'R$ 1.842'],
            ['Ticket', 'R$ 38,40'],
            ['Fila', '6'],
          ].map(([k, v]) => (
            <span key={k} className="flex flex-col gap-0.5 rounded-xl border border-border bg-card p-2 shadow-elev-1">
              <span className="text-[10px] text-muted-foreground">{k}</span>
              <span className="tabular text-sm font-bold">{v}</span>
            </span>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-2">
          <div className="flex h-24 items-end gap-1 rounded-xl border border-border bg-card p-2">
            {BARS.map((h, i) => (
              <span key={i} className="flex-1 rounded-sm" style={{ height: `${h}%`, background: `var(--chart-${(i % 5) + 1})` }} />
            ))}
          </div>
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-[11px]">
            {ROWS.slice(0, 3).map(([id, st, tone, total]) => (
              <li key={id} className="flex items-center justify-between gap-1 px-2 py-1.5">
                <span className="tabular font-semibold">{id}</span>
                <Badge tone={tone} dot>
                  {st}
                </Badge>
                <span className="tabular text-muted-foreground">{total}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" size="xs">
            Exportar
          </Button>
          <Button variant="ghost" size="xs">
            Filtros
          </Button>
          <Badge tone="danger">2 atrasados</Badge>
          <Badge tone="simulation">Simulação</Badge>
        </div>
      </div>
    </div>
  )
}

function MobilePreview() {
  return (
    <div className="flex flex-col text-foreground">
      <div className="flex items-center justify-between border-b border-border bg-topbar px-3 py-2.5">
        <span className="font-display text-base font-bold">Pedidos</span>
        <Badge tone="brand">12</Badge>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div className="grid grid-cols-2 gap-2">
          {[
            ['Vendas', 'R$ 1.842'],
            ['Fila', '6'],
          ].map(([k, v]) => (
            <span key={k} className="flex flex-col rounded-xl border border-border bg-card p-2 shadow-elev-1">
              <span className="text-[10px] text-muted-foreground">{k}</span>
              <span className="tabular text-sm font-bold">{v}</span>
            </span>
          ))}
        </div>
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-xs">
          {ROWS.map(([id, st, tone, total]) => (
            <li key={id} className="flex items-center justify-between gap-2 px-2.5 py-2">
              <span className="flex flex-col">
                <span className="tabular font-semibold">{id}</span>
                <span className="tabular text-[10px] text-muted-foreground">{total}</span>
              </span>
              <Badge tone={tone} dot>
                {st}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-5 items-end border-t border-border bg-nav-mobile px-1 pb-2 pt-1.5 text-[9px] text-muted-foreground">
        {['Início', 'Pedidos', '', 'Clientes', 'Menu'].map((l, i) =>
          i === 2 ? (
            <span key="sell" className="mx-auto flex size-9 -translate-y-1 items-center justify-center rounded-full border-2 border-border-strong bg-primary text-primary-foreground shadow-hard">
              <Plus className="size-4" aria-hidden="true" />
            </span>
          ) : (
            <span key={l} className={cn('flex flex-col items-center gap-0.5', i === 1 && 'font-semibold text-foreground')}>
              <span className={cn('size-3.5 rounded', i === 1 ? 'bg-foreground' : 'bg-muted-foreground/40')} />
              {l}
            </span>
          ),
        )}
      </div>
    </div>
  )
}
