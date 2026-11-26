import type { Metadata } from 'next'
import { CrmToday } from '@/screens/crm/crm-today'

export const metadata: Metadata = { title: 'Fila do dia' }

export default function Page() {
  return <CrmToday />
}
