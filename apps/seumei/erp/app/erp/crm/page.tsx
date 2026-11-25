import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CrmScreen } from '@/screens/erp/relationship/crm-screens'

export const metadata: Metadata = { title: 'CRM' }

export default function Page() {
  return (
    <Suspense>
      <CrmScreen />
    </Suspense>
  )
}
