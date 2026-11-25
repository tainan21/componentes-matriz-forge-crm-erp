import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OrdersList } from '@/screens/erp/orders/orders-list'

export const metadata: Metadata = { title: 'Pedidos' }

export default function Page() {
  return (
    <Suspense>
      <OrdersList />
    </Suspense>
  )
}
