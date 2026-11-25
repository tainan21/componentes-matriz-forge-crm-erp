import { cn } from '@matriz/react-utils'
import { CATEGORY_TINT } from './vocab'

/**
 * Product visual. Without a photo it renders a tinted monogram tile (category color),
 * so lists stay scannable before the merchant uploads images.
 */
export function ProductThumb({
  name,
  image,
  color = 1,
  size = 'md',
  className,
}: {
  name: string
  image?: string | null
  color?: number
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const dim = { sm: 'size-8 rounded-lg text-xs', md: 'size-10 rounded-xl text-sm', lg: 'size-14 rounded-2xl text-lg', xl: 'size-24 rounded-3xl text-3xl' }[size]
  const letters = name
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || name.slice(0, 2).toUpperCase()
  if (image) return <img src={image} alt="" className={cn('shrink-0 object-cover ring-1 ring-border', dim, className)} />
  return (
    <span
      aria-hidden="true"
      className={cn('relative flex shrink-0 items-center justify-center overflow-hidden font-display font-bold text-foreground ring-1 ring-border', dim, className)}
      style={{ backgroundColor: `color-mix(in oklab, ${CATEGORY_TINT[color] ?? 'var(--muted)'} 26%, var(--card))` }}
    >
      {letters}
    </span>
  )
}
