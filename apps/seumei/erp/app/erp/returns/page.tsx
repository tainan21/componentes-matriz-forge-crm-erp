import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ReturnsScreen } from '@/screens/erp/orders/cash-returns'

export const metadata: Metadata = { title: 'Devoluções' }

export default function Page() {
  return (
    <Suspense>
      <ReturnsScreen />
    </Suspense>
  )
}
