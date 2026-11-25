import type { Metadata } from 'next'
import { Suspense } from 'react'
import { IntegrationsScreen } from '@/screens/erp/system/devices-integrations'

export const metadata: Metadata = { title: 'Integrações' }

export default function Page() {
  return (
    <Suspense>
      <IntegrationsScreen />
    </Suspense>
  )
}
