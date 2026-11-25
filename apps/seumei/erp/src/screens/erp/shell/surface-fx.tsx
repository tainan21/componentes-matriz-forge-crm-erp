'use client'

import { useEffect } from 'react'

/**
 * One passive, delegated pointer listener feeds the "Vivos" spotlight: it writes --mx/--my on
 * the surface under the cursor, batched per frame. Mounted only while that effect level is on.
 */
export function SurfaceFx({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let last: PointerEvent | null = null
    const paint = () => {
      frame = 0
      const e = last
      if (!e || !(e.target instanceof Element)) return
      const el = e.target.closest<HTMLElement>('[data-surface]')
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      last = e
      if (!frame) frame = requestAnimationFrame(paint)
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [enabled])
  return null
}
