import type { Metadata } from 'next'
import { integrationById } from '@/domain/onboarding/integrations'
import { IntegrationAppScreen } from '@/screens/erp/integrations/integration-app-screen'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  return { title: id === 'crm' ? 'SeuMei CRM' : (integrationById(id)?.name ?? 'App') }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <IntegrationAppScreen id={id} />
}
