'use client'

import { ArrowLeft, ArrowRight, Check, Copy, CornerDownLeft, Home, Search, Sparkles } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { type RouteCandidate, filterRoutes, suggestRoutes } from '@/domain/navigation/not-found'
import { cn, MzLink } from '@matriz/react-utils'

const REASON: Record<string, string> = { typo: 'Parece um erro de digitação', segment: 'Caminho parecido', keyword: 'Assunto relacionado', parent: 'Mesma área' }

export function SmartNotFound({ app, home, candidates }: { app: 'ERP' | 'CRM' | 'SeuMei'; home: string; candidates: RouteCandidate[] }) {
  const pathname = usePathname() ?? '/'
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const suggestions = useMemo(() => suggestRoutes(pathname, candidates), [pathname, candidates])
  const results = useMemo(() => filterRoutes(query, candidates), [query, candidates])
  const best = suggestions[0]

  const copy = async () => {
    await navigator.clipboard?.writeText(`${window.location.origin}${pathname}`).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="relative flex min-h-[calc(100dvh-8rem)] w-full items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background:radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)]" />
      <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative flex w-full max-w-2xl flex-col gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <span className="inline-flex size-1.5 rounded-full bg-primary" />
            {app} · erro 404
          </div>
          <h1 className="text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight text-foreground md:text-6xl">
            Essa página saiu do <span className="text-primary">mapa</span>.
          </h1>
          <p className="max-w-prose text-pretty text-base leading-relaxed text-muted-foreground">
            O endereço <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-sm text-foreground">{pathname}</code> não existe ou mudou de lugar.
            {best ? ' Analisamos o caminho e separamos os destinos mais prováveis.' : ' Procure abaixo o que você queria abrir.'}
          </p>
        </div>

        {best ? (
          <button
            type="button"
            onClick={() => router.push(best.href)}
            className="group flex items-center gap-4 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-left transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs font-medium text-primary">Você quis dizer</span>
              <span className="truncate text-lg font-semibold text-foreground">{best.label}</span>
              <span className="truncate font-mono text-xs text-muted-foreground">{best.href}</span>
            </span>
            <ArrowRight className="size-5 text-primary transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </button>
        ) : null}

        {suggestions.length > 1 ? (
          <section aria-labelledby="nf-more" className="flex flex-col gap-2">
            <h2 id="nf-more" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Outros destinos prováveis
            </h2>
            <ul className="grid gap-2 sm:grid-cols-3">
              {suggestions.slice(1).map((s) => (
                <li key={s.href}>
                  <MzLink href={s.href} className="flex h-full flex-col gap-1 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-muted">
                    <span className="text-sm font-medium text-foreground">{s.label}</span>
                    <span className="text-xs text-muted-foreground">{REASON[s.reason]}</span>
                  </MzLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="flex flex-col gap-2">
          <label htmlFor="nf-search" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Procurar no {app}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="nf-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && results[0]) router.push(results[0].href)
              }}
              placeholder="Pedidos, estoque, clientes…"
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-border bg-card pl-10 pr-12 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
            <CornerDownLeft className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          </div>
          {query ? (
            <ul className={cn('flex flex-col overflow-hidden rounded-xl border border-border bg-card', !results.length && 'p-4')} aria-live="polite">
              {results.length ? (
                results.map((r) => (
                  <li key={r.href} className="border-b border-border last:border-0">
                    <MzLink href={r.href} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted">
                      <span className="font-medium text-foreground">{r.label}</span>
                      <span className="text-xs text-muted-foreground">{r.group}</span>
                    </MzLink>
                  </li>
                ))
              ) : (
                <li className="text-sm text-muted-foreground">Nada encontrado para “{query}”.</li>
              )}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => router.back()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted">
            <ArrowLeft className="size-4" aria-hidden="true" /> Voltar
          </button>
          <MzLink href={home} className="inline-flex h-10 items-center gap-2 rounded-lg bg-foreground px-4 text-sm font-medium text-background hover:opacity-90">
            <Home className="size-4" aria-hidden="true" /> Ir para o início
          </MzLink>
          <button type="button" onClick={copy} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground">
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'Link copiado' : 'Copiar link quebrado'}
          </button>
        </div>
      </div>
    </div>
  )
}
