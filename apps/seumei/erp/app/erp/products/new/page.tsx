import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductNew } from '@/screens/erp/products/product-new'

export const metadata: Metadata = { title: 'Novo produto' }

export default function Page() {
  return (
    <Suspense>
      <ProductNew />
    </Suspense>
  )
}
