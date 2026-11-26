import { describe, expect, it } from 'vitest'
import { resolveConnectors } from '@/domain/apps/connectors'
import { profileFromSnapshot, resolveExperience } from '@/domain/experience/capabilities'
import { MODULE_REGISTRY } from '@/domain/modules/registry'
import type { ActionResult, BusinessNiche, BusinessType, OnboardingSnapshot, OperationMode } from './contracts'
import { suggestedIntegrations } from './integrations'
import { createMemoryRepository } from './repository'
import { type ServiceDeps, changeMode, finish, getOrCreateSnapshot, saveStep } from './service'

/**
 * Contract snapshots (M1 aceite + extra 3). The v4 onboarding payload and the experience each
 * profile resolves to are frozen here: any PR that changes what a segment saves or sees has to
 * update the snapshot on purpose, in the same diff.
 */

interface Profile {
  label: string
  name: string
  businessType: BusinessType
  niche: BusinessNiche | null
  operationModes: OperationMode[]
}

const PROFILES: Profile[] = [
  { label: 'Restaurante', name: 'Fornalha Café', businessType: 'FOOD', niche: 'RESTAURANT', operationModes: ['PHYSICAL', 'ONLINE'] },
  { label: 'Moda', name: 'Ateliê Linho', businessType: 'RETAIL', niche: 'FASHION', operationModes: ['PHYSICAL', 'ONLINE'] },
  { label: 'Beleza', name: 'Studio Aurora', businessType: 'SERVICES', niche: 'BEAUTY', operationModes: ['ON_SITE'] },
  { label: 'OTHER (Um pouco de cada)', name: 'Casa Mista', businessType: 'OTHER', niche: null, operationModes: ['PHYSICAL'] },
]

function ok(res: ActionResult): OnboardingSnapshot {
  if (!res.ok) throw new Error(`expected ok, got ${res.code}: ${res.message}`)
  return res.snapshot
}

function runProfile(p: Profile): OnboardingSnapshot {
  let n = 0
  let k = 0
  const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => '2026-11-01T12:00:00.000Z', newId: () => `id${++n}` }
  const ctx = { tenantId: 'tnt_snap', companyId: 'cmp_snap' }
  let s = getOrCreateSnapshot(deps, ctx)
  const step = (name: string, payload: unknown) => {
    s = ok(saveStep(deps, ctx, { step: name, payload, expectedVersion: s.onboarding.version, idempotencyKey: `key-${String(++k).padStart(8, '0')}` }))
  }
  s = ok(changeMode(deps, ctx, 'SIMPLE', s.onboarding.version))
  step('IDENTITY', { name: p.name })
  step('BUSINESS', { businessType: p.businessType, niche: p.niche })
  step('OPERATION', { operationModes: p.operationModes })
  step('LOCALIZATION', { city: 'Tatuí', country: 'BR' })
  step('MODULES', { modules: s.setup.recommendedModules })
  const signals = { businessType: p.businessType, niche: p.niche, operationModes: p.operationModes, modules: s.setup.modules }
  step('INTEGRATIONS', { integrations: suggestedIntegrations(signals).map((i) => i.id) })
  step('APPS', { apps: ['crm'] })
  step('PLAN', { planId: 'FREE' })
  step('REVIEW', { confirmed: true })
  return ok(finish(deps, ctx, s.onboarding.version, `key-${String(++k).padStart(8, '0')}`))
}

describe('onboarding v4 payload snapshot', () => {
  for (const p of PROFILES) {
    it(`${p.label}: what the onboarding saves`, () => {
      const s = runProfile(p)
      expect(s.onboarding.contractVersion).toBe(4)
      expect({ company: s.company, setup: s.setup, activation: s.activation, store: s.store, onboarding: s.onboarding }).toMatchSnapshot()
    })
  }
})

describe('ResolvedExperience snapshot per profile', () => {
  for (const p of PROFILES) {
    it(`${p.label}: modules, capabilities and connectors`, () => {
      const s = runProfile(p)
      const x = resolveExperience(profileFromSnapshot(s))
      const connectors = resolveConnectors({ experience: x, installations: [], selected: s.setup.integrations ?? [] })
      expect({
        modules: [...x.modules].sort(),
        capabilities: [...x.capabilities].sort(),
        moduleStates: Object.fromEntries(MODULE_REGISTRY.map((m) => [m.id, x.moduleStatus(m.id).state])),
        vocabulary: x.vocabulary,
        selectedConnectors: connectors.all.filter((c) => c.state === 'selected').map((c) => c.id).sort(),
      }).toMatchSnapshot()
    })
  }
})
