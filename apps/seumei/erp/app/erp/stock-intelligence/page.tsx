import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StockIntelligence } from '@/screens/erp/supply/inventory-screens'

export const metadata: Metadata = { title: 'Inteligência de estoque' }

export default function Page() {
  return (
    <Suspense>
      <StockIntelligence />
    </Suspense>
  )
}
