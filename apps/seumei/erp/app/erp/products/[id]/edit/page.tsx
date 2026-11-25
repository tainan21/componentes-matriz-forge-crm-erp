import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductDetail } from '@/screens/erp/products/product-detail'

export const metadata: Metadata = { title: 'Editar produto' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <ProductDetail productId={id} />
    </Suspense>
  )
}
