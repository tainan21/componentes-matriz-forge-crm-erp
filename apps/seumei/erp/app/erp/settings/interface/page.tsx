import type { Metadata } from 'next'
import { Suspense } from 'react'
import { InterfaceScreen } from '@/screens/erp/settings/interface-screen'

export const metadata: Metadata = { title: 'Interface' }

export default function Page() {
  return (
    <Suspense>
      <InterfaceScreen />
    </Suspense>
  )
}
