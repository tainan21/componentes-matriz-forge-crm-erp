import type { Metadata } from 'next'
import { Suspense } from 'react'
import { TransferDetail } from '@/screens/erp/supply/locations-screens'

export const metadata: Metadata = { title: 'Transferência' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <TransferDetail id={id} />
    </Suspense>
  )
}
