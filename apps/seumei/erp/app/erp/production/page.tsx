import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ProductionBench } from '@/screens/erp/production/production-screens'

export const metadata: Metadata = { title: 'Produção' }

export default function Page() {
  return (
    <Suspense>
      <ProductionBench />
    </Suspense>
  )
}
