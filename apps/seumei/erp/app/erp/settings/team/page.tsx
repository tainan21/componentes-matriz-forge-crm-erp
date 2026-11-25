import type { Metadata } from 'next'
import { Suspense } from 'react'
import { TeamScreen } from '@/screens/erp/system/team-screen'

export const metadata: Metadata = { title: 'Equipe' }

export default function Page() {
  return (
    <Suspense>
      <TeamScreen />
    </Suspense>
  )
}
