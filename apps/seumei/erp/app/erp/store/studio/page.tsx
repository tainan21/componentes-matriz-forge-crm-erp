import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StoreStudioScreen } from '@/screens/erp/store-studio/store-studio-screen'

export const metadata: Metadata = { title: 'Store Studio' }

export default function Page() {
  return (
    <Suspense>
      <StoreStudioScreen />
    </Suspense>
  )
}
