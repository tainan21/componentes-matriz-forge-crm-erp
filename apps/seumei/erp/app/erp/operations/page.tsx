import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OperationsScreen } from '@/screens/erp/system/experience-screens'

export const metadata: Metadata = { title: 'Operações do dia' }

export default function Page() {
  return (
    <Suspense>
      <OperationsScreen />
    </Suspense>
  )
}
