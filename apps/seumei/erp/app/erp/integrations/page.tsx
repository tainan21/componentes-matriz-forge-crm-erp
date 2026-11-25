import type { Metadata } from 'next'
import { IntegrationsHub } from '@/screens/erp/integrations/integrations-hub'

export const metadata: Metadata = { title: 'Integrações' }

export default function Page() {
  return <IntegrationsHub />
}
