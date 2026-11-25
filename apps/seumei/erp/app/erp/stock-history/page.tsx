import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StockHistory } from '@/screens/erp/supply/inventory-screens'

export const metadata: Metadata = { title: 'Histórico de estoque' }

export default function Page() {
  return (
    <Suspense>
      <StockHistory />
    </Suspense>
  )
}
