'use client'

import { Building, Check, ChevronsUpDown, Plus, Search, Settings2, Store } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { PLANS } from '@/domain/billing/plans'
import { type Workspace, listWorkspaces } from '@/domain/company/workspaces'
import { useErp } from '@/mocks/store'
import { Popover, useToast } from '@matriz/blocks'
import { Badge } from '@matriz/primitives'
import { ROLE } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useHotkey } from '@matriz/react-utils'
import { useExperience } from './experience'

function Mark({ w, size = 'md' }: { w: Pick<Workspace, 'initials' | 'logoUrl' | 'current'>; size?: 'md' | 'sm' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-extrabold',
        size === 'md' ? 'size-9 text-sm' : 'size-8 text-xs',
        w.current ? 'border-2 border-border-strong bg-primary text-primary-foreground shadow-[2px_2px_0_0_var(--shadow-ink)]' : 'border border-border bg-sunken text-foreground',
      )}
    >
      {w.logoUrl ? <img src={w.logoUrl} alt="" className="size-full object-contain" /> : w.initials}
    </span>
  )
}

/**
 * Sidebar header: the company you are in, and the door to the others. Multi-company is not
 * live yet, so other entries are labelled "Exemplo" and explain instead of switching.
 * ⌘⇧O opens it from anywhere.
 */
export function CompanySwitcher({ collapsed }: { collapsed: boolean }) {
  const { snapshot } = useExperience()
  const state = useErp()
  const { toast } = useToast()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const workspaces = listWorkspaces({
    id: snapshot.company.id,
    name: snapshot.company.name,
    logoUrl: snapshot.company.brand.logo?.url ?? null,
    plan: PLANS[snapshot.activation.effectivePlanId].name,
    role: me ? (ROLE[me.role]?.label ?? me.role) : 'Dono',
    city: snapshot.setup.localization.city ?? null,
  })
  const current = workspaces[0]!
  const q = query.trim().toLowerCase()
  const shown = q ? workspaces.filter((w) => w.name.toLowerCase().includes(q)) : workspaces

  useHotkey('o', () => setOpen((o) => !o), { mod: true, shift: true, allowInFields: true })

  const choose = (w: Workspace) => {
    setOpen(false)
    if (w.current) return
    toast({
      tone: 'info',
      title: `${w.name} é um exemplo`,
      description: 'A troca entre empresas e filiais chega com a conta multiempresa. Seus dados ficam separados por empresa.',
      action: { label: 'Saiba mais', onClick: () => router.push('/erp/settings/companies') },
    })
  }

  const onListKey = (e: KeyboardEvent) => {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-ws]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[(i + 1) % items.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      items[(i - 1 + items.length) % items.length]?.focus()
    }
  }

  return (
    <Popover
      label="Trocar de empresa"
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setQuery('')
      }}
      align="start"
      className="w-full"
      panelClassName="w-72 p-0 overflow-hidden"
      trigger={(t) => (
        <button
          type="button"
          onClick={t.toggle}
          aria-expanded={t['aria-expanded']}
          aria-controls={t['aria-controls']}
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+Shift+O"
          aria-label={`${current.name}. Trocar de empresa`}
          className={cn('group flex w-full min-w-0 items-center gap-2.5 rounded-xl p-1 text-left outline-none transition-colors hover:bg-foreground/[0.05] focus-visible:ring-2 focus-visible:ring-ring', collapsed && 'justify-center')}
        >
          <Mark w={current} />
          {!collapsed && (
            <>
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate font-display text-[15px] font-bold tracking-tight">{current.name}</span>
                <span className="truncate text-[11px] font-medium text-muted-foreground">
                  {current.role} · {current.detail}
                </span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    >
      <div className="flex flex-col">
        <div className="border-b border-border p-2">
          <label className="relative flex items-center">
            <span className="sr-only">Buscar empresa</span>
            <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  listRef.current?.querySelector<HTMLElement>('[data-ws]')?.focus()
                }
              }}
              placeholder="Buscar empresa ou unidade"
              aria-controls={listId}
              className="h-8 w-full rounded-lg bg-sunken pl-8 pr-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>
        <ul ref={listRef} id={listId} className="flex max-h-72 flex-col gap-0.5 overflow-y-auto p-1.5" onKeyDown={onListKey} aria-label="Empresas e unidades">
          {shown.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                data-ws
                onClick={() => choose(w)}
                aria-current={w.current ? 'true' : undefined}
                className={cn('flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent', w.current && 'bg-accent/60')}
              >
                <Mark w={w} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{w.name}</span>
                    {w.kind === 'unit' && <Store className="size-3 shrink-0 text-muted-foreground" aria-label="Unidade" />}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {w.role} · {w.detail}
                  </span>
                </span>
                {w.current ? (
                  <Check className="size-4 shrink-0 text-primary-strong" aria-hidden="true" />
                ) : (
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone="simulation">Exemplo</Badge>
                    {w.pending > 0 && <span className="text-[10px] tabular text-muted-foreground">{w.pending} pendentes</span>}
                  </span>
                )}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-2 py-3 text-sm text-muted-foreground">Nenhuma empresa com “{query}”.</li>}
        </ul>
        <div className="flex flex-col gap-0.5 border-t border-border p-1.5">
          <MzLink href="/erp/settings/companies?nova=unidade" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-accent [&_svg]:size-4">
            <Plus aria-hidden="true" />
            Adicionar unidade ou filial
          </MzLink>
          <MzLink href="/erp/settings/companies?nova=empresa" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-accent [&_svg]:size-4">
            <Building aria-hidden="true" />
            Criar outra empresa
          </MzLink>
          <MzLink href="/erp/settings/companies" onClick={() => setOpen(false)} className="flex items-center justify-between gap-2.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-4">
            <span className="flex items-center gap-2.5">
              <Settings2 aria-hidden="true" />
              Gerenciar empresas
            </span>
            <kbd className="font-mono text-[10px]">⌘⇧O</kbd>
          </MzLink>
        </div>
      </div>
    </Popover>
  )
}
