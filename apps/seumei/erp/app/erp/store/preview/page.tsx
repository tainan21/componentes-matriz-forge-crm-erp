import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StorePreviewScreen } from '@/screens/erp/system/store-preview'

export const metadata: Metadata = { title: 'Prévia da loja' }

export default function Page() {
  return (
    <Suspense>
      <StorePreviewScreen />
    </Suspense>
  )
}
