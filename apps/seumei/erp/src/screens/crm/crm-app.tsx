'use client'

import type { ReactNode } from 'react'
import { hasApp } from '@/domain/apps/installed'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { CrmOutboxBridge, CrmStoreProvider } from '@/mocks/crm-store'
import { ErpStoreProvider, StoreGate } from '@/mocks/store'
import { crmThemeFor } from '@/domain/crm/experience'
import { AppearanceSync, useAppearance } from '@/screens/suite/appearance'
import { useCrmIdentity } from '@/screens/suite/crm-identity'
import { ExperienceProvider, useExperience } from '@/screens/suite/experience'
import { SuiteProviders } from '@/screens/suite/providers'
import { Skeleton } from '@matriz/primitives'
import { CrmNotInstalled, CrmShell } from './crm-shell'

/**
 * Client root of the SeuMei CRM. It mounts the suite layer (providers, company composition,
 * appearance) and the ERP repository read-side (customers are the ERP's master record), plus the
 * CRM's own repository. Nothing here writes ERP-owned data directly: the only path is the event
 * outbox (CrmOutboxBridge → ERP inbox, idempotent). Nothing is imported from the ERP screens.
 */
export function CrmApp({ snapshot, children }: { snapshot: OnboardingSnapshot; children: ReactNode }) {
  return (
    <SuiteProviders>
      <ErpStoreProvider key={snapshot.company.id} companyId={snapshot.company.id} seedOptions={{ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType }}>
        <ExperienceProvider initial={snapshot}>
          <StoreGate fallback={<CrmSkeleton />}>
            <CrmAppearance />
            <CrmRoot>{children}</CrmRoot>
          </StoreGate>
        </ExperienceProvider>
      </ErpStoreProvider>
    </SuiteProviders>
  )
}

/**
 * The person's look, with one CRM rule: the WhatsApp experience paints the locked `wppcrm`
 * system; the Padrão experience (`crmpadrao`) inherits the ERP look as is.
 */
function CrmAppearance() {
  const { experience, installed } = useCrmIdentity()
  const { mine } = useAppearance()
  const override = installed ? crmThemeFor(experience, mine.look.theme) : undefined
  const themeOverride = override === mine.look.theme ? undefined : override
  return <AppearanceSync themeOverride={themeOverride} grammarOverride={override === 'wppcrm' ? 'whatsapp' : undefined} />
}

/** Reads the optimistic composition: removing the CRM in Configurações applies here at once. */
function CrmRoot({ children }: { children: ReactNode }) {
  const { snapshot } = useExperience()
  const installed = hasApp(snapshot.setup, 'crm')
  return (
    <CrmStoreProvider companyId={snapshot.company.id} businessType={snapshot.setup.businessType} enabled={installed}>
      {installed ? (
        <>
          <CrmOutboxBridge />
          <CrmShell>{children}</CrmShell>
        </>
      ) : (
        <CrmNotInstalled />
      )}
    </CrmStoreProvider>
  )
}

function CrmSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Carregando o CRM">
      <div className="hidden w-64 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-9 w-40" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-6 p-6 md:p-8">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}
