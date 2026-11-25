'use client'

import { ArrowRight, Check, Clock } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn, MzLink } from '@matriz/react-utils'

/** Circular progress with the percentage in the middle (Início, setup, goals). */
export function ProgressRing({ value, size = 112, stroke = 10, label, children }: { value: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value))
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - pct) : c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children ?? <span className="tabular font-display text-2xl font-bold">{Math.round(pct * 100)}%</span>}</div>
    </div>
  )
}

/** Getting-started task row. Done tasks collapse into a quiet confirmed state. */
export function TaskRow({
  index,
  title,
  body,
  href,
  cta,
  minutes,
  done,
  highlight,
}: {
  index: number
  title: string
  body: string
  href: string
  cta: string
  minutes: number
  done: boolean
  highlight?: boolean
}) {
  return (
    <li
      className={cn(
        'group relative flex items-start gap-4 rounded-2xl border p-4 transition-[border-color,background-color,box-shadow]',
        done ? 'border-transparent bg-sunken/70' : highlight ? 'border-2 border-border-strong bg-card shadow-hard' : 'border-border bg-card hover:border-foreground/30',
      )}
    >
      <span
        className={cn(
          'tabular flex size-8 shrink-0 items-center justify-center rounded-full border-[1.5px] text-sm font-bold',
          done ? 'border-success bg-success text-background' : highlight ? 'border-border-strong bg-primary text-primary-foreground' : 'border-input text-muted-foreground',
        )}
      >
        {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : index}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={cn('font-medium leading-snug', done && 'text-muted-foreground line-through decoration-foreground/30')}>{title}</p>
        {!done && <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>}
        {done && <span className="sr-only">Concluída</span>}
      </div>
      {!done && (
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            <Clock className="size-3" aria-hidden="true" />~{minutes} min
          </span>
          <MzLink
            href={href}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors after:absolute after:inset-0 after:rounded-2xl',
              highlight ? 'bg-foreground text-background' : 'bg-muted text-foreground group-hover:bg-accent',
            )}
          >
            {cta}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </MzLink>
        </div>
      )}
    </li>
  )
}
