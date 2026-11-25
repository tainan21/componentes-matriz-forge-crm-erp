import type { Metadata } from 'next'
import { LoyaltyScreen } from '@/screens/erp/relationship/loyalty-screen'

export const metadata: Metadata = { title: 'Fidelidade e segmentos' }

export default function Page() {
  return <LoyaltyScreen />
}
