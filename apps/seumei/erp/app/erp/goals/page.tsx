import type { Metadata } from 'next'
import { GoalsScreen } from '@/screens/erp/finance/goals-screens'

export const metadata: Metadata = { title: 'Metas' }

export default function Page() {
  return <GoalsScreen />
}
