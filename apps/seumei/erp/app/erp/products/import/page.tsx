import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductImport } from '@/screens/erp/products/product-transfer'

export const metadata: Metadata = { title: 'Importar produtos' }

export default function Page() {
  return (
    <Suspense>
      <ProductImport />
    </Suspense>
  )
}
