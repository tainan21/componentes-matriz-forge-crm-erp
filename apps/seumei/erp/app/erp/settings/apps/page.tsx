import type { Metadata } from 'next'
import { SettingsApps } from '@/screens/erp/settings/apps-screen'

export const metadata: Metadata = { title: 'Aplicativos' }

export default function Page() {
  return <SettingsApps />
}
