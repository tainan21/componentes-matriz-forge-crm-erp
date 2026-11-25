import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PurchasesList } from '@/screens/erp/supply/purchases-screens'

export const metadata: Metadata = { title: 'Compras' }

export default function Page() {
  return (
    <Suspense>
      <PurchasesList />
    </Suspense>
  )
}
