'use client'

import { Compass } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { crmNavLabel, visibleNav } from '@/domain/crm/experience'
import { GO_SHORTCUTS } from '@/domain/experience/shortcuts'
import type { CommandItem } from '@matriz/blocks'
import { CRM_NAV_ICON } from './crm-nav-icons'
import { useCrmIdentity } from './crm-identity'
import { useExperience } from './experience'
import { QUICK_CREATE_ICON, useQuickCreateEntries } from './quick-create'

/**
 * Command provider shared by the one ⌘K of the suite. Each app's palette adds its own records and
 * actions; this source contributes what both must offer: "+ Criar" entries and the pages of the
 * OTHER app (the ERP palette gains the CRM pages, the CRM palette gains the ERP shortcuts).
 */
export function useSuiteCommands(current: 'erp' | 'crm'): CommandItem[] {
  const router = useRouter()
  const { experience } = useExperience()
  const crm = useCrmIdentity()
  const creates = useQuickCreateEntries()
  const go = (href: string) => () => router.push(href)

  const create: CommandItem[] = creates.map((e) => ({
    id: `create-${e.id}`,
    label: `Criar ${e.label.toLowerCase()}`,
    group: 'Criar',
    hint: e.app === 'crm' ? 'CRM' : 'ERP',
    keywords: `novo nova criar ${e.keywords ?? ''}`,
    icon: QUICK_CREATE_ICON[e.icon],
    onRun: go(e.href),
  }))

  const crmPages: CommandItem[] = !crm.installed
    ? []
    : visibleNav(crm.role)
        .filter((i) => i.owner === 'crm')
        .map((i) => ({
          id: `crm-page-${i.id}`,
          label: crmNavLabel(i, crm.experience),
          group: current === 'crm' ? 'Ir para' : 'CRM',
          hint: current === 'crm' ? undefined : 'SeuMei CRM',
          keywords: `crm ${i.label} ${i.waLabel ?? ''} ${i.keywords ?? ''}`,
          icon: CRM_NAV_ICON[i.icon],
          onRun: go(i.href),
        }))

  const erpPages: CommandItem[] =
    current === 'erp'
      ? []
      : GO_SHORTCUTS.filter((s) => !s.requires || experience.has(s.requires)).map((s) => ({
          id: `erp-page-${s.key}`,
          label: s.label,
          group: 'ERP',
          hint: 'SeuMei ERP',
          keywords: `erp ${s.label}`,
          icon: <Compass aria-hidden="true" />,
          onRun: go(s.href),
        }))

  return [...create, ...crmPages, ...erpPages]
}
