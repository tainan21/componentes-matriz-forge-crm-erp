import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AppointmentDetail } from '@/screens/erp/services/agenda-screens'

export const metadata: Metadata = { title: 'Atendimento' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <AppointmentDetail id={id} />
    </Suspense>
  )
}
