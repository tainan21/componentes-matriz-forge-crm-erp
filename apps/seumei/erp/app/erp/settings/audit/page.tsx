import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuditScreen } from '@/screens/erp/system/notifications-audit'

export const metadata: Metadata = { title: 'Auditoria' }

export default function Page() {
  return (
    <Suspense>
      <AuditScreen />
    </Suspense>
  )
}
