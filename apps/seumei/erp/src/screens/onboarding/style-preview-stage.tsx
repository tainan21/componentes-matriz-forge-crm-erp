'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { LayoutDashboard, Store } from 'lucide-react'
import { cn } from '@matriz/react-utils'
import type { Draft } from './draft'
import { StorefrontFacade } from './storefront-facade'

type View = 'dashboard' | 'store'

const VIEWS: { value: View; label: string; icon: typeof Store }[] = [
  { value: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { value: 'store', label: 'Loja', icon: Store },
]

/** Style step stage: a sample dashboard (default) to compare design systems, or the storefront facade. */
export function StylePreviewStage({ draft, compact }: { draft: Draft; compact: boolean }) {
  const [view, setView] = useState<View>('dashboard')
  const reduce = useReducedMotion()

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div role="radiogroup" aria-label="Prévia" className="mz-glow relative inline-flex gap-1 rounded-full border border-transparent bg-card p-1" data-glow="trace">
        {VIEWS.map(({ value, label, icon: Icon }) => {
          const on = view === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setView(value)}
              className={cn(
                'relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {on && <motion.span layoutId="style-stage-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ duration: reduce ? 0 : 0.3 }} />}
              <Icon className="relative size-3.5" aria-hidden="true" />
              <span className="relative">{label}</span>
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.3 }}
          className="w-full"
        >
          {view === 'dashboard' ? <DashboardSample name={draft.name} /> : <StorefrontFacade draft={draft} compact={compact} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const KPIS = [
  { label: 'Vendas hoje', value: 'R$ 1.284', delta: '+12%' },
  { label: 'Pedidos', value: '38', delta: '+5%' },
  { label: 'Ticket médio', value: 'R$ 33,80', delta: '+2%' },
  { label: 'A receber', value: 'R$ 4.920', delta: '-3%' },
]
const FILTERS = ['Hoje', '7 dias', '30 dias', 'Ano']
const BARS = [42, 64, 38, 72, 56, 88, 61]
const DAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const LINE = [30, 44, 38, 56, 50, 68, 62, 78]

function DashboardSample({ name }: { name: string }) {
  const [filter, setFilter] = useState(FILTERS[1])
  const points = LINE.map((v, i) => `${(i / (LINE.length - 1)) * 100},${100 - v}`).join(' ')

  return (
    <figure aria-label="Dashboard de exemplo com o design system escolhido" className="flex flex-col gap-4 rounded-[22px] border border-border bg-background p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">Olá, {name || 'sua empresa'}</span>
          <span className="font-display text-xl font-bold">Início</span>
        </div>
        <div className="flex gap-1 rounded-full border border-border bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {KPIS.map((k, i) => (
          <div
            key={k.label}
            className={cn('relative flex flex-col gap-1 rounded-xl border bg-card p-3', i === 0 ? 'mz-glow border-transparent' : 'border-border')}
            data-glow={i === 0 ? 'comet' : undefined}
          >
            <span className="text-xs text-muted-foreground">{k.label}</span>
            <span className="font-display text-lg font-bold tabular-nums">{k.value}</span>
            <span className={cn('text-xs font-semibold', k.delta.startsWith('-') ? 'text-destructive' : 'text-success')}>{k.delta}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <span className="text-sm font-semibold">Vendas da semana</span>
          <div className="flex h-32 items-end gap-2" aria-hidden="true">
            {BARS.map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <motion.span
                  initial={{ height: 0 }}
                  animate={{ height: `${h}%` }}
                  transition={{ delay: i * 0.05, duration: 0.5 }}
                  className={cn('w-full rounded-t-md', i === 5 ? 'bg-primary' : 'bg-primary/35')}
                />
                <span className="text-[10px] text-muted-foreground">{DAYS[i]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <span className="text-sm font-semibold">Faturamento</span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-32 w-full" aria-hidden="true">
            <polygon points={`0,100 ${points} 100,100`} className="fill-primary/15" />
            <polyline points={points} fill="none" className="stroke-primary" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <figcaption className="sr-only">Valores ilustrativos, só para comparar estilos.</figcaption>
    </figure>
  )
}
