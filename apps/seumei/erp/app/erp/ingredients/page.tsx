import type { Metadata } from 'next'
import { Suspense } from 'react'
import { IngredientsScreen } from '@/screens/erp/supply/ingredients-screen'

export const metadata: Metadata = { title: 'Ingredientes' }

export default function Page() {
  return (
    <Suspense>
      <IngredientsScreen />
    </Suspense>
  )
}
