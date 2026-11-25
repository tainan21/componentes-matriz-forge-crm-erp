import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProfessionalsScreen } from '@/screens/erp/services/catalog-screens'

export const metadata: Metadata = { title: 'Profissionais' }

export default function Page() {
  return (
    <Suspense>
      <ProfessionalsScreen />
    </Suspense>
  )
}
