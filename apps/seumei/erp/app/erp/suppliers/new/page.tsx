import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SupplierNew } from '@/screens/erp/supply/suppliers-screens'

export const metadata: Metadata = { title: 'Novo fornecedor' }

export default function Page() {
  return (
    <Suspense>
      <SupplierNew />
    </Suspense>
  )
}
