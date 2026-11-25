import { describe, expect, it } from 'vitest'
import { createMemoryRepository } from './repository'
import { type ServiceDeps, getOrCreateSnapshot, saveStoreEdits, updateTracking } from './service'

function setup() {
  let n = 0
  const deps: ServiceDeps = { repo: createMemoryRepository(), now: () => '2026-01-01T00:00:00.000Z', newId: () => `id_${++n}` }
  const ctx = { tenantId: 't1', companyId: 'c1' }
  return { deps, ctx }
}

describe('Google tag', () => {
  it('normaliza, valida e remove o ID', () => {
    const { deps, ctx } = setup()
    const ok = updateTracking(deps, ctx, { gtagId: ' g-ab12cd34 ' })
    if (!ok.ok) throw new Error(ok.message)
    expect(ok.snapshot.setup.tracking?.gtagId).toBe('G-AB12CD34')

    const bad = updateTracking(deps, ctx, { gtagId: 'UA-123</script>' })
    expect(bad.ok).toBe(false)

    const removed = updateTracking(deps, ctx, { gtagId: null })
    if (!removed.ok) throw new Error(removed.message)
    expect(removed.snapshot.setup.tracking?.gtagId).toBeNull()
  })
})

describe('edição da loja na tela final', () => {
  it('só aceita cenas da loja', () => {
    const { deps, ctx } = setup()
    const s = getOrCreateSnapshot(deps, ctx)
    const res = saveStoreEdits(deps, ctx, {
      steps: [{ step: 'PLAN', payload: { planId: 'FREE' } }],
      expectedVersion: s.onboarding.version,
      idempotencyKey: 'store-edit-0001',
    })
    expect(res.ok).toBe(false)
  })
})
