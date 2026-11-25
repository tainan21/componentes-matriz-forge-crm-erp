'use client'

import { ChevronLeft, ChevronRight, Monitor, Moon, Smartphone, Sun, SunMoon, Tablet } from 'lucide-react'
import type { ReactNode } from 'react'
import { SegmentedControl, Select } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { ThemeScope, findTheme, themesByCollection, type ColorMode } from '@matriz/themes'
import { STUDIO_THEME, usePreview, useScopeTheme, type Density } from './state'

/* ---------- Section intro ---------- */

export function SectionIntro({ eyebrow, title, description, aside }: { eyebrow: ReactNode; title: ReactNode; description?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-col gap-5 px-4 pb-8 pt-8 md:px-10 md:pt-12 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex max-w-3xl flex-col gap-3">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span>Docs</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="text-foreground">{eyebrow}</span>
        </p>
        <h1 className="text-balance font-display text-3xl tracking-tight md:text-4xl">{title}</h1>
        {description && <p className="max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">{description}</p>}
      </div>
      {aside}
    </header>
  )
}

/* ---------- Pager: previous / next page at the end of a doc ---------- */

export function Pager({ prev, next }: { prev?: { label: string; onClick: () => void }; next?: { label: string; onClick: () => void } }) {
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-4 border-t border-border pt-8">
      {prev ? (
        <button type="button" onClick={prev.onClick} className="group flex flex-col items-start gap-1 rounded-lg border border-border px-4 py-3 text-left outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <ChevronLeft className="size-3.5" aria-hidden="true" /> Anterior
          </span>
          <span className="text-sm font-medium">{prev.label}</span>
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button type="button" onClick={next.onClick} className="group flex flex-col items-end gap-1 rounded-lg border border-border px-4 py-3 text-right outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            Próximo <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
          <span className="text-sm font-medium">{next.label}</span>
        </button>
      )}
    </nav>
  )
}

/* ---------- Preview toolbar: one place to choose system, mode and density ---------- */

const MODE_OPTIONS: { value: ColorMode; label: ReactNode; icon: ReactNode }[] = [
  { value: 'light', label: <span className="sr-only sm:not-sr-only">Claro</span>, icon: <Sun className="size-3.5" aria-hidden="true" /> },
  { value: 'dark', label: <span className="sr-only sm:not-sr-only">Escuro</span>, icon: <Moon className="size-3.5" aria-hidden="true" /> },
  { value: 'system', label: <span className="sr-only sm:not-sr-only">Sistema</span>, icon: <SunMoon className="size-3.5" aria-hidden="true" /> },
]

export function PreviewToolbar({ extra, className }: { extra?: ReactNode; className?: string }) {
  const { theme, mode, density, custom, setTheme, setMode, setDensity } = usePreview()
  const groups = [
    ...(custom ? [{ label: 'Studio', options: [{ value: STUDIO_THEME, label: 'Meu sistema (Studio)' }] }] : []),
    ...themesByCollection().map((g) => ({ label: g.collection.label, options: g.themes.map((t) => ({ value: t.id, label: t.label })) })),
  ]
  const isStudio = theme === STUDIO_THEME && custom
  const current = isStudio ? undefined : findTheme('seumei', theme)
  return (
    <div className={cn('sticky top-(--lab-top) z-20 flex flex-wrap items-center gap-2 border-y border-border bg-background/80 px-4 py-2 backdrop-blur-lg md:px-10', className)}>
      <span className="hidden pr-1 text-xs font-medium text-muted-foreground sm:inline">Prévia</span>
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex shrink-0 -space-x-1" aria-hidden="true">
          {isStudio && <span className="size-4 rounded-full ring-2 ring-background" style={{ background: custom.seed }} />}
          {current && (
            <>
              <span className="size-4 rounded-full ring-2 ring-background" style={{ background: current.swatch.accent }} />
              <span className="size-4 rounded-full ring-2 ring-background" style={{ background: current.swatch.support }} />
              <span className="size-4 rounded-full ring-2 ring-background" style={{ background: current.swatchDark.background }} />
            </>
          )}
        </span>
        <label className="sr-only" htmlFor="ml-preview-theme">Design System da prévia</label>
        <Select id="ml-preview-theme" size="sm" value={theme} onChange={(e) => setTheme(e.target.value)} options={groups} className="w-44" />
      </div>
      <SegmentedControl label="Modo de cor da prévia" size="sm" value={mode} onValueChange={setMode} options={MODE_OPTIONS} />
      <SegmentedControl<Density>
        label="Densidade da prévia"
        size="sm"
        value={density}
        onValueChange={setDensity}
        options={[
          { value: 'standard', label: 'Padrão' },
          { value: 'compact', label: 'Compacto' },
        ]}
      />
      {extra && <div className="ml-auto flex items-center gap-2">{extra}</div>}
    </div>
  )
}

/* ---------- Canvas: a themed surface that follows the toolbar ---------- */

export function Canvas({ children, className, theme, mode, padded = true }: { children: ReactNode; className?: string; theme?: string; mode?: ColorMode; padded?: boolean }) {
  const preview = usePreview()
  const scope = useScopeTheme(theme)
  return (
    <ThemeScope
      theme={scope.theme}
      style={scope.style}
      mode={mode ?? preview.mode}
      density={preview.density}
      className={cn('relative overflow-hidden rounded-xl border border-border bg-background font-sans text-foreground', padded && 'p-5 md:p-8', className)}
    >
      {children}
    </ThemeScope>
  )
}

/* ---------- Doc block: title + intent + canvas. Listed in "Nesta página". ---------- */

const slug = (s: string) =>
  `ml-${s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}`

export function DocBlock({ id, title, description, tag, children, className }: { id?: string; title: string; description?: ReactNode; tag?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <article id={id ?? slug(title)} data-toc={title} className={cn('flex scroll-mt-32 flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-display text-lg tracking-tight">{title}</h3>
        {tag}
      </div>
      {description && <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
      <div className="flex flex-col gap-3 pt-1">{children}</div>
    </article>
  )
}

/** Small caption under/over a specimen so variations stay comparable. */
export function Specimen({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2.5', className)}>
      <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

export function Tag({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'live' | 'demo' }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1.5 rounded-md border px-1.5 text-[11px] font-medium',
        tone === 'muted' && 'border-border text-muted-foreground',
        tone === 'live' && 'border-success/30 text-success',
        tone === 'demo' && 'border-simulation/30 text-simulation',
      )}
    >
      {tone === 'live' && <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />}
      {children}
    </span>
  )
}

/* ---------- Device frame: real width change, screens respond through container queries ---------- */

export type Device = 'desktop' | 'tablet' | 'mobile'

export const DEVICE_OPTIONS: { value: Device; label: ReactNode; icon: ReactNode }[] = [
  { value: 'desktop', label: <span className="sr-only">Desktop</span>, icon: <Monitor className="size-3.5" aria-hidden="true" /> },
  { value: 'tablet', label: <span className="sr-only">Tablet</span>, icon: <Tablet className="size-3.5" aria-hidden="true" /> },
  { value: 'mobile', label: <span className="sr-only">Celular</span>, icon: <Smartphone className="size-3.5" aria-hidden="true" /> },
]

const DEVICE_WIDTH: Record<Device, string> = { desktop: 'max-w-full', tablet: 'max-w-[820px]', mobile: 'max-w-[390px]' }

export function DeviceFrame({ device, url, children }: { device: Device; url: string; children: ReactNode }) {
  const preview = usePreview()
  const scope = useScopeTheme()
  return (
    <div className={cn('mx-auto w-full transition-[max-width] duration-500 ease-out', DEVICE_WIDTH[device])}>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-elev-3">
        <div className="flex items-center gap-3 border-b border-border bg-muted/60 px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-destructive/60" />
            <span className="size-2.5 rounded-full bg-warning/60" />
            <span className="size-2.5 rounded-full bg-success/60" />
          </span>
          <span className="min-w-0 flex-1 truncate rounded-md bg-background px-3 py-1 text-center font-mono text-[11px] text-muted-foreground">{url}</span>
        </div>
        <ThemeScope theme={scope.theme} style={scope.style} mode={preview.mode} density={preview.density} className="@container font-sans">
          {children}
        </ThemeScope>
      </div>
    </div>
  )
}
