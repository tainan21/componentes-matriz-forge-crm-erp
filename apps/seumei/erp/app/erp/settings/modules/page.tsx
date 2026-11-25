import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsModules } from '@/screens/erp/settings/modules-screen'

export const metadata: Metadata = { title: 'Módulos' }

export default function Page() {
  return (
    <Suspense>
      <SettingsModules />
    </Suspense>
  )
}
