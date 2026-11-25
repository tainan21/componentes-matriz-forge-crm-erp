import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ReservationsScreen } from '@/screens/erp/operations/dining-screens'

export const metadata: Metadata = { title: 'Reservas' }

export default function Page() {
  return (
    <Suspense>
      <ReservationsScreen />
    </Suspense>
  )
}
