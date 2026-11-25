'use client'

import { useEffect, useState } from 'react'
import { cn } from '@matriz/react-utils'

interface TocItem {
  id: string
  label: string
}

/**
 * "Nesta página": lists every [data-toc] block rendered in the content area and highlights the
 * one being read. `watch` re-collects the list when the page changes.
 */
export function OnThisPage({ watch }: { watch: string }) {
  const [items, setItems] = useState<TocItem[]>([])
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const root = document.getElementById('conteudo')
    if (!root) return
    let io: IntersectionObserver | undefined
    const frame = requestAnimationFrame(() => {
      const els = Array.from(root.querySelectorAll<HTMLElement>('[data-toc][id]'))
      setItems(els.map((el) => ({ id: el.id, label: el.dataset.toc ?? el.id })))
      setActive(els[0]?.id ?? null)
      io = new IntersectionObserver(
        (entries) => {
          const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
          if (top) setActive(top.target.id)
        },
        { rootMargin: '-15% 0px -70% 0px' },
      )
      els.forEach((el) => io!.observe(el))
    })
    return () => {
      cancelAnimationFrame(frame)
      io?.disconnect()
    }
  }, [watch])

  if (items.length < 2) return null

  return (
    <aside aria-labelledby="ml-toc" className="sticky top-[calc(var(--lab-top)+5rem)] hidden h-fit max-h-[calc(100dvh-var(--lab-top)-7rem)] w-52 shrink-0 flex-col gap-3 overflow-y-auto xl:flex">
      <p id="ml-toc" className="text-sm font-medium">
        Nesta página
      </p>
      <ul className="flex flex-col border-l border-border">
        {items.map((item) => {
          const on = item.id === active
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                aria-current={on ? 'location' : undefined}
                className={cn(
                  '-ml-px block w-full border-l py-1 pl-3 text-left text-sm outline-none transition-colors focus-visible:text-foreground',
                  on ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {item.label}
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
