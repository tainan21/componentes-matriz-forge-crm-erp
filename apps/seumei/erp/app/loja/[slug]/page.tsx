import type { Metadata } from 'next'
import { PublicStore } from '@/screens/public/public-store'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return { title: { absolute: decodeURIComponent(slug) }, robots: { index: false } }
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PublicStore slug={decodeURIComponent(slug)} />
}
