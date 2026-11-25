import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DemoScreen } from '@/screens/erp/system/experience-screens'

export const metadata: Metadata = { title: 'Demonstração' }

export default function Page() {
  return (
    <Suspense>
      <DemoScreen />
    </Suspense>
  )
}
