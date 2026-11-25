'use client'

import { Check, Palette } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { dominantColors } from '@/domain/theme/color'
import { SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { type RecipeNeutral, ThemeScope, brandThemeId, parseBrandThemeId } from '@matriz/themes'

const NEUTRALS: { value: RecipeNeutral; label: string }[] = [
  { value: 'neutro', label: 'Neutro' },
  { value: 'quente', label: 'Quente' },
  { value: 'frio', label: 'Frio' },
]

/** Reads the logo's dominant colors in the browser (canvas). Nothing leaves the device. */
export function useLogoColors(url: string | null | undefined): string[] {
  const [colors, setColors] = useState<string[]>([])
  useEffect(() => {
    if (!url) return
    let alive = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const size = 48
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, size, size)
        if (alive) setColors(dominantColors(ctx.getImageData(0, 0, size, size).data, 3).map((c) => c.hex))
      } catch {
        if (alive) setColors([])
      }
    }
    img.src = url
    return () => {
      alive = false
    }
  }, [url])
  return url ? colors : []
}

function Swatch({ hex, on, label, onPick }: { hex: string; on: boolean; label: string; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      aria-label={`${label} ${hex}`}
      title={hex}
      className={cn('grid size-8 place-items-center rounded-full border-2 transition-transform motion-safe:hover:scale-110', on ? 'border-foreground' : 'border-border')}
      style={{ background: hex }}
    >
      {on && <Check className="size-3.5 text-background mix-blend-difference" aria-hidden="true" />}
    </button>
  )
}

export interface BrandThemePickerProps {
  value: string
  onChange: (themeId: string) => void
  logoUrl?: string | null
  /** Colors suggested by the business archetype. */
  seeds?: string[]
  className?: string
}

/**
 * "Sua marca": one color generates a complete theme (light and dark) with guaranteed contrast.
 * In the ERP the brand is contained (accent + neutral family); the store uses it over its own style.
 */
export function BrandThemePicker({ value, onChange, logoUrl, seeds = [], className }: BrandThemePickerProps) {
  const id = useId()
  const current = parseBrandThemeId(value)
  const logoColors = useLogoColors(logoUrl)
  const [seed, setSeed] = useState(current?.seed ?? seeds[0] ?? '#0e7a4f')
  const [neutral, setNeutral] = useState<RecipeNeutral>(current?.neutral ?? 'neutro')
  const active = current !== null
  const themeId = brandThemeId(seed, neutral)

  const pick = (nextSeed: string, nextNeutral = neutral) => {
    setSeed(nextSeed)
    setNeutral(nextNeutral)
    if (active) onChange(brandThemeId(nextSeed, nextNeutral))
  }

  const suggestions = [
    ...logoColors.map((hex) => ({ hex, label: 'Cor da logo' })),
    ...seeds.filter((s) => !logoColors.includes(s)).map((hex) => ({ hex, label: 'Combina com seu negócio' })),
  ].slice(0, 6)

  return (
    <section aria-labelledby={`${id}-t`} className={cn('flex flex-col gap-4 rounded-2xl border-2 bg-card p-4', active ? 'border-border-strong shadow-hard' : 'border-border', className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-start gap-2">
            <Palette className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <h3 id={`${id}-t`} className="font-semibold">
                Sua marca
              </h3>
              <p className="text-pretty text-sm leading-relaxed text-muted-foreground">Escolha a cor da sua marca e geramos o tema inteiro, claro e escuro, com contraste garantido.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-full border border-input bg-background py-1 pl-1 pr-3 text-sm">
              <input type="color" value={seed} onChange={(e) => pick(e.target.value)} className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Cor da marca" />
              <span className="tabular font-mono text-xs uppercase">{seed}</span>
            </label>
            {suggestions.map((s) => (
              <Swatch key={s.hex} hex={s.hex} label={s.label} on={s.hex.toLowerCase() === seed.toLowerCase()} onPick={() => pick(s.hex)} />
            ))}
          </div>
          {logoColors.length > 0 && <p className="text-xs text-muted-foreground">As primeiras cores vêm da sua logo.</p>}

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Tom dos fundos</span>
            <SegmentedControl size="sm" label="Tom dos fundos" value={neutral} onValueChange={(n) => pick(seed, n)} options={NEUTRALS} />
          </div>
        </div>

        <ThemeScope theme={themeId} mode="light" inert className="flex w-full flex-col gap-2 rounded-xl border border-border p-3 sm:w-48">
          <span className="font-display text-xl font-bold leading-none">Aa</span>
          <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5">
            <span className="size-2 rounded-full bg-primary" />
            <span className="h-1.5 flex-1 rounded-full bg-foreground/70" />
          </span>
          <span className="flex gap-1.5">
            <span className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">Vender</span>
            <span className="rounded-lg border border-input bg-card px-2 py-1 text-[11px]">Filtros</span>
          </span>
        </ThemeScope>
      </div>

      <button
        type="button"
        onClick={() => onChange(themeId)}
        aria-pressed={active && value === themeId}
        className={cn(
          'inline-flex items-center justify-center gap-2 self-start rounded-full border-2 border-border-strong px-4 py-2 text-sm font-semibold transition-colors',
          active ? 'bg-foreground text-background' : 'bg-primary text-primary-foreground',
        )}
      >
        {active && <Check className="size-4" aria-hidden="true" />}
        {active ? 'Usando sua marca' : 'Usar minha marca'}
      </button>
    </section>
  )
}
