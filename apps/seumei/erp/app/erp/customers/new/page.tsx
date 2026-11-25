import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomerNew } from '@/screens/erp/relationship/customers-extra'

export const metadata: Metadata = { title: 'Novo cliente' }

export default function Page() {
  return (
    <Suspense>
      <CustomerNew />
    </Suspense>
  )
}
