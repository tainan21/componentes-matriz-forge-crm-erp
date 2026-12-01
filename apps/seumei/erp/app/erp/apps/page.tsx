import type { Metadata } from 'next'
import { AppsScreen } from '@/screens/erp/apps/apps-screen'

export const metadata: Metadata = { title: 'Aplicativos' }

export default function Page() {
  return <AppsScreen />
}
