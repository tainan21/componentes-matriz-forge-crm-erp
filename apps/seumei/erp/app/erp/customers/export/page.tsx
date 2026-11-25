import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomersExport } from '@/screens/erp/relationship/customers-extra'

export const metadata: Metadata = { title: 'Exportar clientes' }

export default function Page() {
  return (
    <Suspense>
      <CustomersExport />
    </Suspense>
  )
}
