import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CountsList } from '@/screens/erp/supply/inventory-screens'

export const metadata: Metadata = { title: 'Contagens' }

export default function Page() {
  return (
    <Suspense>
      <CountsList />
    </Suspense>
  )
}
