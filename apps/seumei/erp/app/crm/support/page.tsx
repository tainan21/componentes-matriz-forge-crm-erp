import type { Metadata } from 'next'
import { CrmSupport } from '@/screens/crm/crm-support'

export const metadata: Metadata = { title: 'Atendimentos' }

export default function Page() {
  return <CrmSupport />
}
