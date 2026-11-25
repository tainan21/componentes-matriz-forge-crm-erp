import type { Metadata } from 'next'
import { OnboardingExperience } from '@/screens/onboarding/onboarding-experience'
import { unavailableBillingProvider } from '@/domain/billing/plans'
import { repository } from '@/domain/onboarding/repository'
import { getOrCreateSnapshot } from '@/domain/onboarding/service'
import { getCompanyContext } from '@/domain/onboarding/session'

export const metadata: Metadata = {
  title: 'Vamos dar forma à sua empresa · SeuMei',
  description: 'Configure sua empresa, sua loja e ative seu sistema no SeuMei.',
}

export default async function OnboardingPage() {
  const ctx = await getCompanyContext()
  const snapshot = getOrCreateSnapshot(
    { repo: repository, now: () => new Date().toISOString(), newId: () => crypto.randomUUID() },
    ctx,
  )
  return <OnboardingExperience initialSnapshot={snapshot} checkoutAvailable={unavailableBillingProvider.available} />
}
