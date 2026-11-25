import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NotificationsScreen } from '@/screens/erp/system/notifications-audit'

export const metadata: Metadata = { title: 'Notificações' }

export default function Page() {
  return (
    <Suspense>
      <NotificationsScreen />
    </Suspense>
  )
}
