import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsBusiness } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Negócio' }

export default function Page() {
  return (
    <Suspense>
      <SettingsBusiness />
    </Suspense>
  )
}
