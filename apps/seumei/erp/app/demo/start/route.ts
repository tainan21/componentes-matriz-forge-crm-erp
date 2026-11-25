import { startDemoCompanyAction } from '@/actions/onboarding'

/** Skips onboarding with the fictitious demo company (Fornalha Café & Rotisseria) and opens the ERP. */
export async function GET() {
  await startDemoCompanyAction()
  return new Response(null, { status: 303, headers: { Location: '/onboarding' } })
}
