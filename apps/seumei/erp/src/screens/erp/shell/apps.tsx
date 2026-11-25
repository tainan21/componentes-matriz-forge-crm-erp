'use client'

import { Boxes, Building2, Component, Handshake, Plug } from 'lucide-react'
import type { ReactNode } from 'react'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { type AppId, resolveApps } from '@/domain/apps/registry'
import { integrationById } from '@/domain/onboarding/integrations'
import { IntegrationMark } from '@/screens/onboarding/scenes/integrations-scene'
import { capabilitiesOf } from '@/domain/erp/permissions'
import { useErp } from '@/mocks/store'
import type { AppSwitcherEntry } from '@matriz/shells'
import { useExperience } from './experience'

const APP_ICON: Record<AppId, ReactNode> = {
  erp: <Boxes aria-hidden="true" />,
  crm: <Handshake aria-hidden="true" />,
  hub: <Building2 aria-hidden="true" />,
  matrizlib: <Component aria-hidden="true" />,
}

const APP_SHORT: Record<AppId, string> = { erp: 'ERP', crm: 'CRM', hub: 'Hub', matrizlib: 'Lib' }

/** SeuMei apps for the current member, ready for AppRail (desktop) and AppSwitcherPanel (mobile). */
export function useAppEntries(): AppSwitcherEntry[] {
  const state = useErp()
  const { snapshot } = useExperience()
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const apps = resolveApps({
    companyId: snapshot.company.id,
    crmUrl: process.env.NEXT_PUBLIC_SEUMEI_CRM_URL ?? null,
    crmConnected: state.integrations.find((i) => i.id === 'crm_app')?.status === 'demo',
    canUseCrm: me ? capabilitiesOf(me).has('customers.manage') : false,
  }).map<AppSwitcherEntry>((a) => ({ ...a, shortLabel: APP_SHORT[a.appId], icon: APP_ICON[a.appId] }))
  // Integrações lives in the apps menu (owner decision). Each activated integration becomes an
  // app under it, expandable, opening its own workspace.
  const connected = sanitizeConnectedApps(state.connectedApps)
  const children = connected.flatMap<AppSwitcherEntry>((c) => {
    const item = integrationById(c.id)
    if (!item) return []
    return [{ appId: `int:${c.id}`, label: item.name, description: c.account, icon: <IntegrationMark item={item} size="sm" />, status: 'available', destination: `/erp/apps/${c.id}` }]
  })
  return [
    ...apps,
    {
      appId: 'integrations',
      label: 'Integrações',
      shortLabel: 'Integra',
      description: connected.length ? `${connected.length} ativa${connected.length > 1 ? 's' : ''} · conecte outras` : 'Google, Meta, iFood, WhatsApp e outros canais',
      icon: <Plug aria-hidden="true" />,
      status: 'available',
      destination: '/erp/integrations',
      children,
    },
  ]
}
