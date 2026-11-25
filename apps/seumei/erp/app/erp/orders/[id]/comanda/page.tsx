import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OrderComanda } from '@/screens/erp/orders/order-detail'

export const metadata: Metadata = { title: 'Comanda' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <OrderComanda orderId={id} />
    </Suspense>
  )
}
