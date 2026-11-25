import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PickupDisplay } from '@/screens/erp/orders/service-screens'

export const metadata: Metadata = { title: 'Display de retirada' }

export default function Page() {
  return (
    <Suspense>
      <PickupDisplay />
    </Suspense>
  )
}
