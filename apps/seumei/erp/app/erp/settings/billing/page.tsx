import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SettingsBilling } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Plano' }

export default function Page() {
  return (
    <Suspense>
      <SettingsBilling />
    </Suspense>
  )
}
