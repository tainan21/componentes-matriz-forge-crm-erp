import type { Metadata } from 'next'
import { Suspense } from 'react'
import { IngredientEdit } from '@/screens/erp/supply/ingredient-edit'

export const metadata: Metadata = { title: 'Editar ingrediente' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <IngredientEdit ingredientId={id} />
    </Suspense>
  )
}
