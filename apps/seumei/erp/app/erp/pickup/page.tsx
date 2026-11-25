import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PickupScreen } from '@/screens/erp/orders/service-screens'

export const metadata: Metadata = { title: 'Retirada' }

export default function Page() {
  return (
    <Suspense>
      <PickupScreen />
    </Suspense>
  )
}
