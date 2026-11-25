import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PurchaseNew } from '@/screens/erp/supply/purchases-screens'

export const metadata: Metadata = { title: 'Nova compra' }

export default function Page() {
  return (
    <Suspense>
      <PurchaseNew />
    </Suspense>
  )
}
