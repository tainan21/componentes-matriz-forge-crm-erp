import type { Metadata } from 'next'
import { CrmCustomerDetail } from '@/screens/crm/crm-customers'

export const metadata: Metadata = { title: 'Cliente' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CrmCustomerDetail id={id} />
}
