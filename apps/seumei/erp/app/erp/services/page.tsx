import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ServicesScreen } from '@/screens/erp/services/catalog-screens'

export const metadata: Metadata = { title: 'Serviços' }

export default function Page() {
  return (
    <Suspense>
      <ServicesScreen />
    </Suspense>
  )
}
