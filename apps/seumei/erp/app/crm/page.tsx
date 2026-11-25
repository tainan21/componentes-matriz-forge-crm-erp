import type { Metadata } from 'next'
import { CrmOverview } from '@/screens/crm/crm-overview'

export const metadata: Metadata = { title: 'Painel' }

export default function Page() {
  return <CrmOverview />
}
