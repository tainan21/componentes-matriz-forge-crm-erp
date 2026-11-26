import type { Metadata } from 'next'
import { CrmInbox } from '@/screens/crm/crm-inbox'

export const metadata: Metadata = { title: 'Conversas' }

export default function Page() {
  return <CrmInbox />
}
