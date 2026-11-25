export * from './motion'

/** Semantic tone vocabulary shared by badges, stat cards, toasts and charts. */
export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'simulation'

/** Data provenance — the brief requires real, simulated, forecast and estimate to never blend. */
export type Provenance = 'confirmed' | 'simulation' | 'estimate' | 'forecast' | 'pending' | 'unavailable'

export const TONE_CLASSES: Record<Tone, { text: string; soft: string; solid: string; dot: string }> = {
  neutral: { text: 'text-muted-foreground', soft: 'bg-muted text-foreground', solid: 'bg-foreground text-background', dot: 'bg-muted-foreground' },
  brand: { text: 'text-foreground', soft: 'bg-primary/25 text-foreground', solid: 'bg-primary text-primary-foreground', dot: 'bg-primary' },
  success: { text: 'text-success', soft: 'bg-success/12 text-success', solid: 'bg-success text-background', dot: 'bg-success' },
  warning: { text: 'text-warning', soft: 'bg-warning/14 text-warning', solid: 'bg-warning text-background', dot: 'bg-warning' },
  danger: { text: 'text-destructive', soft: 'bg-destructive/12 text-destructive', solid: 'bg-destructive text-background', dot: 'bg-destructive' },
  info: { text: 'text-info', soft: 'bg-info/12 text-info', solid: 'bg-info text-background', dot: 'bg-info' },
  simulation: { text: 'text-simulation', soft: 'bg-simulation/12 text-simulation', solid: 'bg-simulation text-background', dot: 'bg-simulation' },
}

export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'] as const
