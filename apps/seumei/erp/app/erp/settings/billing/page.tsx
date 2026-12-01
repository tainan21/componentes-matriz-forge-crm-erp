import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Callout } from '@matriz/blocks'
import { PLANS } from '@/domain/billing/plans'
import { retrieveCheckoutSession } from '@/domain/billing/stripe'
import { SettingsBilling } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Plano' }

async function CheckoutReturn({ sessionId }: { sessionId: string }) {
  const session = await retrieveCheckoutSession(sessionId)
  if (!session) {
    return <Callout tone="warning" title="Não conseguimos confirmar o pagamento">Se você foi cobrado, o plano é atualizado assim que o Stripe confirmar.</Callout>
  }
  if (!session.paid) {
    return <Callout tone="info" title="Pagamento em processamento">Avisamos assim que o Stripe confirmar.</Callout>
  }
  return (
    <Callout tone="success" title={`Assinatura ${session.planId ? PLANS[session.planId].name : ''} confirmada`}>
      Pagamento verificado no Stripe (ref. {session.reference.slice(-8)}).
    </Callout>
  )
}

export default async function Page({ searchParams }: { searchParams: Promise<{ checkout?: string; session_id?: string }> }) {
  const { checkout, session_id } = await searchParams
  return (
    <div className="flex flex-col gap-4">
      {checkout === 'success' && session_id ? (
        <Suspense fallback={<Callout tone="info" title="Confirmando pagamento…">Consultando o Stripe.</Callout>}>
          <CheckoutReturn sessionId={session_id} />
        </Suspense>
      ) : null}
      <Suspense>
        <SettingsBilling />
      </Suspense>
    </div>
  )
}
