import type { Metadata } from 'next'
import { ServiceOrdersScreen } from '@/screens/erp/services/service-orders-screen'

export const metadata: Metadata = { title: 'Ordens de serviço' }

export default function Page() {
  return <ServiceOrdersScreen />
}
