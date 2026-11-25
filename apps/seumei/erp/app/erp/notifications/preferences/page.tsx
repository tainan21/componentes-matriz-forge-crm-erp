import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NotificationPreferences } from '@/screens/erp/system/notifications-audit'

export const metadata: Metadata = { title: 'Preferências de notificação' }

export default function Page() {
  return (
    <Suspense>
      <NotificationPreferences />
    </Suspense>
  )
}
