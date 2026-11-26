import type { Metadata } from 'next'
import { CrmInbox } from '@/screens/crm/crm-inbox'

export const metadata: Metadata = { title: 'Conversa' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CrmInbox conversationId={id} />
}
