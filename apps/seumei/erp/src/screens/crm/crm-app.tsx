'use client'

import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { hasApp } from '@/domain/apps/installed'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { CrmOutboxBridge, CrmStoreProvider } from '@/mocks/crm-store'
import { ErpStoreProvider, StoreGate } from '@/mocks/store'
import { AppearanceSync } from '@/screens/erp/shell/appearance'
import { RouterLink } from '@/screens/erp/shell/erp-app'
import { ExperienceProvider } from '@/screens/erp/shell/experience'
import { ToastProvider } from '@matriz/blocks'
import { Skeleton } from '@matriz/primitives'
import { LinkProvider } from '@matriz/react-utils'
import { CrmNotInstalled, CrmShell } from './crm-shell'

/**
 * Client root of the SeuMei CRM. It mounts the ERP repository read-side (customers are the ERP's
 * master record) and the CRM's own repository. Nothing here writes ERP-owned data directly: the
 * only path is the event outbox (CrmOutboxBridge → ERP inbox, idempotent).
 */
export function CrmApp({ snapshot, children }: { snapshot: OnboardingSnapshot; children: ReactNode }) {
  const installed = hasApp(snapshot.setup, 'crm')
  return (
    <LinkProvider component={RouterLink}>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <ErpStoreProvider key={snapshot.company.id} companyId={snapshot.company.id} seedOptions={{ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType }}>
            <ExperienceProvider initial={snapshot}>
              <StoreGate fallback={<CrmSkeleton />}>
                <AppearanceSync />
                <CrmStoreProvider companyId={snapshot.company.id} businessType={snapshot.setup.businessType} enabled={installed}>
                  {installed ? (
                    <>
                      <CrmOutboxBridge />
                      <CrmShell companyName={snapshot.company.name}>{children}</CrmShell>
                    </>
                  ) : (
                    <CrmNotInstalled />
                  )}
                </CrmStoreProvider>
              </StoreGate>
            </ExperienceProvider>
          </ErpStoreProvider>
        </ToastProvider>
      </MotionConfig>
    </LinkProvider>
  )
}

function CrmSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Carregando o CRM">
      <div className="flex h-14 items-center gap-4 border-b border-border px-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-6 w-64" />
      </div>
      <div className="flex flex-col gap-6 p-6 md:p-8">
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
