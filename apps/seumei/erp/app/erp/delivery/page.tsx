import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DeliveryScreen } from '@/screens/erp/operations/delivery-screens'

export const metadata: Metadata = { title: 'Delivery' }

export default function Page() {
  return (
    <Suspense>
      <DeliveryScreen />
    </Suspense>
  )
}
