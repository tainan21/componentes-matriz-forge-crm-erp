import type { Metadata } from 'next'
import { CrmTicketDetail } from '@/screens/crm/crm-support'

export const metadata: Metadata = { title: 'Atendimento' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CrmTicketDetail id={id} />
}
