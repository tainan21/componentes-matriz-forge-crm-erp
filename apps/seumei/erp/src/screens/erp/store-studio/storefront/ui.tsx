'use client'

import { ArrowRight, CalendarDays, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Cta, CtaIcon, CtaStyle } from '@/domain/store/sections'
import { cn } from '@matriz/react-utils'
import { useStorefront } from './context'

const STYLE: Record<CtaStyle, string> = {
  solid: 'bg-[var(--st-accent)] text-[var(--st-accent-fg)] hover:brightness-95',
  outline: 'border-2 border-[var(--st-fg)] text-[var(--st-fg)] hover:bg-[var(--st-surface)]',
  soft: 'bg-[var(--st-accent-soft)] text-[var(--st-fg)] hover:brightness-95',
  ghost: 'text-[var(--st-fg)] hover:bg-[var(--st-surface)]',
  link: 'px-0 text-[var(--st-fg)] underline underline-offset-4 decoration-[var(--st-accent)] decoration-2',
}
const SIZE = { sm: 'h-9 px-3.5 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-13 px-6 text-base' } as const
const ICON: Record<Exclude<CtaIcon, 'none'>, typeof ArrowRight> = { bag: ShoppingBag, whatsapp: MessageCircle, arrow: ArrowRight, calendar: CalendarDays }

export function StoreButton({
  variant = 'solid',
  size = 'md',
  full,
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: CtaStyle; size?: keyof typeof SIZE; full?: boolean; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--st-radius)] font-semibold transition-[filter,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--st-fg)] disabled:cursor-not-allowed disabled:opacity-50',
        STYLE[variant],
        variant !== 'link' && SIZE[size],
        full && 'w-full',
        className,
      )}
    >
      {children}
      {icon}
    </button>
  )
}

/** Renders a configured CTA and runs its typed action. */
export function CtaButton({ cta, className }: { cta: Cta; className?: string }) {
  const { run } = useStorefront()
  const Icon = cta.icon === 'none' ? null : ICON[cta.icon]
  return (
    <StoreButton variant={cta.style} size={cta.size} full={cta.fullWidth} className={className} onClick={() => run(cta.action)} icon={Icon ? <Icon className="size-4" aria-hidden="true" /> : null}>
      {cta.label}
    </StoreButton>
  )
}

export function QtyStepper({ value, onChange, label, min = 1, max = 99, size = 'md' }: { value: number; onChange: (v: number) => void; label: string; min?: number; max?: number; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'size-8' : 'size-10'
  return (
    <span className="inline-flex items-center rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-bg)]" role="group" aria-label={`Quantidade de ${label}`}>
      <button type="button" className={cn(s, 'flex items-center justify-center disabled:opacity-40')} onClick={() => onChange(value - 1)} disabled={value <= min - 1 || value <= 0} aria-label={value <= min ? `Remover ${label}` : `Diminuir ${label}`}>
        <Minus className="size-3.5" aria-hidden="true" />
      </button>
      <span className="tabular min-w-6 text-center text-sm font-semibold" aria-live="polite">
        {value}
      </span>
      <button type="button" className={cn(s, 'flex items-center justify-center disabled:opacity-40')} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Aumentar ${label}`}>
        <Plus className="size-3.5" aria-hidden="true" />
      </button>
    </span>
  )
}

export function Pill({ children, tone = 'surface' }: { children: ReactNode; tone?: 'surface' | 'accent' | 'muted' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        tone === 'accent' && 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]',
        tone === 'surface' && 'bg-[var(--st-surface)] text-[var(--st-fg)] ring-1 ring-[var(--st-border)]',
        tone === 'muted' && 'bg-[var(--st-bg)] text-[var(--st-muted)] ring-1 ring-[var(--st-border)]',
      )}
    >
      {children}
    </span>
  )
}

/** Small "demonstração" marker used wherever a behavior is simulated. */
export function DemoTag({ children = 'Demonstração' }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-full border border-dashed border-[var(--st-muted)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--st-muted)]">{children}</span>
}
