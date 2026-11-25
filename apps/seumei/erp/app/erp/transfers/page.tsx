import type { Metadata } from 'next'
import { Suspense } from 'react'
import { TransfersScreen } from '@/screens/erp/supply/locations-screens'

export const metadata: Metadata = { title: 'Transferências' }

export default function Page() {
  return (
    <Suspense>
      <TransfersScreen />
    </Suspense>
  )
}
