import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomersList } from '@/screens/erp/relationship/customers-screens'

export const metadata: Metadata = { title: 'Clientes' }

export default function Page() {
  return (
    <Suspense>
      <CustomersList />
    </Suspense>
  )
}
