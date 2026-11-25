import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AppointmentsScreen } from '@/screens/erp/services/agenda-screens'

export const metadata: Metadata = { title: 'Atendimentos' }

export default function Page() {
  return (
    <Suspense>
      <AppointmentsScreen />
    </Suspense>
  )
}
