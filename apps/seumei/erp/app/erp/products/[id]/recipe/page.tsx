import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RecipeScreen } from '@/screens/erp/products/recipe-screen'

export const metadata: Metadata = { title: 'Ficha técnica' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <RecipeScreen productId={id} />
    </Suspense>
  )
}
