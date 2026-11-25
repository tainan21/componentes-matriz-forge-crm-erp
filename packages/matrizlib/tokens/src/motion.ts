import type { Transition, Variants } from 'motion/react'

/**
 * SeuMei motion language.
 * forward = progress · scale = emphasis · fade = context change
 * spring = completion · layout = configuration
 * Every variant has a reduced-motion twin that keeps information and drops travel.
 */
export const EASE = [0.22, 1, 0.36, 1] as const

export const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 32 }
export const SPRING_SOFT: Transition = { type: 'spring', stiffness: 220, damping: 26 }

export function forwardVariants(reduce: boolean | null): Variants {
  if (reduce) {
    return { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } }
  }
  return {
    enter: (dir: number) => ({ opacity: 0, x: 48 * dir, filter: 'blur(8px)' }),
    center: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: (dir: number) => ({ opacity: 0, x: -32 * dir, filter: 'blur(6px)' }),
  }
}

export function contextVariants(reduce: boolean | null): Variants {
  if (reduce) return { hidden: { opacity: 0 }, shown: { opacity: 1 }, gone: { opacity: 0 } }
  return {
    hidden: { opacity: 0, scale: 0.96, rotate: -1, y: 12 },
    shown: { opacity: 1, scale: 1, rotate: 0, y: 0 },
    gone: { opacity: 0, scale: 0.98, y: -8 },
  }
}

export const DURATION = { quick: 0.2, base: 0.45, slow: 0.7 } as const
