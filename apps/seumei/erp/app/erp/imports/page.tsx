import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ImportsScreen } from '@/screens/erp/system/imports-screen'

export const metadata: Metadata = { title: 'Importações' }

export default function Page() {
  return (
    <Suspense>
      <ImportsScreen />
    </Suspense>
  )
}
