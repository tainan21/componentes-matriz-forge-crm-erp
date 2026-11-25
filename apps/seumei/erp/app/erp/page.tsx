import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { homeRoute } from '@/domain/experience/home'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'
import { HomeScreen } from '@/screens/erp/home/home-screen'

export const metadata: Metadata = { title: 'Início' }

/** Início exists only while the company is getting started; afterwards `/erp` is the Dashboard. */
export default async function ErpHomePage() {
  const ctx = await getCompanyContext()
  const snapshot = repository.load(ctx.companyId)
  if (!snapshot || snapshot.onboarding.currentStep !== 'COMPLETED') redirect('/onboarding')
  if (homeRoute(snapshot) !== '/erp') redirect('/erp/dashboard')
  return <HomeScreen />
}
