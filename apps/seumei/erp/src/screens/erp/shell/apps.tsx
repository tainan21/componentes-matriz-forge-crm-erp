'use client'

import { Boxes, Component, Handshake, Plug, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { installedApps } from '@/domain/apps/installed'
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
  matrizlib: <Component aria-hidden="true" />,
}

const APP_SHORT: Record<AppId, string> = { erp: 'ERP', crm: 'CRM', matrizlib: 'Lib' }

/**
 * SeuMei apps for the current member, ready for AppRail (desktop) and AppSwitcherPanel (mobile).
 * Only installed apps are listed (onboarding "Apps" step or Configurações → Aplicativos).
 */
export function useAppEntries(): AppSwitcherEntry[] {
  const state = useErp()
  const { snapshot } = useExperience()
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const installed = installedApps(snapshot.setup)
  const apps = resolveApps({
    companyId: snapshot.company.id,
    installed,
    crmUrl: process.env.NEXT_PUBLIC_SEUMEI_CRM_URL ?? null,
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
  const notInstalled = 3 - installed.length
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
    ...(notInstalled > 0
      ? [
          {
            appId: 'add-app',
            label: 'Adicionar app',
            shortLabel: 'Adicionar',
            description: 'CRM, MatrizLib e outros apps SeuMei',
            icon: <Plus aria-hidden="true" />,
            status: 'available' as const,
            destination: '/erp/settings/apps',
          },
        ]
      : []),
  ]
}
