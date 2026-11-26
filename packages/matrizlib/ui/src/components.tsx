import { ArrowDownRight, ArrowUpRight, CircleDashed, CloudOff, FlaskConical, LineChart, Lock, Minus, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@matriz/primitives'
import { Voice } from '@matriz/themes'
import { cn } from '@matriz/react-utils'
import { TONE_CLASSES, type Provenance, type Tone } from '@matriz/tokens'

/* ---------- ProvenanceBadge ---------- */

const PROVENANCE: Record<Provenance, { label: string; tone: Tone; icon: ReactNode; hint: string }> = {
  confirmed: { label: 'Confirmado', tone: 'success', icon: <ShieldCheck aria-hidden="true" />, hint: 'Valor confirmado por registro real (pedido pago, recebimento, movimento).' },
  simulation: { label: 'Simulação', tone: 'simulation', icon: <FlaskConical aria-hidden="true" />, hint: 'Gerado em modo demonstração. Não representa pagamento capturado.' },
  estimate: { label: 'Estimativa', tone: 'warning', icon: <Sparkles aria-hidden="true" />, hint: 'Calculado a partir de custos e receitas cadastrados. Pode variar.' },
  forecast: { label: 'Previsão', tone: 'info', icon: <LineChart aria-hidden="true" />, hint: 'Projeção baseada no histórico recente. Não é saldo físico nem valor recebido.' },
  pending: { label: 'Pendente', tone: 'neutral', icon: <CircleDashed aria-hidden="true" />, hint: 'Aguardando confirmação.' },
  unavailable: { label: 'Indisponível', tone: 'neutral', icon: <Minus aria-hidden="true" />, hint: 'Sem fonte adequada para calcular este indicador.' },
}

export function ProvenanceBadge({ kind, className, compact }: { kind: Provenance; className?: string; compact?: boolean }) {
  const p = PROVENANCE[kind]
  return (
    <Badge tone={p.tone} icon={p.icon} title={p.hint} className={className}>
      {compact ? <span className="sr-only">{p.label}</span> : p.label}
    </Badge>
  )
}

export const provenanceHint = (kind: Provenance) => PROVENANCE[kind].hint

/* ---------- StatusBadge ---------- */

export function StatusBadge({ tone, children, pulse, className }: { tone: Tone; children: ReactNode; pulse?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium', TONE_CLASSES[tone].soft, className)}>
      <span className="relative flex size-1.5">
        {pulse && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', TONE_CLASSES[tone].dot)} />}
        <span className={cn('relative inline-flex size-1.5 rounded-full', TONE_CLASSES[tone].dot)} />
      </span>
      {children}
    </span>
  )
}

/* ---------- TrendDelta ---------- */

export function TrendDelta({ value, invert, suffix = '%', className }: { value: number | null; invert?: boolean; suffix?: string; className?: string }) {
  if (value === null || !Number.isFinite(value)) return <span className={cn('text-xs text-muted-foreground', className)}>sem base de comparação</span>
  const up = value > 0
  const flat = Math.abs(value) < 0.5
  const good = flat ? null : invert ? !up : up
  return (
    <span className={cn('tabular inline-flex items-center gap-0.5 text-xs font-medium', good === null ? 'text-muted-foreground' : good ? 'text-success' : 'text-destructive', className)}>
      {flat ? <Minus className="size-3.5" aria-hidden="true" /> : up ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />}
      {up && !flat ? '+' : ''}
      {value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
      {suffix}
      <span className="sr-only">{good === null ? ' estável' : good ? ' melhora' : ' piora'}</span>
    </span>
  )
}

/* ---------- StatCard ---------- */

export interface StatCardProps {
  label: string
  value: ReactNode
  /** Delta vs previous period; `null` renders "sem base de comparação". Omit to hide. */
  delta?: number | null
  invertDelta?: boolean
  deltaLabel?: string
  provenance?: Provenance
  icon?: ReactNode
  footer?: ReactNode
  /** Small chart (Sparkline) or meter. */
  visual?: ReactNode
  tone?: 'default' | 'attention' | 'ink'
  className?: string
  href?: string
}

/**
 * Responsive grid for a row of StatCards. Phones get two columns instead of a
 * tall single-column stack; with an odd count the first (lead) KPI spans the row.
 */
export function statGridClass(columns: 3 | 4 = 3) {
  return columns === 4
    ? 'grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4'
    : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:first-child:nth-last-child(odd)]:col-span-2'
}

export function StatCard({ label, value, delta, invertDelta, deltaLabel = 'vs. período anterior', provenance, icon, footer, visual, tone = 'default', className }: StatCardProps) {
  return (
    <div
      data-surface={tone === 'default' ? 'stat' : undefined}
      className={cn(
        '@container/stat relative flex min-w-0 flex-col gap-2.5 rounded-(--panel-radius) border p-3.5 sm:gap-3 sm:p-4',
        tone === 'default' && 'border-(length:--panel-border-width) border-(--panel-border) border-t-(length:--panel-rule-width) border-t-(--panel-rule) bg-(--panel-bg) shadow-(--panel-shadow)',
        tone === 'attention' && 'border-warning/40 bg-warning/6',
        tone === 'ink' && 'border-2 border-border-strong bg-primary text-primary-foreground shadow-hard',
        provenance === 'simulation' && 'bg-hatch',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex items-center gap-2 text-sm font-medium', tone === 'ink' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
          {icon && <span className={cn('flex size-7 items-center justify-center rounded-lg [&_svg]:size-4', tone === 'ink' ? 'bg-primary-foreground/10' : 'bg-muted text-foreground')}>{icon}</span>}
          {label}
        </span>
  {provenance && (tone === 'ink' ? (
  <ProvenanceBadge kind={provenance} compact />
  ) : (
  <>
  {/* Narrow cards (2-up on phones) keep the icon-only badge so the label isn't squeezed. */}
  <ProvenanceBadge kind={provenance} compact className="@[13rem]/stat:hidden" />
  <ProvenanceBadge kind={provenance} className="hidden @[13rem]/stat:inline-flex" />
  </>
  ))}
  </div>
  <div className="tabular font-display text-[1.375rem] font-bold leading-none tracking-tight @[13rem]/stat:text-[1.75rem]">{value}</div>
      {visual}
      {(delta !== undefined || footer) && (
        <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', tone === 'ink' ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
          {delta !== undefined && (
            <>
              {/* On the ink tone the red/green delta sits on the brand color: a light pill keeps it legible (AA). */}
              {tone === 'ink' ? (
                <span className="rounded-full bg-card px-1.5 py-0.5">
                  <TrendDelta value={delta} invert={invertDelta} />
                </span>
              ) : (
                <TrendDelta value={delta} invert={invertDelta} />
              )}
              {delta !== null && <span>{deltaLabel}</span>}
            </>
          )}
          {footer}
        </div>
      )}
    </div>
  )
}

/* ---------- EmptyState / SystemState ---------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondary,
  className,
  variant = 'first-use',
}: {
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  secondary?: ReactNode
  className?: string
  /** first-use invites to create; no-results suggests clearing filters. */
  variant?: 'first-use' | 'no-results'
}) {
  return (
    <div data-slot="empty" className={cn('flex flex-col items-center justify-center gap-3 rounded-2xl px-6 py-12 text-center', variant === 'first-use' ? 'border-2 border-dashed border-border bg-card/50' : '', className)}>
      {icon && <span className={cn('flex size-12 items-center justify-center rounded-2xl [&_svg]:size-5', variant === 'first-use' ? 'border-2 border-border-strong bg-primary text-primary-foreground shadow-hard' : 'bg-muted text-muted-foreground')}>{icon}</span>}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-display text-lg font-semibold tracking-tight">{title}</p>
        {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {(action || secondary) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondary}
        </div>
      )}
    </div>
  )
}

/** Distinct, never-confused states: no access ≠ no data ≠ technical failure ≠ offline. */
export function SystemState({ kind, title, description, action }: { kind: 'no-access' | 'error' | 'offline' | 'not-installed'; title?: string; description?: ReactNode; action?: ReactNode }) {
  const map = {
    'no-access': { icon: <Lock aria-hidden="true" />, title: 'Seu papel não permite esta área', description: 'Peça a quem administra a empresa para revisar suas capacidades. Nenhum dado foi exibido.' },
    error: { icon: <TriangleAlert aria-hidden="true" />, title: <Voice line="loadError" />, description: 'Falha técnica temporária. Seus dados não foram alterados. Tente novamente.' },
    offline: { icon: <CloudOff aria-hidden="true" />, title: 'Você está sem conexão', description: 'Mostrando a última leitura. Ações ficam pausadas até a conexão voltar.' },
    'not-installed': { icon: <CircleDashed aria-hidden="true" />, title: 'Módulo não ativado nesta empresa', description: 'Ative em Configurações → Módulos. Nada é apagado ao desativar.' },
  }[kind]
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-muted [&_svg]:size-5">{map.icon}</span>
      <p className="font-display text-lg font-semibold">{title ?? map.title}</p>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{description ?? map.description}</p>
      {action}
    </div>
  )
}

/* ---------- FeatureGate ---------- */

/**
 * Generic presentation gate. The app decides `allowed` (module, capability, permission);
 * the library only renders children or the fallback. It never knows business rules.
 *
 * @example
 * <FeatureGate allowed={experience.has('food.kitchen')} fallback={<SystemState kind="not-installed" />}>
 *   <KitchenBoard />
 * </FeatureGate>
 */
export function FeatureGate({ allowed, fallback = null, children }: { allowed: boolean; fallback?: ReactNode; children: ReactNode }) {
  return <>{allowed ? children : fallback}</>
}

/* ---------- Timeline ---------- */

export interface TimelineItem {
  id: string
  title: ReactNode
  time: ReactNode
  description?: ReactNode
  actor?: ReactNode
  tone?: Tone
  icon?: ReactNode
}

export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn('relative flex flex-col', className)}>
      {items.map((it, i) => (
        <li key={it.id} className="relative flex gap-3 pb-5 last:pb-0">
          {i < items.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-px bg-border" aria-hidden="true" />}
          <span className={cn('relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-card [&_svg]:size-3.5', TONE_CLASSES[it.tone ?? 'neutral'].soft)}>
            {it.icon ?? <span className={cn('size-2 rounded-full', TONE_CLASSES[it.tone ?? 'neutral'].dot)} />}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="text-sm font-medium">{it.title}</p>
              <span className="tabular text-xs text-muted-foreground">{it.time}</span>
            </div>
            {it.description && <p className="text-sm leading-relaxed text-muted-foreground">{it.description}</p>}
            {it.actor && <p className="text-xs text-muted-foreground">{it.actor}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

/* ---------- DataList (compact key/value rows) ---------- */

export function DataList({ items, className }: { items: { id: string; label: ReactNode; value: ReactNode; meta?: ReactNode; leading?: ReactNode }[]; className?: string }) {
  return (
    <ul className={cn('flex flex-col divide-y divide-border', className)}>
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-3 py-2.5">
          {it.leading}
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{it.label}</span>
            {it.meta && <span className="truncate text-xs text-muted-foreground">{it.meta}</span>}
          </div>
          <span className="tabular shrink-0 text-sm font-medium">{it.value}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- StockMeter ---------- */

/** Level vs. minimum. The minimum marker makes "below limit" readable without color. */
export function StockMeter({ value, min, max, label, className }: { value: number; min: number; max: number; label: string; className?: string }) {
  const cap = Math.max(max, min * 2, value, 1)
  const pct = Math.max(0, Math.min(100, (value / cap) * 100))
  const minPct = Math.min(100, (min / cap) * 100)
  const tone = value <= 0 ? 'danger' : value < min ? 'warning' : 'success'
  return (
    <div className={cn('relative h-2 w-full rounded-full bg-muted', className)} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={cap}>
      <div className={cn('h-full rounded-full', TONE_CLASSES[tone].dot)} style={{ width: `${pct}%` }} />
      <span className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground/70" style={{ left: `${minPct}%` }} aria-hidden="true" title="Limite mínimo" />
    </div>
  )
}

/* ---------- KeyboardShortcut list ---------- */

export function ShortcutList({ items }: { items: { keys: string[]; label: string }[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
      {items.map((s) => (
        <li key={s.label} className="flex items-center justify-between gap-4 text-sm">
          <span>{s.label}</span>
          <span className="flex gap-1">
            {s.keys.map((k) => (
              <kbd key={k} className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-muted px-1.5 text-xs font-medium">
                {k}
              </kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
  )
}
