import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { listLinks } from '@/domain/edge/memory'
import { LinksScreen } from '@/screens/erp/links/links-screen'

export const metadata: Metadata = { title: 'Links' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return <LinksScreen links={listLinks()} origin={`${proto}://${host}`} />
}
