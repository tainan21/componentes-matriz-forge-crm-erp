import type { Metadata } from 'next'
import { Suspense } from 'react'
import { KitchenScreen } from '@/screens/erp/orders/service-screens'

export const metadata: Metadata = { title: 'Cozinha' }

export default function Page() {
  return (
    <Suspense>
      <KitchenScreen />
    </Suspense>
  )
}
