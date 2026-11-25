import type { Metadata } from 'next'
import { CrmCustomers } from '@/screens/crm/crm-customers'

export const metadata: Metadata = { title: 'Clientes' }

export default function Page() {
  return <CrmCustomers />
}
