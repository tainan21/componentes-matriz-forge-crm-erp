'use client'

import { Check, Copy, ExternalLink, Link2, Loader2, MousePointerClick, QrCode, Trash2 } from 'lucide-react'
import { useOptimistic, useState, useTransition } from 'react'
import { createLink, removeLink } from '../../../../app/erp/links/actions'
import type { ShortLink } from '@/domain/edge/memory'
import { PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const nf = new Intl.NumberFormat('pt-BR')

export function LinksScreen({ links, origin }: { links: ShortLink[]; origin: string }) {
  const { toast } = useToast()
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [list, removeOptimistic] = useOptimistic(links, (cur, gone: string) => cur.filter((l) => l.slug !== gone))
  const total = links.reduce((t, l) => t + l.clicks, 0)
  const top = links.reduce<ShortLink | null>((a, l) => (!a || l.clicks > a.clicks ? l : a), null)

  const short = (s: string) => `${origin}/l/${s}`
  const copy = (s: string) => {
    void navigator.clipboard?.writeText(short(s)).catch(() => {})
    setCopied(s)
    setTimeout(() => setCopied((c) => (c === s ? null : c)), 1500)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const r = await createLink({ url, title, slug })
      if (!r.ok) return setError(r.error)
      setError(null)
      setUrl('')
      setTitle('')
      setSlug('')
      copy(r.slug)
      toast({ title: 'Link criado e copiado', description: short(r.slug), tone: 'success' })
    })
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Links"
        description="Encurte qualquer endereço e cole na bio do Instagram, TikTok ou WhatsApp. Cada clique aparece na Telemetria."
        leading={<span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Link2 className="size-5" aria-hidden="true" /></span>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <Field label="Para onde o link leva" required error={error ?? undefined}>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="seumei.app/loja/sua-loja" inputMode="url" autoComplete="url" required className="h-12 text-base" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome (para você)">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cardápio da semana" />
              </Field>
              <Field label="Apelido (opcional)" hint={`${origin.replace(/^https?:\/\//, '')}/l/${slug || 'gerado'}`}>
                <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="natal" maxLength={40} />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={pending || !url.trim()}>
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null} Encurtar
              </Button>
            </div>
          </form>

          <Panel title={`Seus links · ${list.length}`} flush>
            <ul className="divide-y divide-border">
              {list.map((l) => (
                <li key={l.slug} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium text-foreground">{l.title}</span>
                    <a href={short(l.slug)} target="_blank" rel="noreferrer" className="truncate font-mono text-sm text-primary hover:underline">/l/{l.slug}</a>
                    <span className="truncate text-xs text-muted-foreground">{l.url}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral"><MousePointerClick className="size-3" aria-hidden="true" /> {nf.format(l.clicks)}</Badge>
                    <Button variant="ghost" size="sm" onClick={() => copy(l.slug)} aria-label={`Copiar ${l.slug}`}>
                      {copied === l.slug ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                    </Button>
                    <a href={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(short(l.slug))}`} target="_blank" rel="noreferrer" aria-label={`QR code de ${l.slug}`} className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                      <QrCode className="size-4" aria-hidden="true" />
                    </a>
                    <a href={l.url} target="_blank" rel="noreferrer" aria-label="Abrir destino" className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Excluir ${l.slug}`}
                      onClick={() => start(async () => { removeOptimistic(l.slug); await removeLink(l.slug) })}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
              {list.length === 0 ? <li className="px-5 py-10 text-center text-sm text-muted-foreground">Nenhum link ainda. Crie o primeiro acima.</li> : null}
            </ul>
          </Panel>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5">
            <span className="text-sm text-muted-foreground">Cliques no total</span>
            <span className="text-4xl font-semibold tabular-nums tracking-tight text-foreground">{nf.format(total)}</span>
            {top ? <span className="text-xs text-muted-foreground">Campeão: <span className="text-foreground">{top.title}</span></span> : null}
          </div>
          <BioPreview links={list} />
        </aside>
      </div>
    </PageLayout>
  )
}

function BioPreview({ links }: { links: ShortLink[] }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[2rem] border-[6px] border-foreground/90 bg-gradient-to-b from-primary/25 to-background p-5">
      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Prévia da bio</span>
      <span className="size-14 rounded-full bg-primary" aria-hidden="true" />
      <div className="flex w-full flex-col gap-2">
        {links.slice(0, 5).map((l, i) => (
          <span key={l.slug} className={cn('truncate rounded-xl border border-border bg-background/80 px-4 py-2.5 text-center text-sm font-medium text-foreground backdrop-blur', i === 0 && 'border-primary')}>
            {l.title}
          </span>
        ))}
      </div>
    </div>
  )
}
