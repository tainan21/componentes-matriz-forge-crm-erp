'use client'

import { Fragment, type ReactNode, useId, useMemo, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { CHART_COLORS } from '@matriz/tokens'

/**
 * Lightweight SVG charts (no runtime dependency).
 * Every chart: role="img" + aria-label, a visually hidden data table, legend with units,
 * and an explicit empty state. Values are formatted by the consumer (currency, units).
 */

export interface Series {
  id: string
  label: string
  values: number[]
  color?: string
  /** Dashed line — use for previous period, forecast or estimate. */
  dashed?: boolean
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(v))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

function ChartEmpty({ height, children }: { height: number; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground" style={{ height }}>
      {children ?? 'Sem dados no período.'}
    </div>
  )
}

/**
 * Tables ignore `width: 1px`, so `sr-only` on the table itself let 30/90-row tables widen the page
 * (Relatórios hit 1372px on a phone). The wrapper div is what gets clipped.
 */
function SrOnly({ children }: { children: ReactNode }) {
  return <div className="sr-only">{children}</div>
}

function HiddenTable({ labels, series, format }: { labels: string[]; series: Series[]; format: (n: number) => string }) {
  return (
    <SrOnly>
    <table>
      <thead>
        <tr>
          <th scope="col">Período</th>
          {series.map((s) => (
            <th key={s.id} scope="col">
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {labels.map((l, i) => (
          <tr key={l + i}>
            <th scope="row">{l}</th>
            {series.map((s) => (
              <td key={s.id}>{Number.isFinite(s.values[i]) ? format(s.values[i]) : "—"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </SrOnly>
  )
}

export function ChartLegend({ items, className }: { items: { label: string; color: string; dashed?: boolean; value?: string }[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-full"
            style={i.dashed ? { backgroundImage: `repeating-linear-gradient(90deg, ${i.color} 0 4px, transparent 4px 7px)` } : { backgroundColor: i.color }}
            aria-hidden="true"
          />
          {i.label}
          {i.value && <span className="tabular font-medium text-foreground">{i.value}</span>}
        </li>
      ))}
    </ul>
  )
}

export function AreaChart({
  labels,
  series,
  height = 220,
  format = (n) => String(n),
  ariaLabel,
  className,
  emptyMessage,
}: {
  labels: string[]
  series: Series[]
  height?: number
  format?: (n: number) => string
  ariaLabel: string
  className?: string
  emptyMessage?: ReactNode
}) {
  const gid = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const W = 640
  const H = height
  const pad = { t: 12, b: 24, l: 0, r: 0 }
  const finite = useMemo(() => series.flatMap((s) => s.values.filter(Number.isFinite)), [series])
  const max = useMemo(() => niceMax(Math.max(0, ...finite)), [finite])
  // Negative values (e.g. cash balance) get a symmetric nice floor and a zero line.
  const min = useMemo(() => {
    const lo = Math.min(0, ...finite)
    return lo < 0 ? -niceMax(-lo) : 0
  }, [finite])
  const n = labels.length
  if (n === 0 || !finite.some((v) => v !== 0)) return <ChartEmpty height={height}>{emptyMessage}</ChartEmpty>

  const x = (i: number) => (n === 1 ? W / 2 : pad.l + (i * (W - pad.l - pad.r)) / (n - 1))
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b)
  const base = y(Math.max(min, 0))
  /** Contiguous runs of finite values; NaN/Infinity create gaps (e.g. past vs. projected). */
  const segments = (vals: number[]) => {
    const out: { i: number; v: number }[][] = []
    let cur: { i: number; v: number }[] = []
    vals.forEach((v, i) => {
      if (Number.isFinite(v)) cur.push({ i, v })
      else if (cur.length) {
        out.push(cur)
        cur = []
      }
    })
    if (cur.length) out.push(cur)
    return out
  }
  const line = (vals: number[]) => segments(vals).map((seg) => seg.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')).join(' ')
  const area = (vals: number[]) =>
    segments(vals)
      .map((seg) => `${seg.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')} L${x(seg[seg.length - 1].i).toFixed(1)},${base.toFixed(1)} L${x(seg[0].i).toFixed(1)},${base.toFixed(1)} Z`)
      .join(' ')
  const tickEvery = Math.max(1, Math.ceil(n / 7))

  return (
    <div className={cn('relative w-full', className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        data-slot="chart"
        className="block w-full overflow-visible"
        style={{ height }}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const rel = (e.clientX - r.left) / r.width
          setHover(Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1)))))
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          {series.map((s, si) => (
            <linearGradient key={s.id} id={`${gid}-${si}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color ?? CHART_COLORS[si % 5]} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color ?? CHART_COLORS[si % 5]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="var(--border)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
        ))}
        {min < 0 && <line x1={0} x2={W} y1={base} y2={base} stroke="var(--muted-foreground)" strokeOpacity={0.5} vectorEffect="non-scaling-stroke" />}
        {series.map((s, si) => {
          const color = s.color ?? CHART_COLORS[si % 5]
          return (
            <g key={s.id}>
              {!s.dashed && <path d={area(s.values)} fill={`url(#${gid}-${si})`} />}
              <path
                d={line(s.values)}
                fill="none"
                stroke={color}
                style={{ strokeWidth: s.dashed ? 'calc(var(--chart-stroke) * 0.67)' : 'var(--chart-stroke)' }}
                strokeDasharray={s.dashed ? '5 5' : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--foreground)" strokeOpacity={0.35} vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* Only the ticks are rendered, each placed at its point. Rendering every label (invisible) made 30/90-day charts wider than a phone. */}
      <div className="pointer-events-none relative mt-1 h-4 text-[11px] text-muted-foreground" aria-hidden="true">
        {labels.map((l, i) => {
          if (i % tickEvery !== 0 && i !== n - 1) return null
          // The last label replaces a tick that would sit too close to it.
          if (i !== n - 1 && n - 1 - i < tickEvery) return null
          const pct = n === 1 ? 50 : (i / (n - 1)) * 100
          return (
            <span key={l + i} className={cn('tabular absolute top-0 whitespace-nowrap', i === 0 ? 'translate-x-0' : i === n - 1 ? '-translate-x-full' : '-translate-x-1/2')} style={{ left: `${pct}%` }}>
              {l}
            </span>
          )
        })}
      </div>
      {hover !== null && (
        <div
          className={cn(
            'pointer-events-none absolute top-0 z-10 min-w-36 rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-elev-3',
            hover / Math.max(1, n - 1) < 0.2 ? 'translate-x-0' : hover / Math.max(1, n - 1) > 0.8 ? '-translate-x-full' : '-translate-x-1/2',
          )}
          style={{ left: `${(hover / Math.max(1, n - 1)) * 100}%` }}
          aria-hidden="true"
        >
          <p className="mb-1 font-semibold">{labels[hover]}</p>
          {series.filter((s) => Number.isFinite(s.values[hover])).map((s, si) => (
            <p key={s.id} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: s.color ?? CHART_COLORS[si % 5] }} />
                {s.label}
              </span>
              <span className="tabular font-medium">{format(s.values[hover] ?? 0)}</span>
            </p>
          ))}
        </div>
      )}
      <HiddenTable labels={labels} series={series} format={format} />
    </div>
  )
}

export function BarChart({
  labels,
  series,
  height = 200,
  format = (n) => String(n),
  ariaLabel,
  stacked = false,
  className,
}: {
  labels: string[]
  series: Series[]
  height?: number
  format?: (n: number) => string
  ariaLabel: string
  stacked?: boolean
  className?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const n = labels.length
  const sums = labels.map((_, i) => series.reduce((a, s) => a + (s.values[i] ?? 0), 0))
  const max = niceMax(stacked ? Math.max(0, ...sums) : Math.max(0, ...series.flatMap((s) => s.values)))
  if (n === 0 || sums.every((v) => v === 0)) return <ChartEmpty height={height} />
  const tickEvery = Math.max(1, Math.ceil(n / 8))
  return (
    <div className={cn('relative w-full', className)}>
      <div role="img" aria-label={ariaLabel} className="flex items-end gap-[3%] border-b border-border" style={{ height }} onPointerLeave={() => setHover(null)}>
        {labels.map((l, i) => (
          <div key={l + i} className="relative flex h-full flex-1 items-end justify-center gap-0.5" onPointerEnter={() => setHover(i)}>
            {stacked ? (
              <div className="flex w-full max-w-10 flex-col-reverse overflow-hidden rounded-t-(--chart-radius)" style={{ height: `${(sums[i] / max) * 100}%` }}>
                {series.map((s, si) => (
                  <div key={s.id} style={{ height: `${sums[i] ? ((s.values[i] ?? 0) / sums[i]) * 100 : 0}%`, backgroundColor: s.color ?? CHART_COLORS[si % 5] }} />
                ))}
              </div>
            ) : (
              series.map((s, si) => (
                <div
                  key={s.id}
                  className={cn('w-full max-w-8 rounded-t-(--chart-radius) transition-opacity', hover !== null && hover !== i && 'opacity-50', s.dashed && 'bg-hatch')}
                  style={{ height: `${((s.values[i] ?? 0) / max) * 100}%`, backgroundColor: s.dashed ? undefined : (s.color ?? CHART_COLORS[si % 5]), color: s.color ?? CHART_COLORS[si % 5], border: s.dashed ? '1.5px dashed currentColor' : undefined }}
                />
              ))
            )}
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-2 min-w-32 rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-elev-3" aria-hidden="true">
                <p className="mb-1 font-semibold">{l}</p>
                {series.map((s, si) => (
                  <p key={s.id} className="flex justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="size-2 rounded-full" style={{ backgroundColor: s.color ?? CHART_COLORS[si % 5] }} />
                      {s.label}
                    </span>
                    <span className="tabular font-medium">{format(s.values[i] ?? 0)}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[3%] text-[11px] text-muted-foreground" aria-hidden="true">
        {labels.map((l, i) => (
          <span key={l + i} className={cn('tabular flex-1 truncate text-center', i % tickEvery !== 0 && 'invisible')}>
            {l}
          </span>
        ))}
      </div>
      <HiddenTable labels={labels} series={series} format={format} />
    </div>
  )
}

/** Ranked horizontal bars with labels — "mais vendidos", "categorias", "canais". */
export function RankedBars({
  items,
  format = (n) => String(n),
  ariaLabel,
  color = 'var(--chart-1)',
  max: forcedMax,
}: {
  items: { id: string; label: ReactNode; value: number; sublabel?: ReactNode }[]
  format?: (n: number) => string
  ariaLabel: string
  color?: string
  max?: number
}) {
  const max = forcedMax ?? Math.max(1, ...items.map((i) => i.value))
  if (items.length === 0) return <ChartEmpty height={120} />
  return (
    // Container query: the sublabel shows only when the card (not the viewport) has room for it.
    <ol className="@container flex flex-col gap-2.5" aria-label={ariaLabel}>
      {items.map((it, idx) => (
        <li key={it.id} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <span className="tabular w-4 shrink-0 text-xs text-muted-foreground">{idx + 1}</span>
              <span className="min-w-0 truncate font-medium">{it.label}</span>
              {it.sublabel && <span className="hidden shrink-0 text-xs text-muted-foreground @sm:inline">{it.sublabel}</span>}
            </span>
            <span className="tabular shrink-0 font-medium">{format(it.value)}</span>
          </div>
          <div className="ml-6 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${(it.value / max) * 100}%`, backgroundColor: color }} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export function DonutChart({
  segments,
  size = 148,
  thickness = 18,
  center,
  ariaLabel,
  format = (n) => String(n),
}: {
  segments: { id: string; label: string; value: number; color?: string }[]
  size?: number
  thickness?: number
  center?: ReactNode
  ariaLabel: string
  format?: (n: number) => string
}) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  if (total === 0) return <ChartEmpty height={size} />
  const lengths = segments.map((s) => (s.value / total) * c)
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0))
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={ariaLabel} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={thickness} />
          {segments.map((s, i) => {
            const len = lengths[i]
            const offset = offsets[i]
            return (
              <circle
                key={s.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color ?? CHART_COLORS[i % 5]}
                strokeWidth={thickness}
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={-offset}
              />
            )
          })}
        </svg>
        {center && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>}
      </div>
      {/* basis-40: when the card is narrow the legend wraps below the ring instead of squeezing the names to nothing. */}
      <ul className="flex min-w-0 flex-1 basis-40 flex-col gap-2 text-sm">
        {segments.map((s, i) => (
          <li key={s.id} className="flex flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color ?? CHART_COLORS[i % 5] }} aria-hidden="true" />
              <span className="min-w-0 truncate font-medium">{s.label}</span>
            </span>
            <span className="tabular pl-[18px] text-xs text-muted-foreground">
              {format(s.value)} · {Math.round((s.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Sparkline({ values, color = 'var(--chart-1)', height = 32, className, ariaLabel }: { values: number[]; color?: string; height?: number; className?: string; ariaLabel?: string }) {
  const W = 100
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  if (values.length < 2) return null
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${height - ((v - min) / (max - min || 1)) * (height - 4) - 2}`)
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className={cn('block w-full', className)} style={{ height }} role={ariaLabel ? 'img' : undefined} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true}>
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** Day × hour intensity grid (e.g. "when do we sell"). Accessible via a hidden table. */
export function Heatmap({
  rows,
  cols,
  values,
  format = (n) => String(n),
  ariaLabel,
  color = 'var(--chart-1)',
}: {
  rows: string[]
  cols: string[]
  /** values[row][col] */
  values: number[][]
  format?: (n: number) => string
  ariaLabel: string
  color?: string
}) {
  const max = Math.max(1, ...values.flat())
  if (!values.flat().some((v) => v > 0)) return <ChartEmpty height={160} />
  return (
    <div className="w-full overflow-x-auto scrollbar-thin">
      <div role="img" aria-label={ariaLabel} className="grid min-w-[36rem] gap-1" style={{ gridTemplateColumns: `3rem repeat(${cols.length}, minmax(0, 1fr))` }}>
        <span aria-hidden="true" />
        {cols.map((c) => (
          <span key={c} className="tabular text-center text-[10px] text-muted-foreground" aria-hidden="true">
            {c}
          </span>
        ))}
        {rows.map((r, ri) => (
          <Fragment key={r}>
            <span className="self-center text-xs text-muted-foreground" aria-hidden="true">
              {r}
            </span>
            {cols.map((c, ci) => {
              const v = values[ri]?.[ci] ?? 0
              return (
                <span
                  key={c}
                  title={`${r} ${c}: ${format(v)}`}
                  className="aspect-square rounded-(--radius-swatch) border border-border/60"
                  style={{ backgroundColor: v ? `color-mix(in oklab, ${color} ${Math.round(12 + (v / max) * 88)}%, transparent)` : undefined }}
                  aria-hidden="true"
                />
              )
            })}
          </Fragment>
        ))}
      </div>
      <SrOnly>
      <table>
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            {cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={r}>
              <th scope="row">{r}</th>
              {cols.map((c, ci) => (
                <td key={c}>{format(values[ri]?.[ci] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </SrOnly>
    </div>
  )
}
