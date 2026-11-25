import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomersImport } from '@/screens/erp/relationship/customers-screens'

export const metadata: Metadata = { title: 'Importar clientes' }

export default function Page() {
  return (
    <Suspense>
      <CustomersImport />
    </Suspense>
  )
}
