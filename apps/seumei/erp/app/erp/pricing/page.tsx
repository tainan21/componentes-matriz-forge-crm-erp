import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PricingStudio } from '@/screens/erp/products/pricing-studio'

export const metadata: Metadata = { title: 'Preços e margens' }

export default function Page() {
  return (
    <Suspense>
      <PricingStudio />
    </Suspense>
  )
}
