import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Callout } from '@matriz/blocks'
import { PLANS, PlanIdSchema } from '@/domain/billing/plans'
import { SettingsBilling } from '@/screens/erp/system/settings-screen'

export const metadata: Metadata = { title: 'Plano' }

type Search = { checkout?: string; plan?: string; ref?: string }

function CheckoutNotice({ checkout, plan, ref }: Search) {
  const planName = PlanIdSchema.safeParse(plan).success ? PLANS[plan as keyof typeof PLANS].name : ''
  switch (checkout) {
    case 'success':
      return (
        <Callout tone="success" title={`Plano ${planName} ativo`}>
          Pagamento verificado no Stripe{ref ? ` (ref. ${ref})` : ''}. Os recursos do plano já estão liberados.
        </Callout>
      )
    case 'processing':
      return <Callout tone="info" title="Pagamento em processamento">Assim que o Stripe confirmar, o plano é liberado.</Callout>
    case 'cancelled':
      return <Callout tone="info" title="Checkout cancelado">Nada foi cobrado. Você pode tentar de novo quando quiser.</Callout>
    case 'expired':
      return <Callout tone="warning" title="Sessão expirada">Entre novamente para concluir a assinatura.</Callout>
    case 'unverified':
      return <Callout tone="warning" title="Não conseguimos confirmar o pagamento">Se você foi cobrado, fale com o suporte informando o horário da compra.</Callout>
    default:
      return null
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams
  return (
    <div className="flex flex-col gap-4">
      <CheckoutNotice {...params} />
      <Suspense>
        <SettingsBilling />
      </Suspense>
    </div>
  )
}
