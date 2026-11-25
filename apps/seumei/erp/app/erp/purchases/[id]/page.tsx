import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PurchaseDetail } from '@/screens/erp/supply/purchases-screens'

export const metadata: Metadata = { title: 'Compra' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <PurchaseDetail purchaseId={id} />
    </Suspense>
  )
}
