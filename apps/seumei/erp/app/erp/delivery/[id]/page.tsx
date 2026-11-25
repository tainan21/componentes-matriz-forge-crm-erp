import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DeliveryDetail } from '@/screens/erp/operations/delivery-screens'

export const metadata: Metadata = { title: 'Entrega' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <DeliveryDetail id={id} />
    </Suspense>
  )
}
