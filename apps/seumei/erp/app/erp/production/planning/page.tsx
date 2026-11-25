import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductionPlanning } from '@/screens/erp/production/production-screens'

export const metadata: Metadata = { title: 'Planejamento de produção' }

export default function Page() {
  return (
    <Suspense>
      <ProductionPlanning />
    </Suspense>
  )
}
