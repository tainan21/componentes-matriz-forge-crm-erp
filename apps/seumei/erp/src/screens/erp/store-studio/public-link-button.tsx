'use client'

import { Check, Copy, ExternalLink, Globe, Loader2 } from 'lucide-react'
import { useState } from 'react'
import type { StoreCatalog } from '@/domain/store/catalog'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import { encodeStoreSnapshot, publicStorePath } from '@/domain/store/public-snapshot'
import { Button } from '@matriz/primitives'
import type { StoreInfo } from './storefront/context'

interface Props {
  slug: string
  config: StoreExperienceConfig
  catalog: StoreCatalog
  info: StoreInfo
}

export function PublicLinkButton({ slug, config, catalog, info }: Props) {
  const [url, setUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const generate = async () => {
    setBusy(true)
    try {
      const payload = await encodeStoreSnapshot({ slug, publishedAt: new Date().toISOString(), config, catalog, info })
      setUrl(`${window.location.origin}${publicStorePath(slug, payload)}`)
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    if (!url) return
    await navigator.clipboard.writeText(url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  if (!url) {
    return (
      <Button variant="primary" onClick={generate} disabled={busy} icon={busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Globe aria-hidden="true" />}>
        Publicar link público
      </Button>
    )
  }
  return (
    <div className="flex items-center gap-1 rounded-xl border border-success/40 bg-success/10 p-1 pl-3" role="status">
      <span className="max-w-56 truncate font-mono text-xs text-foreground" title={url}>{url.split('#')[0]}</span>
      <Button size="sm" variant="ghost" onClick={copy} aria-label="Copiar link">{copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}</Button>
      <a href={url} target="_blank" rel="noreferrer" aria-label="Abrir loja pública" className="inline-flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-muted"><ExternalLink className="size-4" aria-hidden="true" /></a>
    </div>
  )
}
