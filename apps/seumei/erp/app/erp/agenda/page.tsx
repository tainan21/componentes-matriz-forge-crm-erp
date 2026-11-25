import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AgendaScreen } from '@/screens/erp/services/agenda-screens'

export const metadata: Metadata = { title: 'Agenda' }

export default function Page() {
  return (
    <Suspense>
      <AgendaScreen />
    </Suspense>
  )
}
