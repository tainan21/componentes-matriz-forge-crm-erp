'use client'

import { Pin, PinOff } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Tooltip } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const RING = 2 * Math.PI * 13

/**
 * One button, two gestures: a click toggles fixo ⇄ automático; holding for `holdMs`
 * (mouse, touch, or Enter/Space) puts the panel away. A ring fills while holding so the
 * long press is visible before it fires, and releasing early just toggles.
 */
export function PinHoldButton({
  pinned,
  onToggle,
  onClose,
  holdMs = 3000,
  subject,
  tooltipSide = 'right',
  className,
}: {
  pinned: boolean
  onToggle: () => void
  onClose: () => void
  holdMs?: number
  /** Lowercase noun for labels, e.g. "menu" or "barra". */
  subject: string
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
}) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const fired = useRef(false)
  const active = useRef(false)
  const hintId = useId()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const start = () => {
    if (active.current) return
    active.current = true
    fired.current = false
    setHolding(true)
    timer.current = window.setTimeout(() => {
      fired.current = true
      setHolding(false)
      navigator.vibrate?.(12)
      onClose()
    }, holdMs)
  }
  const end = (commit: boolean) => {
    if (!active.current) return
    active.current = false
    window.clearTimeout(timer.current)
    setHolding(false)
    if (commit && !fired.current) onToggle()
  }

  const state = pinned ? 'Fixo' : 'Automático'
  const seconds = Math.round(holdMs / 1000)

  return (
    <Tooltip content={holding ? `Segure para fechar a ${subject}…` : `${state} · clique alterna · segure ${seconds} s para fechar`} side={tooltipSide}>
      <button
        type="button"
        aria-pressed={pinned}
        aria-label={`${subject[0].toUpperCase()}${subject.slice(1)} ${state.toLowerCase()}. Clique para ${pinned ? 'deixar automático' : 'fixar'}`}
        aria-describedby={hintId}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start()
        }}
        onPointerUp={() => end(true)}
        onPointerCancel={() => end(false)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault()
            start()
          }
        }}
        onKeyUp={(e) => (e.key === 'Enter' || e.key === ' ') && end(true)}
        onClick={(e) => {
          // Assistive tech "clicks" without pointer or key events.
          if (e.detail === 0 && !active.current && !fired.current) onToggle()
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          'relative flex size-8 shrink-0 touch-none select-none items-center justify-center rounded-lg outline-none transition-[background-color,color,transform] duration-(--motion-base) focus-visible:ring-2 focus-visible:ring-ring active:scale-95 [&_svg]:size-4',
          pinned ? 'bg-primary/15 text-foreground hover:bg-primary/25' : 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
          holding && 'scale-95 text-destructive',
          className,
        )}
      >
        <svg viewBox="0 0 32 32" aria-hidden="true" className="pointer-events-none absolute inset-0 !size-8 -rotate-90">
          <circle
            cx="16"
            cy="16"
            r="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={holding ? 0 : RING}
            style={{ transition: holding ? `stroke-dashoffset ${holdMs}ms linear` : 'stroke-dashoffset 160ms ease-out', opacity: holding ? 1 : 0 }}
          />
        </svg>
        <span className={cn('flex transition-transform duration-(--motion-slow) ease-(--ease-spring)', pinned ? 'rotate-0' : '-rotate-45')}>
          {pinned ? <Pin aria-hidden="true" /> : <PinOff aria-hidden="true" />}
        </span>
        <span id={hintId} className="sr-only">
          Segure por {seconds} segundos para fechar.
        </span>
      </button>
    </Tooltip>
  )
}
