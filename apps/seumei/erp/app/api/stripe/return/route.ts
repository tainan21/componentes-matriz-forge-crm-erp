import { NextResponse, type NextRequest } from 'next/server'
import { retrieveCheckoutSession } from '@/domain/billing/stripe'
import { repository } from '@/domain/onboarding/repository'
import { applySubscription, type ServiceDeps } from '@/domain/onboarding/service'
import { getCompanyContext } from '@/domain/onboarding/session'
import { persistSnapshot } from '@/domain/onboarding/snapshot-cookie'

/**
 * Stripe checkout return. Without a database, Stripe is the source of truth: the session is
 * re-read server-side, matched against the signed-in company, applied, and mirrored to the cookie.
 */
const deps: ServiceDeps = {
  repo: repository,
  now: () => new Date().toISOString(),
  newId: () => `spv_${crypto.randomUUID()}`,
}

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get('session_id') ?? ''
  const back = new URL('/erp/settings/billing', req.nextUrl.origin)

  const company = await getCompanyContext().catch(() => null)
  if (!company) {
    back.searchParams.set('checkout', 'expired')
    return NextResponse.redirect(back)
  }

  const session = await retrieveCheckoutSession(sessionId)
  if (!session || session.companyId !== company.companyId || !session.planId) {
    back.searchParams.set('checkout', 'unverified')
    return NextResponse.redirect(back)
  }
  if (!session.paid) {
    back.searchParams.set('checkout', 'processing')
    return NextResponse.redirect(back)
  }

  const result = applySubscription(deps, company, {
    planId: session.planId,
    reference: session.reference,
    customerId: session.customerId,
    provider: 'stripe',
    verified: true,
  })
  if (result.ok) await persistSnapshot(result.snapshot)

  back.searchParams.set('checkout', result.ok ? 'success' : 'unverified')
  back.searchParams.set('plan', session.planId)
  back.searchParams.set('ref', session.reference.slice(-8))
  return NextResponse.redirect(back)
}
