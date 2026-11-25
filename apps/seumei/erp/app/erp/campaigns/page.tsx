import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CampaignsScreen } from '@/screens/erp/relationship/crm-screens'

export const metadata: Metadata = { title: 'Campanhas' }

export default function Page() {
  return (
    <Suspense>
      <CampaignsScreen />
    </Suspense>
  )
}
