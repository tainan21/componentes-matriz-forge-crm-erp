import type { Metadata } from 'next'
import { DreScreen } from '@/screens/erp/finance/dre-screen'

export const metadata: Metadata = { title: 'DRE simplificado' }

export default function Page() {
  return <DreScreen />
}
