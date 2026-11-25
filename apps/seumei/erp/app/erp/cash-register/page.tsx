import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CashRegister } from '@/screens/erp/orders/cash-returns'

export const metadata: Metadata = { title: 'Caixa' }

export default function Page() {
  return (
    <Suspense>
      <CashRegister />
    </Suspense>
  )
}
