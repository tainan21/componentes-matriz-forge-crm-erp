'use client'

import { type CrmExperience, crmRoleOf, effectiveExperience } from '@/domain/crm/experience'
import { hasApp } from '@/domain/apps/installed'
import { useErp, useErpActions } from '@/mocks/store'
import { useExperience } from './experience'

/**
 * Who the current member is for the CRM: role (from the Hub members) and personal experience.
 * Shared by both apps so the ERP's ⌘K and "+ Criar" respect the same role rules as the CRM.
 */
export function useCrmIdentity() {
  const state = useErp()
  const actions = useErpActions()
  const { snapshot } = useExperience()
  const memberId = state.currentMemberId
  const member = state.members.find((m) => m.id === memberId)
  const role = crmRoleOf(member)
  const { experience, source } = effectiveExperience(state.ui.crmExperience?.[memberId], role)
  return {
    memberId,
    memberName: member?.name,
    role,
    experience,
    source,
    installed: hasApp(snapshot.setup, 'crm'),
    setExperience: (next: CrmExperience | null) => actions.setCrmExperience(memberId, next),
  }
}
