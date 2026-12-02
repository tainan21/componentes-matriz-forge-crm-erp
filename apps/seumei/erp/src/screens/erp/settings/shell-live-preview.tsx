'use client'

import { Home, LayoutGrid, Menu, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import type { ChromePrefs, ShellLook } from '@/domain/theme/shell'
import { SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

type Device = 'desktop' | 'tablet' | 'mobile'

const DEVICE_FRAME: Record<Device, string> = {
  desktop: 'aspect-[16/10] w-full',
  tablet: 'aspect-[4/5] w-[min(100%,15rem)]',
  mobile: 'aspect-[9/17] w-[min(100%,10rem)]',
}

const BOTTOM_ITEMS = [
  { label: 'Início', icon: Home },
  { label: 'Clientes', icon: Users },
  { label: 'Nova', icon: Plus },
  { label: 'Apps', icon: LayoutGrid },
  { label: 'Menu', icon: Menu },
]

function TopBar({ look, compact }: { look: Omit<ShellLook, 'sequences'>; compact?: boolean }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1 px-1.5',
        compact ? 'h-4' : 'h-5',
        look.topbar === 'standard' && 'border-b border-border bg-background',
        look.topbar === 'floating' && 'm-1 rounded-md border border-border bg-card shadow-elev-1',
        look.topbar === 'glass' && 'm-1 rounded-sm bg-foreground/[0.06]',
        look.topbar === 'brand' && 'bg-primary/20 shadow-[inset_0_2px_0_0_var(--primary)]',
      )}
    >
      <span className="h-1.5 w-6 rounded-full bg-foreground/35" />
      {!compact && <span className="ml-2 h-2 w-14 rounded-full bg-foreground/10" />}
      <span className="ml-auto size-1.5 rounded-full bg-foreground/40" />
      <span className="size-1.5 rounded-full bg-primary" />
    </span>
  )
}

function Sidebar({ look, chrome }: { look: Omit<ShellLook, 'sequences'>; chrome: ChromePrefs }) {
  if (chrome.sidebar === 'smart' && chrome.sidebarPresentation === 'overlay') {
    return <span aria-hidden="true" className="w-1 shrink-0 bg-primary/40" />
  }
  const wide = chrome.sidebarPresentation === 'expanded'
  return (
    <span
      className={cn(
        'flex shrink-0 flex-col gap-1 p-1',
        wide ? 'w-12' : 'w-5',
        look.sidebar === 'standard' && 'border-r border-border bg-sidebar',
        look.sidebar === 'floating' && 'm-1 rounded-md border border-border bg-sidebar shadow-elev-1',
        look.sidebar === 'contrast' && 'bg-[#16171c]',
        look.sidebar === 'tinted' && 'bg-primary/15',
      )}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={cn('h-1.5 rounded-full', i === 1 ? 'bg-primary' : look.sidebar === 'contrast' ? 'bg-white/30' : 'bg-foreground/25')} />
      ))}
    </span>
  )
}

function AppsRail({ chrome }: { chrome: ChromePrefs }) {
  const vertical = chrome.appsSide !== 'bottom'
  return (
    <span className={cn('flex shrink-0 items-center gap-1 bg-foreground/[0.04] p-1', vertical ? 'w-3 flex-col' : 'mx-auto mb-1 h-3 rounded-full px-2', chrome.apps === 'smart' && 'opacity-50')}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={cn('size-1.5 rounded-sm', i === 0 ? 'bg-primary' : 'bg-foreground/30')} />
      ))}
    </span>
  )
}

function Content({ cards, cols }: { cards: string; cols: string }) {
  return (
    <span className={cn('grid flex-1 content-start gap-1 p-1.5', cols)}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('h-5 rounded', cards, i > 3 && 'col-span-2 h-8')} />
      ))}
    </span>
  )
}

function BottomNav({ chrome }: { chrome: ChromePrefs }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-around px-1',
        chrome.mobileNav === 'bar' && 'border-t border-border bg-card py-1',
        chrome.mobileNav === 'floating' && 'mx-1.5 mb-1.5 rounded-xl border border-border bg-card py-1 shadow-elev-2',
        chrome.mobileNav === 'pill' && 'border-t border-border bg-card py-1',
      )}
    >
      {BOTTOM_ITEMS.map(({ label, icon: Icon }, i) => (
        <span key={label} className={cn('flex flex-col items-center gap-px rounded-full px-1', chrome.mobileNav === 'pill' && i === 0 && 'bg-primary/20')}>
          <Icon className={cn('size-2.5', i === 0 ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
          {chrome.mobileLabels && <span className="text-[5px] leading-none text-muted-foreground">{label}</span>}
        </span>
      ))}
    </span>
  )
}

/**
 * Drawing of the frame for the chosen device. It mirrors the same prefs the real Shell reads, so
 * what you see here is what ERP and CRM render. Below 1200px menus behave as automatic, like the real Shell.
 */
export function ShellLivePreview({ look, chrome, cardClass, canvasClass }: { look: Omit<ShellLook, 'sequences'>; chrome: ChromePrefs; cardClass: string; canvasClass: string }) {
  const [device, setDevice] = useState<Device>('desktop')
  const desktop = device === 'desktop'
  const mobile = device === 'mobile'
  const topAtBottom = chrome.topbarSide === 'bottom'

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Dispositivo da prévia"
        value={device}
        onValueChange={(v) => setDevice(v)}
        options={[
          { value: 'desktop', label: 'Computador' },
          { value: 'tablet', label: 'Tablet' },
          { value: 'mobile', label: 'Celular' },
        ]}
      />
      <div className="flex min-h-56 items-center justify-center rounded-xl bg-sunken/60 p-4">
        <div
          role="img"
          aria-label={`Prévia da moldura no ${device === 'desktop' ? 'computador' : device === 'tablet' ? 'tablet' : 'celular'}`}
          data-glow="theme"
          className={cn('mz-glow flex flex-col overflow-hidden border border-border shadow-elev-2 transition-all duration-300', mobile ? 'rounded-2xl' : 'rounded-xl', DEVICE_FRAME[device], canvasClass)}
        >
          {!topAtBottom && <TopBar look={look} compact={!desktop} />}
          <span className="flex min-h-0 flex-1">
            {desktop && chrome.appsSide === 'left' && <AppsRail chrome={chrome} />}
            {desktop && <Sidebar look={look} chrome={chrome} />}
            <span className="flex min-w-0 flex-1 flex-col">
              <Content cards={cardClass} cols={mobile ? 'grid-cols-2' : desktop ? 'grid-cols-4' : 'grid-cols-2'} />
              {desktop && chrome.appsSide === 'bottom' && <AppsRail chrome={chrome} />}
            </span>
            {desktop && chrome.appsSide === 'right' && <AppsRail chrome={chrome} />}
          </span>
          {topAtBottom && <TopBar look={look} compact={!desktop} />}
          {!desktop && <BottomNav chrome={chrome} />}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {desktop ? 'No computador valem menus, apresentação e posição.' : 'Em tablet e celular o menu abre como painel e a navegação fica embaixo.'} A mesma moldura vale no ERP e no CRM.
      </p>
    </div>
  )
}
