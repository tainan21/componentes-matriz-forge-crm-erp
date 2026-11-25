'use client'

import { ArrowRight, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EASE } from '@matriz/tokens'
import type { ResolvedTutorialStep } from './tour-manifest'

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const PAD = 8

function measure(target?: string): Rect | null {
  if (!target) return null
  const el = document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
}

/** Generic, non-blocking tour player. Any app passes resolved steps from its manifest. */
export function TourRunner({
  steps,
  onFinish,
  onSkip,
}: {
  steps: ResolvedTutorialStep[]
  onFinish: () => void
  onSkip: () => void
}) {
  const reduce = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [viewport, setViewport] = useState({ w: 0, h: 0 })
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const isLast = index === steps.length - 1

  const update = useCallback(() => {
    setRect(measure(step?.target))
    setViewport({ w: window.innerWidth, h: window.innerHeight })
  }, [step?.target])

  useLayoutEffect(() => {
    if (step?.target) {
      const el = document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(step.target)}"]`)
      el?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
    }
    const frame = window.requestAnimationFrame(update)
    const settle = window.setTimeout(update, reduce ? 0 : 350)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(settle)
    }
  }, [step?.target, update, reduce])

  useEffect(() => {
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onSkip()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [update, onSkip])

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true })
  }, [index])

  if (!step) return null

  const mobile = viewport.w < 640
  const cardWidth = Math.min(340, viewport.w - 32)
  const below = rect ? rect.top + rect.height + 220 < viewport.h : true
  const cardStyle =
    mobile || !rect
      ? undefined
      : // Above the target is anchored by `bottom`: motion owns `transform` (y/scale), so a
        // translateY(-100%) here would be overwritten and the card would fall off-screen.
        {
          ...(below ? { top: rect.top + rect.height + 12 } : { bottom: Math.max(16, viewport.h - rect.top + 12) }),
          left: Math.min(Math.max(16, rect.left), viewport.w - cardWidth - 16),
          width: cardWidth,
          maxHeight: viewport.h - 32,
        }

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-live="polite">
      <motion.div
        aria-hidden="true"
        className="absolute rounded-2xl border-2 border-primary"
        initial={false}
        animate={
          rect
            ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height, opacity: 1 }
            : { top: viewport.h / 2, left: viewport.w / 2, width: 0, height: 0, opacity: 1 }
        }
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }}
        style={{ boxShadow: '0 0 0 9999px color-mix(in oklab, var(--shadow-ink) 45%, transparent)' }}
      />
      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`tour-${step.id}-title`}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          style={cardStyle}
          className={
            mobile || !rect
              ? 'pointer-events-auto absolute inset-x-4 bottom-4 mx-auto flex max-w-sm flex-col gap-3 rounded-2xl border-2 border-foreground bg-popover p-5 text-popover-foreground shadow-hard sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2'
              : 'pointer-events-auto absolute flex flex-col gap-3 rounded-2xl border-2 border-foreground bg-popover p-5 text-popover-foreground shadow-hard'
          }
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {index + 1} de {steps.length}
            </span>
            <button type="button" onClick={onSkip} className="rounded-full p-1 text-muted-foreground hover:text-foreground" aria-label="Fechar tour">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <h2 id={`tour-${step.id}-title`} className="font-display text-xl font-bold tracking-tight">
            {step.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          <div className="flex items-center justify-between gap-3 pt-1">
            <button type="button" onClick={onSkip} className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
              Pular tutorial
            </button>
            <button
              ref={nextRef}
              type="button"
              onClick={() => (isLast ? onFinish() : setIndex((i) => i + 1))}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              {isLast ? 'Começar a usar' : 'Próximo'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          <span className="flex gap-1" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.id} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-foreground' : 'bg-foreground/15'}`} />
            ))}
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
