import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomersDuplicates } from '@/screens/erp/relationship/customers-extra'

export const metadata: Metadata = { title: 'Cadastros duplicados' }

export default function Page() {
  return (
    <Suspense>
      <CustomersDuplicates />
    </Suspense>
  )
}
