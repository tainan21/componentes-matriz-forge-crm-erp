import { describe, expect, it } from 'vitest'
import { COMPOSITION_LOG_LIMIT, compositionOf, describeDiff, diffComposition, undoableRevision } from './composition'
import type { OnboardingSnapshot } from './contracts'
import { createDemoCompanySnapshot } from './demo-company'
import { DomainError, applyComposition, undoLastComposition } from './domain'

const T0 = '2026-11-25T10:00:00.000Z'
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString()
const demo = (): OnboardingSnapshot => {
  const s = createDemoCompanySnapshot({ tenantId: 'ten_t', companyId: 'cmp_composition' }, T0, 1)
  // Start from "ERP only" so installing the CRM is a real change.
  return { ...s, setup: { ...s.setup, apps: ['erp'], modules: s.setup.modules.filter((m) => m !== 'customers') } }
}

describe('Versioned composition', () => {
  it('records a revision with before/after for an effective change after the onboarding', () => {
    const s0 = demo()
    expect(s0.onboarding.currentStep).toBe('COMPLETED')
    const s1 = applyComposition(s0, { apps: ['erp', 'crm'] }, at(1))
    expect(s1.compositionLog).toHaveLength(1)
    const r = s1.compositionLog![0]
    expect(r.version).toBe(s1.onboarding.version)
    expect(r.kind).toBe('change')
    const d = diffComposition(r.before, r.after)
    expect(d.appsAdded).toEqual(['crm'])
    // The CRM reads customers from the ERP: installing it adds the module, and the preview says so.
    expect(d.modulesAdded).toEqual(['customers'])
    expect(describeDiff(d).join(' ')).toMatch(/Instala SeuMei CRM.*módulo/)
  })

  it('a no-op change is not recorded (idempotent)', () => {
    const s1 = applyComposition(demo(), { apps: ['erp', 'crm'] }, at(1))
    const again = applyComposition(s1, { apps: ['erp', 'crm'] }, at(2))
    expect(again).toBe(s1)
  })

  it('undo restores the previous composition as a new revision, and is multi-level', () => {
    const s0 = demo()
    const s1 = applyComposition(s0, { apps: ['erp', 'crm'] }, at(1))
    const s2 = applyComposition(s1, { apps: ['erp', 'crm', 'matrizlib'] }, at(2))
    expect(undoableRevision(s2)?.version).toBe(s2.onboarding.version)

    const u1 = undoLastComposition(s2, at(3))
    expect(compositionOf(u1.setup)).toEqual(compositionOf(s1.setup))
    expect(u1.compositionLog![0].kind).toBe('undo')
    expect(u1.compositionLog!.find((r) => r.version === s2.onboarding.version)?.undoneAt).toBe(at(3))

    const u2 = undoLastComposition(u1, at(4))
    expect(compositionOf(u2.setup)).toEqual(compositionOf(s0.setup))
    expect(undoableRevision(u2)).toBeNull()
    expect(() => undoLastComposition(u2, at(5))).toThrow(DomainError)
  })

  it('refuses to undo when the composition drifted since the change', () => {
    const s1 = applyComposition(demo(), { apps: ['erp', 'crm'] }, at(1))
    const drifted = { ...s1, setup: { ...s1.setup, integrations: ['ifood'] } }
    expect(undoableRevision(drifted)).toBeNull()
  })

  it('the log is capped and newest first', () => {
    let s = demo()
    for (let i = 0; i < COMPOSITION_LOG_LIMIT + 3; i++) s = applyComposition(s, { integrations: [`int-${i}`] }, at(i + 1))
    expect(s.compositionLog).toHaveLength(COMPOSITION_LOG_LIMIT)
    expect(s.compositionLog![0].version).toBeGreaterThan(s.compositionLog![1].version)
  })
})
