import type { Metadata } from 'next'
import { CrmKnowledge } from '@/screens/crm/crm-knowledge'

export const metadata: Metadata = { title: 'Base de conhecimento' }

export default function Page() {
  return <CrmKnowledge />
}
