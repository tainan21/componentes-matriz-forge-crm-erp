import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StoreScreen } from '@/screens/erp/system/store-screen'

export const metadata: Metadata = { title: 'Loja' }

export default function Page() {
  return (
    <Suspense>
      <StoreScreen />
    </Suspense>
  )
}
