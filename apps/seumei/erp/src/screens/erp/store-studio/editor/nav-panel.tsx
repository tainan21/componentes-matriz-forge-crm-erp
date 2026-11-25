'use client'

import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useId } from 'react'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import { DESTINATION_META, NAV_DESTINATIONS, NAV_MAX, NAV_MIN, type NavDestination, type StoreNavConfig, type StoreNavItem, defaultNav, isDestinationAvailable, newNavItem, visibleNavItems } from '@/domain/store/navigation'
import { Button, SegmentedControl, Select, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { navIcon } from '../storefront/bottom-nav'

const STYLES = [
  { value: 'bar', label: 'Barra' },
  { value: 'floating', label: 'Flutuante' },
  { value: 'center', label: 'Destaque central' },
] as const

export function NavPanel({ config, onChange }: { config: StoreExperienceConfig; onChange: (c: StoreExperienceConfig, coalesceKey?: string) => void }) {
  const nav = config.nav
  const flow = config.commerce.flow
  const set = (patch: Partial<StoreNavConfig>) => onChange({ ...config, nav: { ...nav, ...patch } })
  const setItems = (items: StoreNavItem[]) => set({ items })
  const visible = visibleNavItems(nav, flow)
  const enabledCount = nav.items.filter((i) => i.enabled && isDestinationAvailable(i.to, flow)).length
  const used = new Set(nav.items.map((i) => i.to))
  const addable = NAV_DESTINATIONS.filter((d) => !used.has(d) && isDestinationAvailable(d, flow) && (d !== 'cart' || nav.cart === 'bottom'))
  const labelsId = useId()

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...nav.items]
    const [it] = next.splice(idx, 1)
    next.splice(idx + dir, 0, it)
    setItems(next)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold">Menu inferior</p>
        <p className="text-sm leading-relaxed text-muted-foreground">Todo modelo tem menu no celular. Escolha para onde ele leva: até {NAV_MAX} itens, a sacola pode ficar no topo ou no menu.</p>
      </div>

      <SegmentedControl label="Estilo do menu" size="sm" value={nav.style} onValueChange={(v) => set({ style: v })} options={STYLES.map((s) => ({ value: s.value, label: s.label }))} />

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Sacola</span>
          <Select size="sm" value={nav.cart} onChange={(e) => set({ cart: e.target.value as StoreNavConfig['cart'] })} options={[{ value: 'top', label: 'No topo' }, { value: 'bottom', label: 'No menu' }]} />
        </label>
        <div className="flex flex-col gap-1 text-sm">
          <span id={labelsId} className="font-medium">
            Nomes
          </span>
          <Switch size="sm" checked={nav.showLabels} onCheckedChange={(v) => set({ showLabels: v })} label={nav.showLabels ? 'Visíveis' : 'Só ícones'} aria-describedby={labelsId} />
        </div>
      </div>

      <ol className="flex flex-col gap-2" aria-label="Itens do menu">
        {nav.items.map((it, idx) => {
          const available = isDestinationAvailable(it.to, flow)
          const hiddenByCart = it.to === 'cart' && nav.cart === 'top'
          const shown = visible.some((v) => v.id === it.id)
          return (
            <li key={it.id} className={cn('flex items-center gap-2 rounded-xl border border-border bg-background p-2', !shown && 'opacity-60')}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sunken">{navIcon(it.to, 'size-4')}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <label className="sr-only" htmlFor={`nav-label-${it.id}`}>
                  Nome do item {DESTINATION_META[it.to].label}
                </label>
                <input
                  id={`nav-label-${it.id}`}
                  value={it.label}
                  maxLength={14}
                  onChange={(e) => onChange({ ...config, nav: { ...nav, items: nav.items.map((x) => (x.id === it.id ? { ...x, label: e.target.value } : x)) } }, `nav-label:${it.id}`)}
                  placeholder={DESTINATION_META[it.to].label}
                  className="h-7 w-full min-w-0 rounded-md bg-transparent px-1 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="truncate px-1 text-xs text-muted-foreground">{!available ? 'Indisponível neste tipo de pedido' : hiddenByCart ? 'Sacola está no topo' : DESTINATION_META[it.to].label}</span>
              </span>
              <span className="flex shrink-0 items-center">
                <Button size="icon-xs" variant="ghost" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label={`Subir ${it.label}`}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button size="icon-xs" variant="ghost" disabled={idx === nav.items.length - 1} onClick={() => move(idx, 1)} aria-label={`Descer ${it.label}`}>
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Switch
                  size="sm"
                  checked={it.enabled}
                  disabled={it.enabled && enabledCount <= NAV_MIN}
                  onCheckedChange={(v) => setItems(nav.items.map((x) => (x.id === it.id ? { ...x, enabled: v } : x)))}
                  label={<span className="sr-only">Mostrar {it.label}</span>}
                />
                <Button size="icon-xs" variant="ghost" disabled={nav.items.length <= NAV_MIN} onClick={() => setItems(nav.items.filter((x) => x.id !== it.id))} aria-label={`Remover ${it.label}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </span>
            </li>
          )
        })}
      </ol>

      {addable.length > 0 && nav.items.length < 8 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Adicionar destino</p>
          <ul className="flex flex-wrap gap-2">
            {addable.map((d: NavDestination) => (
              <li key={d}>
                <button type="button" title={DESTINATION_META[d].description} onClick={() => setItems([...nav.items, { ...newNavItem(d), enabled: enabledCount < NAV_MAX }])} className="flex items-center gap-1.5 rounded-full border border-dashed border-border-strong/40 px-3 py-1.5 text-sm hover:border-border-strong hover:bg-accent">
                  <Plus className="size-3.5" aria-hidden="true" />
                  {DESTINATION_META[d].label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {enabledCount > NAV_MAX && <p className="text-sm text-muted-foreground">Só os {NAV_MAX} primeiros itens ligados aparecem no celular.</p>}

      <Button size="sm" variant="ghost" className="w-fit" icon={<RotateCcw aria-hidden="true" />} onClick={() => set(defaultNav(config.templateId))}>
        Voltar ao menu do modelo
      </Button>
    </div>
  )
}
