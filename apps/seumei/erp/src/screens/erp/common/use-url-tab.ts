'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'

/**
 * Tab/panel state that lives in the URL, so a refresh, a shared link or the back button lands on
 * the same tab. Uses `history.replaceState`, which Next.js syncs with `useSearchParams` without a
 * server round-trip. Unknown values fall back to the default. Wrap the screen in <Suspense>.
 */
export function useUrlTab<T extends string>(param: string, allowed: readonly T[], fallback: T): [T, (next: T) => void] {
  const params = useSearchParams()
  const pathname = usePathname()
  const raw = params.get(param)
  const value = raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback
  const set = useCallback(
    (next: T) => {
      const q = new URLSearchParams(window.location.search)
      if (next === fallback) q.delete(param)
      else q.set(param, next)
      const qs = q.toString()
      window.history.replaceState(null, '', qs ? `${pathname}?${qs}` : pathname)
    },
    [param, fallback, pathname],
  )
  return [value, set]
}
