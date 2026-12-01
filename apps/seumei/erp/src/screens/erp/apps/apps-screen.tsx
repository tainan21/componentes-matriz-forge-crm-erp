'use client'

import { ArrowUpRight, BarChart3, BookOpen, CalendarDays, ClipboardList, CreditCard, Grid3x3, Link2, MessagesSquare, Percent, Plug, Search, Store, Users, Wrench } from 'lucide-react'
import Link from 'next/link'
import { useDeferredValue, useState } from 'react'
import { PageHeader, PageLayout } from '@matriz/blocks'
import { Input } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

type Cat = 'vender' | 'operar' | 'gerir' | 'crescer'

interface AppTile {
  id: string
  name: string
  blurb: string
  href: string
  icon: typeof Store
  cat: Cat
  tint: string
  badge?: string
}

const APPS: AppTile[] = [
  { id: 'store', name: 'Loja online', blurb: 'Vitrine pública e publicação', href: '/erp/store', icon: Store, cat: 'vender', tint: 'from-primary/30 to-primary/5 text-primary' },
  { id: 'links', name: 'Links', blurb: 'Encurtador para a bio', href: '/erp/links', icon: Link2, cat: 'crescer', tint: 'from-chart-2/30 to-chart-2/5 text-chart-2', badge: 'Novo' },
  { id: 'telemetry', name: 'Telemetria', blurb: 'Visitas, origens e funil', href: '/erp/telemetry', icon: BarChart3, cat: 'crescer', tint: 'from-chart-3/30 to-chart-3/5 text-chart-3', badge: 'Novo' },
  { id: 'crm', name: 'CRM', blurb: 'Clientes, chat e funil', href: '/crm', icon: MessagesSquare, cat: 'vender', tint: 'from-chart-4/30 to-chart-4/5 text-chart-4' },
  { id: 'service-orders', name: 'Ordens de serviço', blurb: 'Entrada, orçamento e entrega', href: '/erp/service-orders', icon: Wrench, cat: 'operar', tint: 'from-chart-5/30 to-chart-5/5 text-chart-5', badge: 'Novo' },
  { id: 'variants', name: 'Grade de variantes', blurb: 'Tamanho × cor com estoque', href: '/erp/variants', icon: Grid3x3, cat: 'operar', tint: 'from-primary/30 to-primary/5 text-primary', badge: 'Novo' },
  { id: 'dre', name: 'DRE simplificado', blurb: 'Lucro do mês em uma tela', href: '/erp/dre', icon: ClipboardList, cat: 'gerir', tint: 'from-chart-2/30 to-chart-2/5 text-chart-2', badge: 'Novo' },
  { id: 'markup', name: 'Markup', blurb: 'Preço certo a partir do custo', href: '/erp/markup', icon: Percent, cat: 'gerir', tint: 'from-chart-3/30 to-chart-3/5 text-chart-3', badge: 'Novo' },
  { id: 'finance', name: 'Financeiro', blurb: 'Contas e lançamentos', href: '/erp/finance', icon: BookOpen, cat: 'gerir', tint: 'from-chart-4/30 to-chart-4/5 text-chart-4' },
  { id: 'agenda', name: 'Agenda', blurb: 'Horários e atendimentos', href: '/erp/agenda', icon: CalendarDays, cat: 'operar', tint: 'from-chart-5/30 to-chart-5/5 text-chart-5' },
  { id: 'team', name: 'Equipe', blurb: 'Membros, convites e papéis', href: '/erp/team', icon: Users, cat: 'gerir', tint: 'from-primary/30 to-primary/5 text-primary' },
  { id: 'billing', name: 'Assinatura', blurb: 'Plano e pagamento (Stripe)', href: '/erp/billing', icon: CreditCard, cat: 'gerir', tint: 'from-chart-2/30 to-chart-2/5 text-chart-2' },
  { id: 'integrations', name: 'Integrações', blurb: 'Google, Meta, iFood…', href: '/erp/integrations', icon: Plug, cat: 'crescer', tint: 'from-chart-3/30 to-chart-3/5 text-chart-3' },
]

const CATS: { id: Cat | 'all'; label: string }[] = [
  { id: 'all', label: 'Todos' }, { id: 'vender', label: 'Vender' }, { id: 'operar', label: 'Operar' }, { id: 'gerir', label: 'Gerir' }, { id: 'crescer', label: 'Crescer' },
]

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function AppsScreen() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Cat | 'all'>('all')
  const dq = useDeferredValue(q)
  const list = APPS.filter((a) => (cat === 'all' || a.cat === cat) && (!dq || norm(`${a.name} ${a.blurb}`).includes(norm(dq))))
  const fresh = APPS.filter((a) => a.badge)

  return (
    <PageLayout width="wide">
      <PageHeader title="Aplicativos" description="Tudo o que o SeuMei faz, em um lugar. Abra, fixe no menu ou descubra o que ainda não usa." />

      <div className="flex flex-col gap-8">
        <section aria-labelledby="new-apps" className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-primary/20 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col gap-5">
            <h2 id="new-apps" className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Chegou agora</h2>
            <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
              {fresh.map((a) => (
                <Link key={a.id} href={a.href} className="group flex w-56 shrink-0 flex-col gap-4 rounded-2xl border border-border bg-background/60 p-4 backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40">
                  <span className={cn('flex size-11 items-center justify-center rounded-xl bg-gradient-to-br', a.tint)}><a.icon className="size-5" aria-hidden="true" /></span>
                  <span className="flex flex-col gap-0.5">
                    <span className="flex items-center justify-between text-sm font-semibold text-foreground">{a.name}<ArrowUpRight className="size-4 opacity-0 transition group-hover:opacity-100" aria-hidden="true" /></span>
                    <span className="text-xs text-muted-foreground">{a.blurb}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Categorias" className="flex gap-1 overflow-x-auto rounded-xl bg-muted p-1">
            {CATS.map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} type="button" onClick={() => setCat(c.id)} className={cn('rounded-lg px-3 py-1.5 text-sm font-medium transition', cat === c.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar aplicativo" aria-label="Buscar aplicativo" className="pl-9" />
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={a.href} className="group flex h-full flex-col items-center gap-3 rounded-2xl p-4 text-center transition hover:bg-muted/60 focus-visible:bg-muted/60">
                <span className={cn('relative flex size-16 items-center justify-center rounded-[1.25rem] bg-gradient-to-br shadow-sm ring-1 ring-border transition group-hover:scale-105', a.tint)}>
                  <a.icon className="size-7" aria-hidden="true" />
                  {a.badge ? <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{a.badge}</span> : null}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">{a.name}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{a.blurb}</span>
                </span>
              </Link>
            </li>
          ))}
          {list.length === 0 ? <li className="col-span-full py-12 text-center text-sm text-muted-foreground">Nada encontrado para “{q}”.</li> : null}
        </ul>
      </div>
    </PageLayout>
  )
}
