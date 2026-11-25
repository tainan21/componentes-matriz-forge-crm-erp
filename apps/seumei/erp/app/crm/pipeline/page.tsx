import type { Metadata } from 'next'
import { CrmPipeline } from '@/screens/crm/crm-pipeline'

export const metadata: Metadata = { title: 'Funil' }

export default function Page() {
  return <CrmPipeline />
}
