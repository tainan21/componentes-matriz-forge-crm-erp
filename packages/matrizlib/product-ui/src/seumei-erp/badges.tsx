import { FlaskConical, Zap } from 'lucide-react'
import { Badge } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import type { Tone } from '@matriz/tokens'
import { StatusBadge } from '@matriz/ui'
import { CATEGORY_TINT } from './vocab'

/** Badge for any vocab map entry (`ORDER_STATUS[status]`, `PURCHASE_STATUS[...]`…). */
export function VocabBadge({ meta, pulse, className }: { meta: { label: string; tone: Tone }; pulse?: boolean; className?: string }) {
  return (
    <StatusBadge tone={meta.tone} pulse={pulse} className={className}>
      {meta.label}
    </StatusBadge>
  )
}

/** Simulated records are hatched + labeled everywhere, never blended with confirmed data. */
export function SimulationTag({ className, label = 'Simulação' }: { className?: string; label?: string }) {
  return (
    <Badge tone="simulation" icon={<FlaskConical aria-hidden="true" />} className={cn('bg-hatch', className)} title="Gerado em modo demonstração. Não é receita confirmada.">
      {label}
    </Badge>
  )
}

export function PriorityTag({ className }: { className?: string }) {
  return (
    <Badge tone="danger" variant="solid" icon={<Zap aria-hidden="true" />} className={className}>
      Prioridade
    </Badge>
  )
}

export function CategoryDot({ color, className }: { color: number; className?: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ backgroundColor: CATEGORY_TINT[color] ?? 'var(--muted-foreground)' }} aria-hidden="true" />
}
