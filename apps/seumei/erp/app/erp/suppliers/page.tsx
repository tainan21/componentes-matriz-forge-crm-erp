import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SuppliersList } from '@/screens/erp/supply/suppliers-screens'

export const metadata: Metadata = { title: 'Fornecedores' }

export default function Page() {
  return (
    <Suspense>
      <SuppliersList />
    </Suspense>
  )
}
