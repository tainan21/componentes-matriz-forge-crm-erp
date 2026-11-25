import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StockOverview } from '@/screens/erp/supply/stock-screens'

export const metadata: Metadata = { title: 'Estoque' }

export default function Page() {
  return (
    <Suspense>
      <StockOverview />
    </Suspense>
  )
}
