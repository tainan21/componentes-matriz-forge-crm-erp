import type { Metadata } from 'next'
import { MarkupScreen } from '@/screens/erp/finance/markup-screen'

export const metadata: Metadata = { title: 'Markup' }

export default function Page() {
  return <MarkupScreen />
}
