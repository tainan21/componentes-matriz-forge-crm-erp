import type { Metadata } from 'next'
import { VariantsScreen } from '@/screens/erp/catalog/variants-screen'

export const metadata: Metadata = { title: 'Grade de variantes' }

export default function Page() {
  return <VariantsScreen />
}
