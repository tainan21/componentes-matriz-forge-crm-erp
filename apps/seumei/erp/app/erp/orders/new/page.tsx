import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PosScreen } from '@/screens/erp/orders/pos-screen'

export const metadata: Metadata = { title: 'Nova venda' }

export default function Page() {
  return (
    <Suspense>
      <PosScreen />
    </Suspense>
  )
}
