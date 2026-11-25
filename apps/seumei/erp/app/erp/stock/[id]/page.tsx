import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StockItemDetail } from '@/screens/erp/supply/stock-screens'

export const metadata: Metadata = { title: 'Item de estoque' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <StockItemDetail ingredientId={id} />
    </Suspense>
  )
}
