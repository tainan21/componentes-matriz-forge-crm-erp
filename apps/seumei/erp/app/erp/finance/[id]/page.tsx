import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FinanceEntryDetail } from '@/screens/erp/finance/finance-screens'

export const metadata: Metadata = { title: 'Lançamento' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense>
      <FinanceEntryDetail entryId={id} />
    </Suspense>
  )
}
