import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AutomationsScreen } from '@/screens/erp/relationship/crm-screens'

export const metadata: Metadata = { title: 'Automações' }

export default function Page() {
  return (
    <Suspense>
      <AutomationsScreen />
    </Suspense>
  )
}
