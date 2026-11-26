import type { Metadata } from 'next'
import { CrmAnalytics } from '@/screens/crm/crm-analytics'

export const metadata: Metadata = { title: 'Analytics' }

export default function Page() {
  return <CrmAnalytics />
}
