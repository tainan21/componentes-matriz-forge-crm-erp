import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'
import { ErpApp } from '@/screens/erp/shell/erp-app'

export const metadata: Metadata = { title: { default: 'ERP', template: '%s · SeuMei ERP' } }

export default async function ErpLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCompanyContext()
  const snapshot = repository.load(ctx.companyId)
  if (!snapshot || snapshot.onboarding.currentStep !== 'COMPLETED') redirect('/onboarding')
  return <ErpApp snapshot={snapshot}>{children}</ErpApp>
}
