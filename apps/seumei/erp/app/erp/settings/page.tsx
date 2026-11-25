import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsHub } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Configurações' }

export default function Page() {
  return (
    <Suspense>
      <SettingsHub />
    </Suspense>
  )
}
