'use client'

import { ArrowLeft, Boxes, CheckSquare, Handshake, LayoutDashboard, Users } from 'lucide-react'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { Badge } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { useNow } from '@/mocks/store'
import { useCrmMaybe } from '@/mocks/crm-store'
import { crmMetrics } from '@/domain/crm/pipeline'

const NAV = [
  { href: '/crm', label: 'Painel', icon: LayoutDashboard, exact: true },
  { href: '/crm/pipeline', label: 'Funil', icon: Handshake },
  { href: '/crm/tasks', label: 'Tarefas', icon: CheckSquare },
  { href: '/crm/customers', label: 'Clientes', icon: Users },
] as const

/** Compact shell: brand, 4 destinations, way back to the ERP. Same tokens/theme as the ERP. */
export function CrmShell({ companyName, children }: { companyName: string; children: ReactNode }) {
  const pathname = usePathname()
  const crm = useCrmMaybe()
  const now = useNow(60_000)
  const overdue = crm ? crmMetrics(crm, now).overdueTasks : 0
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`))
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a href="#crm-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:px-6">
          <MzLink href="/crm" className="flex shrink-0 items-center gap-2 font-display text-base font-bold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">
              <Handshake className="size-4" />
            </span>
            <span className="hidden sm:inline">SeuMei CRM</span>
          </MzLink>
          <span className="hidden min-w-0 truncate text-sm text-muted-foreground md:inline">· {companyName}</span>
          <Badge tone="simulation" className="hidden lg:inline-flex">
            Demonstrativo
          </Badge>
          <nav aria-label="CRM" className="ml-auto hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <MzLink
                key={n.href}
                href={n.href}
                aria-current={active(n.href, 'exact' in n ? n.exact : false) ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors [&_svg]:size-4',
                  active(n.href, 'exact' in n ? n.exact : false) ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                <n.icon aria-hidden="true" />
                {n.label}
                {n.href === '/crm/tasks' && overdue > 0 && (
                  <span className="rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-background tabular-nums">
                    {overdue}
                    <span className="sr-only"> atrasadas</span>
                  </span>
                )}
              </MzLink>
            ))}
          </nav>
          <MzLink href="/erp" className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-accent md:ml-2">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <Boxes className="size-4" aria-hidden="true" />
            <span>ERP</span>
          </MzLink>
        </div>
      </header>
      <main id="crm-main" className="flex-1 pb-24 md:pb-0">
        {children}
      </main>
      <nav aria-label="CRM" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map((n) => {
          const on = active(n.href, 'exact' in n ? n.exact : false)
          return (
            <MzLink key={n.href} href={n.href} aria-current={on ? 'page' : undefined} className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', on ? 'text-foreground' : 'text-muted-foreground')}>
              <span className="relative">
                <n.icon className="size-5" aria-hidden="true" />
                {n.href === '/crm/tasks' && overdue > 0 && <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-destructive" aria-hidden="true" />}
              </span>
              {n.label}
            </MzLink>
          )
        })}
      </nav>
    </div>
  )
}

export function CrmNotInstalled() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-muted" aria-hidden="true">
        <Handshake className="size-7" />
      </span>
      <h1 className="text-balance font-display text-3xl font-bold tracking-tight">O SeuMei CRM ainda não está instalado</h1>
      <p className="text-pretty leading-relaxed text-muted-foreground">
        Funil de oportunidades, tarefas e histórico de conversas com cada cliente. Ele lê os clientes do seu ERP: nada é cadastrado duas vezes.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <MzLink href="/erp/settings/apps" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Instalar em Aplicativos
        </MzLink>
        <MzLink href="/erp" className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-accent">
          Voltar ao ERP
        </MzLink>
      </div>
    </main>
  )
}
