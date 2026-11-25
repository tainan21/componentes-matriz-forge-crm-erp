'use client'

import { ArrowUpRight, Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useDeferredValue, useState } from 'react'
import { useExperience } from '@/screens/erp/shell/experience'
import { cn, MzLink } from '@matriz/react-utils'
import { SETTINGS_GROUPS, type SettingsGroup } from './areas'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function useSettingsGroups(): SettingsGroup[] {
  const { experience } = useExperience()
  return SETTINGS_GROUPS.map((g) => ({ ...g, areas: g.areas.filter((a) => !a.requires || experience.has(a.requires)) })).filter((g) => g.areas.length > 0)
}

export function filterGroups(groups: SettingsGroup[], query: string): SettingsGroup[] {
  const q = norm(query.trim())
  if (!q) return groups
  return groups.map((g) => ({ ...g, areas: g.areas.filter((a) => norm(`${a.label} ${a.description} ${a.keywords} ${g.label}`).includes(q)) })).filter((g) => g.areas.length > 0)
}

/**
 * Frame of every page under /erp/settings: a grouped rail (desktop) and a chip row (mobile).
 * The hub itself is the overview, so it renders full width without the rail.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const groups = useSettingsGroups()
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  if (pathname === '/erp/settings') return <>{children}</>
  const visible = filterGroups(groups, deferred)
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className="mx-auto flex w-full max-w-[100rem]">
      <aside aria-label="Áreas das configurações" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-border py-7 pl-6 pr-4 lg:flex">
        <MzLink href="/erp/settings" className="font-display text-lg font-bold tracking-tight hover:underline">
          Configurações
        </MzLink>
        <label className="relative flex items-center">
          <span className="sr-only">Buscar nas configurações</span>
          <Search className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar configuração"
            className="h-9 w-full rounded-lg border border-input bg-card pl-8 pr-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <nav className="flex flex-col gap-5">
          {visible.map((g) => (
            <div key={g.id} className="flex flex-col gap-1">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{g.label}</p>
              <ul className="flex flex-col gap-0.5">
                {g.areas.map((a) => (
                  <li key={a.id}>
                    <MzLink
                      href={a.href}
                      aria-current={isActive(a.href) ? 'page' : undefined}
                      className={cn(
                        'group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors [&_svg]:size-4',
                        isActive(a.href) ? 'bg-sidebar-active font-semibold text-foreground shadow-elev-1' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      {a.icon}
                      <span className="min-w-0 flex-1 truncate">{a.label}</span>
                      {a.external && <ArrowUpRight className="opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
                    </MzLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {visible.length === 0 && <p className="px-2 text-sm text-muted-foreground">Nada encontrado para “{deferred}”.</p>}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <nav aria-label="Áreas das configurações" className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2.5 [scrollbar-width:none] lg:hidden">
          <MzLink href="/erp/settings" className="shrink-0 rounded-full border border-border px-3 py-1 text-sm font-medium">
            Todas
          </MzLink>
          {groups.flatMap((g) => g.areas).map((a) => (
            <MzLink
              key={a.id}
              href={a.href}
              aria-current={isActive(a.href) ? 'page' : undefined}
              className={cn('shrink-0 rounded-full border px-3 py-1 text-sm', isActive(a.href) ? 'border-border-strong bg-foreground font-semibold text-background' : 'border-border text-muted-foreground')}
            >
              {a.label}
            </MzLink>
          ))}
        </nav>
        {children}
      </div>
    </div>
  )
}
