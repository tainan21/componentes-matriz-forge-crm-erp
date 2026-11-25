'use client'

import { Check, LineChart, type LucideIcon, Package, ShoppingCart, Store, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo } from 'react'
import type { Priority } from '@/domain/onboarding/contracts'
import { cn } from '@matriz/react-utils'
import type { Draft } from './draft'

type Variant = 'compact' | 'medium' | 'wide'

const WIDTH: Record<Variant, number> = { compact: 320, medium: 400, wide: 480 }
const CHAR_W = 0.56
const MAX_FONT = 30
const MIN_FONT = 14

const AREAS: { id: Priority; label: string; icon: LucideIcon }[] = [
  { id: 'SALES', label: 'Vendas', icon: ShoppingCart },
  { id: 'MONEY', label: 'Financeiro', icon: LineChart },
  { id: 'STOCK', label: 'Estoque', icon: Package },
  { id: 'CUSTOMERS', label: 'Clientes', icon: Users },
]

function pickVariant(length: number, compact: boolean): Variant {
  const v: Variant = length <= 12 ? 'compact' : length <= 26 ? 'medium' : 'wide'
  return compact && v === 'wide' ? 'medium' : v
}

/** Splits into `n` balanced lines without cutting words; only words longer than a line are hard-split. */
function splitLines(text: string, n: number, maxChars: number): string[] {
  const words = text.split(/\s+/).flatMap((w) => (w.length <= maxChars ? [w] : w.match(new RegExp(`.{1,${maxChars}}`, 'g')) ?? [w]))
  const target = Math.ceil(text.length / n)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (cur && (next.length > maxChars || (next.length > target && lines.length < n - 1))) {
      lines.push(cur)
      cur = w
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

/** Gradually: bigger type on one line, then more lines, then smaller type. Never ellipsis. */
function fitSign(text: string, avail: number) {
  for (let n = 1; n <= 4; n++) {
    const maxChars = Math.max(4, Math.floor(avail / (CHAR_W * (n === 1 ? MIN_FONT + 4 : MIN_FONT))))
    const lines = splitLines(text, n, maxChars)
    const longest = Math.max(...lines.map((l) => l.length))
    const font = Math.min(MAX_FONT - (n - 1) * 3, avail / (longest * CHAR_W))
    if (font >= MIN_FONT + (n === 1 ? 4 : 0) || n === 4) return { lines, font: Math.max(font, 11) }
  }
  return { lines: [text], font: MIN_FONT }
}

export function StorefrontFacade({ draft, compact = false }: { draft: Pick<Draft, 'name' | 'logo' | 'priorities'>; compact?: boolean }) {
  const name = draft.name.trim()
  const label = name || 'Sua empresa'
  const variant = pickVariant(label.length, compact)
  const W = WIDTH[variant]
  const signX = 22
  const signW = W - 44
  const pad = 18
  const iconSize = 34
  const avail = signW - pad * 2 - iconSize - 12
  const { lines, font } = useMemo(() => fitSign(label, avail), [label, avail])
  const lineH = font * 1.12
  const signH = Math.max(64, lines.length * lineH + 30)
  const signY = 16

  const roofY = signY + signH - 8
  const awningY = roofY + 22
  const bodyY = awningY + 30
  const groundY = bodyY + 170
  const H = groundY + 14
  const bodyX = 36
  const bodyW = W - 72
  const scallops = Math.round(bodyW / 44)
  const sw = bodyW / scallops
  const doorW = Math.min(78, bodyW * 0.28)
  const windowX = bodyX + doorW + 46
  const windowW = bodyX + bodyW - 22 - windowX
  const textX = signX + pad + iconSize + 12
  const textY = signY + signH / 2 - ((lines.length - 1) * lineH) / 2

  const chosen = new Set(draft.priorities)

  return (
    <div className={cn('flex w-full items-end gap-4', compact ? 'flex-col items-stretch' : 'flex-col sm:flex-row')}>
      <motion.svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Fachada da loja: ${label}${draft.logo ? ', com logo' : ''}`}
        className="h-auto w-full min-w-0 flex-1 drop-shadow-sm"
        initial={false}
        animate={{ opacity: 1 }}
        preserveAspectRatio="xMidYMax meet"
        style={{ maxHeight: compact ? 260 : 420 }}
      >
        <ellipse cx={W / 2} cy={groundY + 4} rx={W / 2 - 6} ry={10} className="fill-primary/10" />

        <rect x={bodyX} y={bodyY - 4} width={bodyW} height={groundY - bodyY + 4} rx={6} className="fill-card stroke-border" strokeWidth={1.5} />
        <rect x={bodyX + bodyW - 16} y={bodyY} width={16} height={groundY - bodyY} className="fill-muted" />

        <rect x={bodyX - 12} y={roofY} width={bodyW + 24} height={26} rx={8} className="fill-primary" />
        <g>
          {Array.from({ length: scallops }, (_, i) => (
            <path
              key={i}
              d={`M${bodyX + i * sw} ${awningY}h${sw}v18a${sw / 2} ${sw / 2.6} 0 0 1 -${sw} 0z`}
              className={i % 2 ? 'fill-card' : 'fill-primary'}
              stroke="currentColor"
              strokeOpacity={0.06}
            />
          ))}
        </g>

        <rect x={bodyX + 18} y={bodyY + 26} width={doorW} height={groundY - bodyY - 26} rx={8} className="fill-primary" />
        <rect x={bodyX + 28} y={bodyY + 36} width={doorW - 20} height={58} rx={5} className="fill-primary-foreground/25" />
        <circle cx={bodyX + 18 + doorW - 12} cy={bodyY + 110} r={3} className="fill-primary-foreground" />

        {windowW > 40 && (
          <g>
            <rect x={windowX} y={bodyY + 26} width={windowW} height={92} rx={6} className="fill-primary" />
            <rect x={windowX + 6} y={bodyY + 32} width={windowW - 12} height={80} rx={3} className="fill-primary/15" />
            <line x1={windowX + windowW / 2} y1={bodyY + 32} x2={windowX + windowW / 2} y2={bodyY + 112} className="stroke-primary" strokeWidth={4} />
            <rect x={windowX - 4} y={bodyY + 118} width={windowW + 8} height={7} rx={3} className="fill-primary" />
          </g>
        )}

        <g>
          <path d={`M${bodyX - 22} ${groundY}h34l-5 -34h-24z`} className="fill-secondary" />
          <path d={`M${bodyX - 5} ${groundY - 34}c-14 -10 -20 -30 -8 -46c6 14 10 28 8 46z`} className="fill-primary" />
          <path d={`M${bodyX - 5} ${groundY - 34}c10 -14 26 -18 34 -10c-12 6 -22 10 -34 10z`} className="fill-primary/70" />
          <path d={`M${bodyX - 5} ${groundY - 34}c-12 -4 -28 0 -32 10c12 0 22 -4 32 -10z`} className="fill-primary/80" />
        </g>

        <motion.g key={variant} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }}>
          <rect x={signX} y={signY} width={signW} height={signH} rx={14} className="fill-primary" />
          <rect x={signX + 6} y={signY + 6} width={signW - 12} height={signH - 12} rx={10} className="fill-card" />
          {draft.logo ? (
            <image href={draft.logo.url} x={signX + pad} y={signY + signH / 2 - iconSize / 2} width={iconSize} height={iconSize} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <Store x={signX + pad} y={signY + signH / 2 - iconSize / 2} width={iconSize} height={iconSize} className="text-primary" strokeWidth={1.75} aria-hidden="true" />
          )}
          <text
            x={textX}
            y={textY}
            dominantBaseline="central"
            className={cn('font-display font-bold', name ? 'fill-foreground' : 'fill-muted-foreground')}
            style={{ fontSize: font, letterSpacing: '-0.01em' }}
          >
            {lines.map((l, i) => (
              <tspan key={`${i}-${l}`} x={textX} dy={i === 0 ? 0 : lineH}>
                {l}
              </tspan>
            ))}
          </text>
        </motion.g>
      </motion.svg>

      <ul aria-label="Áreas em foco" className={cn('flex shrink-0 gap-1 rounded-2xl border border-border bg-card p-3 shadow-sm', compact ? 'flex-row flex-wrap' : 'flex-row flex-wrap sm:mb-10 sm:flex-col')}>
        {AREAS.map(({ id, label: l, icon: Icon }) => {
          const on = chosen.has(id)
          return (
            <li key={id} className={cn('flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors', !on && 'text-muted-foreground')}>
              <span className={cn('grid size-5 place-items-center rounded-full transition-colors', on ? 'bg-primary text-primary-foreground' : 'bg-muted')} aria-hidden="true">
                {on && <Check className="size-3" strokeWidth={3} />}
              </span>
              <Icon className="size-4" aria-hidden="true" />
              {l}
              <span className="sr-only">{on ? ' (selecionado)' : ' (não selecionado)'}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
