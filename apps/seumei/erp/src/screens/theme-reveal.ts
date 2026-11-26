import { applySystemPreferences } from '@matriz/themes'

type Prefs = Parameters<typeof applySystemPreferences>[0]

const FEATHER_PX = 120
const POINTER_FRESH_MS = 1500

let pointer: { x: number; y: number; at: number } | null = null
let listening = false
let lastLook: string | null = null
let run = 0
let active: ViewTransition | null = null
let forwardClick = false

function revealOrigin() {
  if (pointer && performance.now() - pointer.at < POINTER_FRESH_MS) return pointer
  const focused = document.activeElement
  if (focused instanceof HTMLElement && focused !== document.body) {
    const r = focused.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

/**
 * Applies the look and, when the palette or light/dark actually changed, lets the new colors
 * spread from the point the person clicked (View Transitions). Falls back to a plain apply on
 * the first paint, with reduced motion, or where the API is missing.
 */
export function applyLookWithReveal(prefs: Prefs) {
  const root = document.documentElement
  if (!listening) {
    listening = true
    window.addEventListener(
      'pointerdown',
      (e) => {
        pointer = { x: e.clientX, y: e.clientY, at: performance.now() }
        // While the wave runs every click lands on <html>: end it now and hand the click to what is under the pointer.
        if (active && e.target === root) {
          active.skipTransition()
          forwardClick = true
        }
      },
      { capture: true, passive: true },
    )
    window.addEventListener(
      'click',
      (e) => {
        if (!forwardClick) return
        forwardClick = false
        if (e.target !== root) return
        const under = document.elementFromPoint(e.clientX, e.clientY)
        if (under instanceof HTMLElement && under !== root) under.click()
      },
      { capture: true },
    )
  }

  const look = `${prefs.theme}|${prefs.colorMode}`
  const changed = lastLook !== null && lastLook !== look
  lastLook = look

  const reduced = prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!changed || reduced || !('startViewTransition' in document)) {
    applySystemPreferences(prefs)
    return
  }

  const { x, y } = revealOrigin()
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  root.style.setProperty('--reveal-x', `${x}px`)
  root.style.setProperty('--reveal-y', `${y}px`)
  root.style.setProperty('--reveal-end', `${reach + FEATHER_PX}px`)
  root.dataset.reveal = ''

  const token = ++run
  const transition = document.startViewTransition(() => applySystemPreferences(prefs))
  active = transition
  // Skipping (a click mid-wave or a newer theme change) rejects `ready` with AbortError; that is expected.
  transition.ready.catch(() => {})
  transition.updateCallbackDone.catch(() => {})
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (token !== run) return
      active = null
      delete root.dataset.reveal
    })
}
