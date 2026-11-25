import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LocationsScreen } from '@/screens/erp/supply/locations-screens'

export const metadata: Metadata = { title: 'Locais' }

export default function Page() {
  return (
    <Suspense>
      <LocationsScreen />
    </Suspense>
  )
}
