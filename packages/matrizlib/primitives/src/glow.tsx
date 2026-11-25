import type { CSSProperties, HTMLAttributes } from 'react'
import { cn } from '@matriz/react-utils'

/** Stroke-only variants (no halo): safe for grids where many items are selected together. */
export type ShadowlessGlowVariant = 'line' | 'trace' | 'duo' | 'shimmer'
export type GlowVariant = 'theme' | 'aurora' | 'rainbow' | 'comet' | 'pulse' | 'mono' | ShadowlessGlowVariant
export type GlowTone = 'brand' | 'success' | 'warning' | 'danger' | 'info'

export const GLOW_VARIANTS: { id: GlowVariant; label: string; hint: string }[] = [
  { id: 'theme', label: 'Tema', hint: 'A luz original, na cor primária do sistema' },
  { id: 'aurora', label: 'Aurora', hint: 'Primária com as cores de apoio dos gráficos' },
  { id: 'rainbow', label: 'Espectro', hint: 'Todas as cores, para momentos de celebração' },
  { id: 'comet', label: 'Cometa', hint: 'Contorno discreto com um ponto de luz correndo' },
  { id: 'pulse', label: 'Pulso', hint: 'Sem giro: a borda respira. Bom para "ao vivo"' },
  { id: 'mono', label: 'Tinta', hint: 'Só tinta, para temas editoriais e monocromáticos' },
  { id: 'line', label: 'Linha', hint: 'Sem sombra: só o contorno girando. Padrão para seleções' },
  { id: 'trace', label: 'Rastro', hint: 'Sem sombra: contorno fixo com um traço de luz correndo' },
  { id: 'duo', label: 'Dueto', hint: 'Sem sombra: primária e destaque se alternando no contorno' },
  { id: 'shimmer', label: 'Brilho', hint: 'Sem sombra: contorno sólido com reflexos passando' },
]

export interface GlowFrameProps extends HTMLAttributes<HTMLDivElement> {
  variant?: GlowVariant
  tone?: GlowTone
  /** Off renders a plain wrapper, so a selection can toggle the light without remounting. */
  active?: boolean
  /** Seconds per lap (or per breath, for pulse). */
  speed?: number
  /** Border thickness in px. */
  width?: number
}

/**
 * GlowFrame — "borda viva": a light that travels around the border of whatever it wraps.
 * The CSS contract (`.mz-glow`) lives in @matriz/tokens/css/utilities and follows the theme.
 * Give it the same radius as its content (e.g. `rounded-2xl`).
 */
export function GlowFrame({ variant = 'theme', tone = 'brand', active = true, speed, width, className, style, children, ...props }: GlowFrameProps) {
  const vars = { ...(speed ? { '--glow-speed': `${speed}s` } : {}), ...(width ? { '--glow-width': `${width}px` } : {}) } as CSSProperties
  return (
    <div
      {...props}
      data-glow={active ? variant : undefined}
      data-glow-tone={active && tone !== 'brand' ? tone : undefined}
      style={{ ...vars, ...style }}
      className={cn('relative', active && 'mz-glow', className)}
    >
      {children}
    </div>
  )
}
