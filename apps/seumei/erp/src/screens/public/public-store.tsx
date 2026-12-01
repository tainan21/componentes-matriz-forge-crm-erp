'use client'

import { Store } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { type PublicStoreSnapshot, decodeStoreSnapshot } from '@/domain/store/public-snapshot'
import { Storefront } from '@/screens/erp/store-studio/storefront/storefront'

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
const subscribeWidth = (cb: () => void) => {
  const mq = window.matchMedia('(min-width: 768px)')
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

type State = { status: 'loading' } | { status: 'ready'; snapshot: PublicStoreSnapshot } | { status: 'missing' }

export function PublicStore({ slug }: { slug: string }) {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => '')
  const desktop = useSyncExternalStore(subscribeWidth, () => window.matchMedia('(min-width: 768px)').matches, () => false)
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let alive = true
    if (!hash) {
      setState({ status: 'missing' })
      return
    }
    decodeStoreSnapshot(hash).then((snapshot) => {
      if (!alive) return
      setState(snapshot ? { status: 'ready', snapshot } : { status: 'missing' })
      if (snapshot) {
        document.title = snapshot.info.name
        navigator.sendBeacon?.('/api/t', JSON.stringify({ surface: 'store', kind: 'view', href: `${location.origin}${location.pathname}${location.search}`, referrer: document.referrer || null }))
      }
    })
    return () => {
      alive = false
    }
  }, [hash, slug])

  if (state.status === 'loading') {
    return <div className="flex min-h-dvh items-center justify-center bg-background" aria-busy="true"><span className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" /></div>
  }
  if (state.status === 'missing') {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Store className="size-6" aria-hidden="true" /></span>
        <h1 className="text-2xl font-semibold text-balance text-foreground">Esta loja ainda não abriu as portas</h1>
        <p className="max-w-sm text-pretty text-muted-foreground">O link de <span className="font-mono">{slug}</span> está incompleto ou foi gerado antes da última publicação. Peça um novo link ao lojista.</p>
      </main>
    )
  }
  return (
    <div className="h-dvh w-full">
      <Storefront config={state.snapshot.config} catalog={state.snapshot.catalog} info={state.snapshot.info} device={desktop ? 'desktop' : 'mobile'} />
    </div>
  )
}
