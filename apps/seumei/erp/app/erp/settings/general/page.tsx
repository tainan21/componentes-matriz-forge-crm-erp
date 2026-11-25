import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsGeneral } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Empresa' }

export default function Page() {
  return (
    <Suspense>
      <SettingsGeneral />
    </Suspense>
  )
}
