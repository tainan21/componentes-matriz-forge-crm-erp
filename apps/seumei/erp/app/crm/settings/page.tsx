import type { Metadata } from 'next'
import { CrmSettings } from '@/screens/crm/crm-settings'

export const metadata: Metadata = { title: 'Preferências' }

export default function Page() {
  return <CrmSettings />
}
