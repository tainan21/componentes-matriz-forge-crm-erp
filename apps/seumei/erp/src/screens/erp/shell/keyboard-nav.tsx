'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { GO_SHORTCUTS, SEQUENCE_TIMEOUT_MS } from '@/domain/experience/shortcuts'
import { useHotkey } from '@matriz/react-utils'
import { useAppearance, useShellLook } from '@/screens/suite/appearance'
import { useExperience } from '@/screens/suite/experience'

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/**
 * Global keyboard layer: G-then-letter navigation (with an on-screen hint while armed),
 * ⌘, for settings, Shift+T for light/dark and Shift+F for focus mode.
 */
export function KeyboardNav() {
  const router = useRouter()
  const { experience } = useExperience()
  const { quickMode } = useAppearance()
  const { look } = useShellLook()
  const [armed, setArmed] = useState(false)
  const timer = useRef<number | null>(null)
  const available = GO_SHORTCUTS.filter((s) => s.requires === null || experience.has(s.requires))

  const disarm = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    setArmed(false)
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!look.sequences || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
    const key = e.key.toLowerCase()
    if (!armed) {
      if (key !== 'g' || e.shiftKey) return
      e.preventDefault()
      setArmed(true)
      timer.current = window.setTimeout(disarm, SEQUENCE_TIMEOUT_MS)
      return
    }
    // Armed: this key belongs to the sequence, never to other single-key shortcuts (N = nova venda).
    e.preventDefault()
    e.stopPropagation()
    disarm()
    const hit = available.find((s) => s.key === key)
    if (hit) router.push(hit.href)
  })

  useEffect(() => {
    const l = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', l, true)
    return () => {
      window.removeEventListener('keydown', l, true)
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  useHotkey(',', () => router.push('/erp/settings'), { mod: true })
  useHotkey('t', () => quickMode.target && quickMode.run(), { shift: true })

  if (!armed) return null
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8">
      <div className="pointer-events-auto flex max-w-2xl animate-page-in flex-wrap items-center gap-1.5 rounded-2xl border-2 border-border-strong bg-popover p-2.5 text-popover-foreground shadow-hard">
        <span className="flex items-center gap-1.5 px-1.5 text-sm font-semibold">
          <kbd className="rounded-md border border-border-strong bg-foreground px-1.5 py-0.5 font-mono text-xs text-background">G</kbd>
          ir para
        </span>
        {available.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => {
              disarm()
              router.push(s.href)
            }}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs hover:bg-accent"
          >
            <kbd className="rounded border border-border bg-sunken px-1 font-mono text-[11px] uppercase">{s.key}</kbd>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}
