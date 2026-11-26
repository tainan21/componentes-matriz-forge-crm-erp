import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@matriz/react-utils'
import { TONE_CLASSES, type Tone } from '@matriz/tokens'

/* ---------- Badge ---------- */

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone
  variant?: 'soft' | 'solid' | 'outline'
  dot?: boolean
  icon?: ReactNode
  size?: 'sm' | 'md'
}

export function Badge({ tone = 'neutral', variant = 'soft', dot, icon, size = 'sm', className, children, ...props }: BadgeProps) {
  const t = TONE_CLASSES[tone]
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-(--badge-radius) font-medium [&_svg]:size-3',
        size === 'sm' ? 'h-5 px-2 text-[11px]' : 'h-6 px-2.5 text-xs',
        variant === 'soft' && t.soft,
        variant === 'solid' && t.solid,
        variant === 'outline' && cn('border border-current/30 bg-transparent', t.text),
        className,
      )}
      {...props}
    >
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', t.dot)} aria-hidden="true" />}
      {icon}
      <span className="truncate">{children}</span>
    </span>
  )
}

/* ---------- Avatar ---------- */

const AVATAR_TINTS = ['bg-chart-1/30', 'bg-chart-2/25', 'bg-chart-3/25', 'bg-chart-4/25', 'bg-primary/40', 'bg-success/20']

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return ((parts[0][0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase()
}

export function Avatar({ name, src, size = 'md', className }: { name: string; src?: string | null; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }) {
  const dim = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-base' }[size]
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-foreground ring-1 ring-border', dim, !src && AVATAR_TINTS[hash(name) % AVATAR_TINTS.length], className)}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

/* ---------- Skeleton / Separator / Kbd / Progress ---------- */

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-shimmer rounded-lg bg-muted', className)} aria-hidden="true" {...props} />
}

export function Separator({ orientation = 'horizontal', className }: { orientation?: 'horizontal' | 'vertical'; className?: string }) {
  return <span role="separator" aria-orientation={orientation} className={cn('shrink-0 bg-border', orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px', className)} />
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground', className)}>
      {children}
    </kbd>
  )
}

export function Progress({
  value,
  max = 100,
  tone = 'brand',
  label,
  size = 'md',
  className,
}: {
  value: number
  max?: number
  tone?: Tone
  label: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn('w-full overflow-hidden rounded-full bg-muted', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-(--motion-slower) ease-out', TONE_CLASSES[tone].dot)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/* ---------- Surface ---------- */

export function Surface({
  className,
  as: Tag = 'div',
  tone = 'card',
  ...props
}: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' | 'article' | 'aside' | 'li'; tone?: 'card' | 'sunken' | 'ink' }) {
  return (
    <Tag
      className={cn(
        'rounded-2xl',
        tone === 'card' && 'border border-border bg-card text-card-foreground shadow-elev-1',
        tone === 'sunken' && 'bg-sunken',
        tone === 'ink' && 'border-2 border-border-strong bg-card shadow-hard',
        className,
      )}
      {...props}
    />
  )
}

/* ---------- Tooltip (CSS-only, hover + focus) ---------- */

export function Tooltip({ content, children, side = 'top' }: { content: ReactNode; children: ReactNode; side?: 'top' | 'bottom' | 'right' | 'left' }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 w-max max-w-60 rounded-lg bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-elev-2 transition-opacity delay-300 duration-(--motion-fast) group-focus-within/tt:opacity-100 group-hover/tt:opacity-100',
          side === 'top' && 'bottom-full left-1/2 mb-1.5 -translate-x-1/2',
          side === 'bottom' && 'left-1/2 top-full mt-1.5 -translate-x-1/2',
          side === 'right' && 'left-full top-1/2 ml-2 -translate-y-1/2',
          side === 'left' && 'right-full top-1/2 mr-2 -translate-y-1/2',
          // Idle tooltips must not take part in layout overflow (they caused sideways page scroll).
          'invisible group-hover/tt:visible group-focus-within/tt:visible',
        )}
      >
        {content}
      </span>
    </span>
  )
}

export function Spinner({ className, label = 'Carregando' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex', className)}>
      <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  )
}
