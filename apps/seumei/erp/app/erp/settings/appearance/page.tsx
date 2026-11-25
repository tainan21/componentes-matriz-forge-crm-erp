import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DesignScreen } from '@/screens/erp/system/appearance/appearance-screen'

export const metadata: Metadata = { title: 'Temas do sistema' }

export default function Page() {
  return (
    <Suspense>
      <DesignScreen />
    </Suspense>
  )
}
