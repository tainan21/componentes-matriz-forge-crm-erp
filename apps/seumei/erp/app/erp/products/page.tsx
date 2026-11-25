import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductsList } from '@/screens/erp/products/products-list'

export const metadata: Metadata = { title: 'Catálogo' }

export default function Page() {
  return (
    <Suspense>
      <ProductsList />
    </Suspense>
  )
}
