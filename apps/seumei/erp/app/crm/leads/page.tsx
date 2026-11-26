import type { Metadata } from 'next'
import { CrmLeads } from '@/screens/crm/crm-leads'

export const metadata: Metadata = { title: 'Leads' }

export default function Page() {
  return <CrmLeads />
}
