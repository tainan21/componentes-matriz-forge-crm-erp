import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CompaniesScreen } from '@/screens/erp/settings/companies-screen'

export const metadata: Metadata = { title: 'Empresas e unidades' }

export default function Page() {
  return (
    <Suspense>
      <CompaniesScreen />
    </Suspense>
  )
}
