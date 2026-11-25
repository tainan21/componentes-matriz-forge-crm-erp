import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ReportsScreen } from '@/screens/erp/finance/reports-screen'

export const metadata: Metadata = { title: 'Relatórios' }

export default function Page() {
  return (
    <Suspense>
      <ReportsScreen />
    </Suspense>
  )
}
