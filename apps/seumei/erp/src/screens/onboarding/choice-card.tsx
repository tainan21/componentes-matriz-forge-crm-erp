'use client'

import { Check, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { EASE } from '@matriz/tokens'
import { cn } from '@matriz/react-utils'

const SELECT_SPRING = { type: 'spring', stiffness: 520, damping: 30 } as const

export interface ChoiceCardProps {
  type: 'radio' | 'checkbox'
  name: string
  value: string
  checked: boolean
  onChange: () => void
  label: string
  hint?: string
  icon?: LucideIcon
  /** Custom thumbnail above the label (theme/template previews). */
  visual?: ReactNode
  badge?: ReactNode
  /** Extra content under the hint (e.g. what a priority unlocks), inside the card. */
  children?: ReactNode
  dense?: boolean
  /**
   * Selected border. 'halo' is the original RGB light with shadow (welcome screen only); 'line' (default)
   * is the shadowless animated stroke (`.mz-glow[data-glow=line]`); false keeps the static ring.
   */
  glow?: 'halo' | 'line' | false
  disabled?: boolean
  /** Position in the grid: drives the staggered entrance. */
  index?: number
}

/**
 * One choice, one card: icon, title and one line. The whole area is the hit target (a real
 * radio/checkbox underneath). Selection shows on the border, the icon tile and the check.
 * Hover only tints the border: nothing moves, so the grid never jitters under the cursor.
 */
export function ChoiceCard({ type, name, value, checked, onChange, label, hint, icon: Icon, visual, badge, children, dense, glow = 'line', disabled, index = 0 }: ChoiceCardProps) {
  const reduce = useReducedMotion()
  return (
    <motion.label
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: disabled ? 0.5 : 1, y: 0 }}
      transition={{ delay: 0.04 * index + 0.04, duration: 0.35, ease: EASE }}
      data-checked={checked}
      data-glow={checked && glow === 'line' ? 'line' : undefined}
      className={cn(
        'group relative flex h-full rounded-2xl border bg-card text-left shadow-xs transition-[border-color,background-color,box-shadow] duration-200',
        // Icon aligned with the title, not centered against a tall card (360px wraps the hint to 3 lines).
        visual ? 'flex-col gap-2' : 'items-start gap-3.5',
        dense ? 'p-3' : 'p-4',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
        checked
          ? glow === 'halo'
            ? 'mz-rgb-border border-transparent bg-primary/[0.07]'
            : glow === 'line'
              ? 'mz-glow border-transparent bg-primary/[0.07] shadow-none'
              : 'border-primary bg-primary/[0.07] ring-1 ring-primary/25'
          : 'border-border hover:border-primary/40 hover:shadow-sm',
      )}
    >
      <input type={type} name={name} value={value} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      {visual}
      {Icon && (
        <span
          className={cn(
            'grid shrink-0 place-items-center rounded-xl transition-colors duration-200',
            dense ? 'size-10' : 'size-12',
            checked ? 'bg-primary/15 text-primary' : 'bg-muted text-foreground/80',
          )}
          aria-hidden="true"
        >
          <Icon className={dense ? 'size-5' : 'size-6'} strokeWidth={1.75} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('font-display font-semibold leading-tight tracking-tight', dense ? 'text-sm' : 'text-base')}>{label}</span>
          {badge}
        </span>
        {hint && <span className="text-sm leading-snug text-muted-foreground">{hint}</span>}
        {children}
      </span>
      <span
        className={cn(
          'grid size-5 shrink-0 place-items-center border transition-colors duration-200',
          visual ? 'absolute right-3 top-3' : 'self-start',
          type === 'checkbox' ? 'rounded-md' : 'rounded-full',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card group-hover:border-primary/50',
        )}
        aria-hidden="true"
      >
        <AnimatePresence initial={false}>
          {checked && (
            <motion.span key="check" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SELECT_SPRING}>
              <Check className="size-3" strokeWidth={3.5} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.label>
  )
}

/** Small suggestion tag for cards ("Comum no seu ramo"). */
export function SuggestedTag({ children = 'Sugerido' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold leading-4 text-primary">{children}</span>
  )
}
