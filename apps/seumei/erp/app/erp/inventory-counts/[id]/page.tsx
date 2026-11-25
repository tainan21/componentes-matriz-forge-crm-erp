import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CountSessionScreen } from '@/screens/erp/supply/inventory-screens'

export const metadata: Metadata = { title: 'Contagem' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <CountSessionScreen countId={id} />
    </Suspense>
  )
}
