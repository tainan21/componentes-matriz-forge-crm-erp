import type { Metadata } from 'next'
import { CombosScreen } from '@/screens/erp/products/combos-screen'

export const metadata: Metadata = { title: 'Combos' }

export default function Page() {
  return <CombosScreen />
}
