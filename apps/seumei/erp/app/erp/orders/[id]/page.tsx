import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OrderDetail } from '@/screens/erp/orders/order-detail'

export const metadata: Metadata = { title: 'Pedido' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <OrderDetail orderId={id} />
    </Suspense>
  )
}
