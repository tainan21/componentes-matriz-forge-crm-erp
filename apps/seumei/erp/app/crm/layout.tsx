import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'
import { CrmApp } from '@/screens/crm/crm-app'

export const metadata: Metadata = {
  title: { default: 'CRM', template: '%s · SeuMei CRM' },
  description: 'Funil de oportunidades, tarefas e histórico de cada cliente. Lê o cadastro único do SeuMei ERP.',
}

/** Same deployment as the ERP (renders in the v0 preview); same company session. */
export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCompanyContext()
  const snapshot = repository.load(ctx.companyId)
  if (!snapshot || snapshot.onboarding.currentStep !== 'COMPLETED') redirect('/onboarding')
  return <CrmApp snapshot={snapshot}>{children}</CrmApp>
}
