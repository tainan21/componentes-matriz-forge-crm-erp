import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductExport } from '@/screens/erp/products/product-transfer'

export const metadata: Metadata = { title: 'Exportar produtos' }

export default function Page() {
  return (
    <Suspense>
      <ProductExport />
    </Suspense>
  )
}
