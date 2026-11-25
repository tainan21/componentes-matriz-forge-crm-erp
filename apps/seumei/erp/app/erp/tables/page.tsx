import type { Metadata } from 'next'
import { Suspense } from 'react'
import { TablesScreen } from '@/screens/erp/operations/dining-screens'

export const metadata: Metadata = { title: 'Salão' }

export default function Page() {
  return (
    <Suspense>
      <TablesScreen />
    </Suspense>
  )
}
