import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from '@matriz/react-utils'

/**
 * SeuMei button language
 * primary   gold + ink border + hard shadow — one per view, the action that moves the business forward
 * ink       solid foreground — strong secondary (publish, confirm)
 * secondary card surface with border — everyday actions
 * ghost     no chrome — toolbars, rows
 * danger    destructive, always behind a confirmation
 */
export const buttonVariants = cva(
  'relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[transform,background-color,box-shadow,color,opacity] duration-(--motion-fast) ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'border-(length:--button-primary-border-width) border-(--button-primary-border) bg-(--button-primary-bg) text-(color:--button-primary-fg) shadow-(--button-primary-shadow) hover:translate-y-(--button-lift) hover:shadow-(--button-primary-shadow-hover) active:translate-x-(--button-press) active:translate-y-(--button-press) active:shadow-none',
        ink: 'border-2 border-border-strong bg-foreground text-background hover:-translate-y-px active:translate-y-0',
        secondary: 'border border-input bg-card text-foreground shadow-elev-1 hover:bg-accent active:bg-muted',
        outline: 'border border-input bg-transparent text-foreground hover:bg-accent',
        ghost: 'text-foreground hover:bg-accent active:bg-muted',
        subtle: 'bg-muted text-foreground hover:bg-accent',
        danger: 'border border-destructive/40 bg-destructive text-background hover:opacity-90',
        'danger-ghost': 'text-destructive hover:bg-destructive/10',
        link: 'h-auto px-0 text-foreground underline-offset-4 hover:underline',
      },
      size: {
        xs: 'h-7 rounded-(--button-radius-xs) px-2 text-xs [&_svg]:size-3.5',
        sm: 'h-(--control-h-sm) rounded-(--button-radius-sm) px-3 text-sm [&_svg]:size-4',
        md: 'h-(--control-h) rounded-(--button-radius-md) px-4 text-sm [&_svg]:size-4',
        lg: 'h-(--control-h-lg) rounded-(--button-radius-lg) px-6 text-base font-semibold [&_svg]:size-5',
        icon: 'size-9 rounded-(--button-radius-md) [&_svg]:size-4',
        'icon-sm': 'size-8 rounded-(--button-radius-sm) [&_svg]:size-4',
        'icon-xs': 'size-7 rounded-(--button-radius-xs) [&_svg]:size-3.5',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean
  /** Icon rendered before the label (replaced by a spinner while loading). */
  icon?: ReactNode
  iconRight?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function Button({ className, variant, size, loading, icon, iconRight, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      data-slot="button"
      data-variant={variant ?? 'secondary'}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : icon}
      {children}
      {iconRight}
    </button>
  )
}
