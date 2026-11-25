import { type RefObject, useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'

/** True when the event originates from a field where shortcuts must not capture typing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export interface HotkeyOptions {
  /** Require ⌘ (mac) or Ctrl. */
  mod?: boolean
  shift?: boolean
  /** Fire even while typing in a field (only sensible with `mod`). */
  allowInFields?: boolean
  enabled?: boolean
}

export function useHotkey(key: string, handler: (e: KeyboardEvent) => void, opts: HotkeyOptions = {}) {
  const { mod = false, shift = false, allowInFields = false, enabled = true } = opts
  const onKey = useEffectEvent(handler)
  useEffect(() => {
    if (!enabled) return
    const listener = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key.toLowerCase()) return
      if (mod !== (e.metaKey || e.ctrlKey)) return
      if (shift !== e.shiftKey && key !== '?') return
      if (!allowInFields && isTypingTarget(e.target)) return
      e.preventDefault()
      onKey(e)
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [key, mod, shift, allowInFields, enabled])
}

export function useMediaQuery(query: string, serverFallback = false): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverFallback,
  )
}

export function useClickOutside(ref: RefObject<HTMLElement | null>, onOutside: () => void, enabled = true) {
  const handler = useEffectEvent(onOutside)
  useEffect(() => {
    if (!enabled) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) handler()
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [ref, enabled])
}

/**
 * Smart reveal state for top bars: hidden after scrolling down past `threshold`,
 * revealed on scroll up, at the top, or when the pointer approaches the top edge.
 */
export function useSmartReveal({
  threshold = 72,
  edge = 56,
  pinned = false,
  side = 'top',
  idleMs = 0,
}: {
  threshold?: number
  edge?: number
  pinned?: boolean
  /** Which screen edge the bar lives on; the mouse approaching it reveals the bar. */
  side?: 'top' | 'bottom'
  /** Hide after this long without the mouse near the bar (0 = never). */
  idleMs?: number
} = {}) {
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const last = useRef(0)
  const nearEdge = useRef(false)
  // "Resting" = put away on purpose (idle or hold-to-close); it only stays out while the mouse is away.
  const resting = useRef(false)
  const idleTimer = useRef<number | undefined>(undefined)
  const leaveTimer = useRef<number | undefined>(undefined)

  const armIdle = useCallback(() => {
    window.clearTimeout(idleTimer.current)
    // Idle-hide relies on the mouse to bring the bar back; touch and phones would lose it.
    const canReveal = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)').matches
    if (idleMs > 0 && canReveal)
      idleTimer.current = window.setTimeout(() => {
        if (nearEdge.current) return
        resting.current = true
        setHidden(true)
      }, idleMs)
  }, [idleMs])

  useEffect(() => {
    if (pinned) {
      resting.current = false
      return
    }
    armIdle()
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = window.scrollY
        const delta = y - last.current
        setScrolled(y > 4)
        if (nearEdge.current) setHidden(false)
        else if (resting.current) setHidden(true)
        else if (y < threshold) setHidden(false)
        else if (delta > 6) setHidden(true)
        else if (delta < -6) setHidden(false)
        last.current = y
      })
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const near = side === 'top' ? e.clientY <= edge : e.clientY >= window.innerHeight - edge
      if (near) armIdle()
      if (near === nearEdge.current) return
      nearEdge.current = near
      window.clearTimeout(leaveTimer.current)
      if (near) setHidden(false)
      else if (resting.current) leaveTimer.current = window.setTimeout(() => setHidden(true), 700)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(idleTimer.current)
      window.clearTimeout(leaveTimer.current)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onMove)
    }
  }, [threshold, edge, pinned, side, armIdle])

  const reveal = useCallback(() => {
    resting.current = false
    setHidden(false)
    armIdle()
  }, [armIdle])
  const hide = useCallback(() => {
    resting.current = true
    nearEdge.current = false
    setHidden(true)
  }, [])

  return { hidden: pinned ? false : hidden, scrolled, reveal, hide }
}

/** Warns before leaving the page while a form has unsaved changes. */
export function useUnsavedChangesGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
}

/** Returns true after mount; use to gate client-only rendering without hydration mismatch. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
}

export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState(false)
  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), timeout)
        return true
      } catch {
        return false
      }
    },
    [timeout],
  )
  return { copied, copy }
}

/* ---------- Shared clock ---------- */

const NOW_STEP = 15_000
const nowListeners = new Set<() => void>()
let nowTimer: ReturnType<typeof setInterval> | null = null
const nowSnapshot = () => Math.floor(Date.now() / NOW_STEP) * NOW_STEP

function subscribeNow(listener: () => void) {
  nowListeners.add(listener)
  nowTimer ??= setInterval(() => {
    for (const l of nowListeners) l()
  }, NOW_STEP)
  return () => {
    nowListeners.delete(listener)
    if (nowListeners.size === 0 && nowTimer) {
      clearInterval(nowTimer)
      nowTimer = null
    }
  }
}

/**
 * Current time in ms, quantized to 15s and shared by every subscriber through one timer.
 * Use instead of `Date.now()` in render: keeps components pure and makes "há 3 min"/timers tick live.
 */
export function useNow(): number {
  return useSyncExternalStore(subscribeNow, nowSnapshot, nowSnapshot)
}
