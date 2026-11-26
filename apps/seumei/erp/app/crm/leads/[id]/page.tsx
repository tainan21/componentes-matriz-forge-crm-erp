import type { Metadata } from 'next'
import { CrmLeadDetail } from '@/screens/crm/crm-leads'

export const metadata: Metadata = { title: 'Lead' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CrmLeadDetail id={id} />
}
