import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ShortcutsScreen } from '@/screens/erp/settings/shortcuts-screen'

export const metadata: Metadata = { title: 'Atalhos de teclado' }

export default function Page() {
  return (
    <Suspense>
      <ShortcutsScreen />
    </Suspense>
  )
}
