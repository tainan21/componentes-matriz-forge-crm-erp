'use client'

import { useId, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@matriz/react-utils'

type Pt = [number, number]

function smoothPath(pts: Pt[]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`
  }
  return d
}

const W = 320
const H = 140
const PAD = { t: 12, r: 8, b: 22, l: 8 }

/** Smooth area chart with gradient fill, guide lines, a previous-period ghost line and a hover readout. */
export function AreaChart({
  data,
  previous,
  labels,
  format = (v) => String(v),
}: {
  data: number[]
  previous?: number[]
  labels: string[]
  format?: (v: number) => string
}) {
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...data, ...(previous ?? [])) * 1.15
  const x = (i: number) => PAD.l + (i / (data.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b)
  const pts = data.map((v, i) => [x(i), y(v)] as Pt)
  const line = smoothPath(pts)
  const area = `${line} L${x(data.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`
  const ghost = previous ? smoothPath(previous.map((v, i) => [x(i), y(v)] as Pt)) : null
  const active = hover ?? data.length - 1

  return (
    <div className="relative">
      <div className="pointer-events-none absolute right-0 top-0 flex flex-col items-end">
        <span className="font-display text-sm font-bold tabular-nums">{format(data[active])}</span>
        <span className="text-[10px] text-muted-foreground">{labels[active]}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-36 w-full overflow-visible text-primary"
        role="img"
        aria-label="Gráfico de área com valores ilustrativos"
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={PAD.l} x2={W - PAD.r} y1={PAD.t + g * (H - PAD.t - PAD.b)} y2={PAD.t + g * (H - PAD.t - PAD.b)} className="stroke-border" strokeDasharray="3 4" />
        ))}
        {ghost && <path d={ghost} fill="none" className="stroke-muted-foreground/40" strokeWidth="1.5" strokeDasharray="4 4" />}
        <motion.path d={area} fill={`url(#area-${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.6 }} />
        <motion.path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduce ? 0 : 0.9, ease: 'easeOut' }}
        />
        <line x1={pts[active][0]} x2={pts[active][0]} y1={PAD.t} y2={H - PAD.b} className="stroke-primary/30" />
        <circle cx={pts[active][0]} cy={pts[active][1]} r="7" className="fill-primary/20" />
        <circle cx={pts[active][0]} cy={pts[active][1]} r="3.5" className="fill-primary stroke-card" strokeWidth="2" />
        {labels.map((l, i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className={cn('fill-muted-foreground text-[9px]', i === active && 'fill-foreground font-semibold')}>
            {l}
          </text>
        ))}
        {pts.map(([px], i) => (
          <rect key={i} x={px - (W / data.length) / 2} y={0} width={W / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
    </div>
  )
}

/** Rounded bars with a faint previous-period bar behind each one; the best day is highlighted. */
export function BarChart({ data, previous, labels }: { data: number[]; previous?: number[]; labels: string[] }) {
  const reduce = useReducedMotion()
  const max = Math.max(...data, ...(previous ?? [])) * 1.1
  const best = data.indexOf(Math.max(...data))
  return (
    <div className="flex h-36 items-end gap-2" role="img" aria-label="Gráfico de barras com valores ilustrativos">
      {data.map((v, i) => (
        <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <div className="relative flex h-full w-full items-end justify-center">
            {previous && <span className="absolute bottom-0 w-full rounded-md bg-muted" style={{ height: `${(previous[i] / max) * 100}%` }} />}
            <motion.span
              initial={{ height: reduce ? `${(v / max) * 100}%` : 0 }}
              animate={{ height: `${(v / max) * 100}%` }}
              transition={{ delay: reduce ? 0 : i * 0.05, duration: reduce ? 0 : 0.55, ease: 'easeOut' }}
              className={cn(
                'relative w-3/5 rounded-md transition-colors',
                i === best ? 'bg-primary shadow-[0_0_18px_-2px] shadow-primary/60' : 'bg-primary/45 group-hover:bg-primary/70',
              )}
            />
          </div>
          <span className={cn('text-[10px]', i === best ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{labels[i]}</span>
        </div>
      ))}
    </div>
  )
}

/** Donut with a centered total and a legend; slices use the primary tint at decreasing strength. */
export function DonutChart({ slices, center, caption }: { slices: { label: string; value: number }[]; center: string; caption: string }) {
  const reduce = useReducedMotion()
  const total = slices.reduce((s, x) => s + x.value, 0)
  const r = 38
  const c = 2 * Math.PI * r
  const tones = ['text-primary', 'text-primary/65', 'text-primary/40', 'text-muted-foreground/40']
  let offset = 0
  return (
    <div className="flex items-center gap-4">
      <div className="relative size-28 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={caption}>
          <circle cx="50" cy="50" r={r} fill="none" className="stroke-muted" strokeWidth="12" />
          {slices.map((s, i) => {
            const len = (s.value / total) * c
            const el = (
              <motion.circle
                key={s.label}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="currentColor"
                className={tones[i % tones.length]}
                strokeWidth="12"
                strokeDasharray={`${Math.max(len - 2, 0)} ${c}`}
                strokeDashoffset={-offset}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduce ? 0 : i * 0.12, duration: reduce ? 0 : 0.4 }}
              />
            )
            offset += len
            return el
          })}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-base font-bold tabular-nums">{center}</span>
          <span className="text-[10px] text-muted-foreground">{caption}</span>
        </span>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-2">
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2 text-xs">
            <span className={cn('size-2.5 shrink-0 rounded-full bg-current', tones[i % tones.length])} aria-hidden="true" />
            <span className="truncate text-muted-foreground">{s.label}</span>
            <span className="ml-auto font-semibold tabular-nums">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Tiny trend line for KPI cards. */
export function Sparkline({ data, negative }: { data: number[]; negative?: boolean }) {
  const max = Math.max(...data)
  const min = Math.min(...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * 60, 20 - ((v - min) / (max - min || 1)) * 18 - 1] as Pt)
  return (
    <svg viewBox="0 0 60 20" className={cn('h-5 w-16', negative ? 'text-destructive' : 'text-success')} aria-hidden="true">
      <path d={smoothPath(pts)} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

/** Horizontal progress meter. */
export function Meter({ value, tone = 'primary' }: { value: number; tone?: 'primary' | 'destructive' | 'success' }) {
  const reduce = useReducedMotion()
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <motion.span
        className={cn('block h-full rounded-full', tone === 'primary' ? 'bg-primary' : tone === 'success' ? 'bg-success' : 'bg-destructive')}
        initial={{ width: reduce ? `${value}%` : 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: reduce ? 0 : 0.6, ease: 'easeOut' }}
      />
    </span>
  )
}
