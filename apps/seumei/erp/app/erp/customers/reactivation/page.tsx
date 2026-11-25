import type { Metadata } from 'next'
import { ReactivationScreen } from '@/screens/erp/relationship/reactivation-screens'

export const metadata: Metadata = { title: 'Aniversariantes e reativação' }

export default function Page() {
  return <ReactivationScreen />
}
