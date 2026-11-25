'use client'

import type { ReactNode } from 'react'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { ErpStoreProvider, StoreGate } from '@/mocks/store'
import { Skeleton } from '@matriz/primitives'
import { AppearanceSync } from '@/screens/suite/appearance'
import { ExperienceProvider, useExperience } from '@/screens/suite/experience'
import { SuiteProviders } from '@/screens/suite/providers'
import { hasApp } from '@/domain/apps/installed'
import { CrmOutboxBridge, CrmStoreProvider } from '@/mocks/crm-store'
import { ShellLayout } from './shell-layout'

/** Client root of the ERP: suite providers, mock repository, onboarding bridge, shell. */
export function ErpApp({ snapshot, children }: { snapshot: OnboardingSnapshot; children: ReactNode }) {
  return (
    <SuiteProviders>
      {/* Keyed by company: the repository and the optimistic snapshot are per company, so a switch
          must start fresh instead of carrying the previous company's state into the next one. */}
      <ErpStoreProvider key={snapshot.company.id} companyId={snapshot.company.id} seedOptions={{ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType }}>
        <ExperienceProvider initial={snapshot}>
          <StoreGate fallback={<ShellSkeleton />}>
            <AppearanceSync />
            <ErpCrmBridge>
              <ShellLayout>{children}</ShellLayout>
            </ErpCrmBridge>
          </StoreGate>
        </ExperienceProvider>
      </ErpStoreProvider>
    </SuiteProviders>
  )
}

/**
 * The ERP reads a CRM summary (tasks, deals) and receives CRM events only when the CRM app is
 * installed. Reads the optimistic snapshot, so installing the CRM in Configurações applies at once.
 */
function ErpCrmBridge({ children }: { children: ReactNode }) {
  const { snapshot } = useExperience()
  const installed = hasApp(snapshot.setup, 'crm')
  return (
    <CrmStoreProvider companyId={snapshot.company.id} businessType={snapshot.setup.businessType} enabled={installed}>
      {installed && <CrmOutboxBridge />}
      {children}
    </CrmStoreProvider>
  )
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Carregando o ERP">
      <div className="hidden w-64 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-8 w-full" />
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-6 p-8">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}
