import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DevicesScreen } from '@/screens/erp/system/devices-integrations'

export const metadata: Metadata = { title: 'Dispositivos' }

export default function Page() {
  return (
    <Suspense>
      <DevicesScreen />
    </Suspense>
  )
}
