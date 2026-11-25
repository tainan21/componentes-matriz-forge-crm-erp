import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CustomerDetail } from '@/screens/erp/relationship/customers-screens'

export const metadata: Metadata = { title: 'Cliente' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <CustomerDetail customerId={id} />
    </Suspense>
  )
}
