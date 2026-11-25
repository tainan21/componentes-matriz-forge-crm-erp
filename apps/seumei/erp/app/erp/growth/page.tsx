import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CrmScreen } from '@/screens/erp/relationship/crm-screens'

export const metadata: Metadata = { title: 'Crescimento' }

export default function Page() {
  return (
    <Suspense>
      <CrmScreen entry="growth" />
    </Suspense>
  )
}
