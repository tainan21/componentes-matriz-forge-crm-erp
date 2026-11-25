import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FinanceScreen } from '@/screens/erp/finance/finance-screens'

export const metadata: Metadata = { title: 'Financeiro' }

export default function Page() {
  return (
    <Suspense>
      <FinanceScreen />
    </Suspense>
  )
}
