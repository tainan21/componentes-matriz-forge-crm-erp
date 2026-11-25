import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsOperations } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Operação' }

export default function Page() {
  return (
    <Suspense>
      <SettingsOperations />
    </Suspense>
  )
}
