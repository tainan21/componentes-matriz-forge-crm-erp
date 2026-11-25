'use client'

import { useMemo } from 'react'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { type ConnectorStatus, type ResolvedConnectors, resolveConnectors } from '@/domain/apps/connectors'
import { explainUnavailable } from '@/domain/modules/explain'
import { integrationById } from '@/domain/onboarding/integrations'
import { useErp } from '@/mocks/store'
import { useExperience } from './experience'

/** Connector lifecycle for the current company, from the same resolver as menus and route guards. */
export function useConnectors(): ResolvedConnectors {
  const state = useErp()
  const { experience, snapshot } = useExperience()
  const selected = snapshot.setup.integrations
  return useMemo(
    () => resolveConnectors({ experience, installations: sanitizeConnectedApps(state.connectedApps), selected: selected ?? [] }),
    [experience, state.connectedApps, selected],
  )
}

/** One line explaining a non-operating connector ("Pausada: Módulo Vendas desligado"). Null when it operates. */
export function connectorHint(s: ConnectorStatus): string | null {
  const name = integrationById(s.id)?.name ?? s.id
  switch (s.state) {
    case 'paused':
      return s.reason ? `Pausada: ${explainUnavailable(s.reason, name).short}` : 'Pausada'
    case 'error':
      return 'Com erro na última sincronização'
    case 'needs-setup':
      return 'Conectada, falta escolher o que sincroniza'
    default:
      return null
  }
}
