import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StockItemPurchase } from '@/screens/erp/supply/stock-screens'

export const metadata: Metadata = { title: 'Reposição' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <StockItemPurchase ingredientId={id} />
    </Suspense>
  )
}
