import { describe, expect, it } from 'vitest'
import { EMPTY_SEGMENT, isOptOutReply, nextAllowedTime, planBroadcast, type Recipient } from './broadcast'

const NOW = Date.parse('2026-11-26T15:00:00Z')
const r = (id: string, o: Partial<Recipient> = {}): Recipient => ({ id, name: `Cliente ${id}`, phone: `1199999${id.padStart(4, '0')}`, stage: 'active', tags: [], orderCount: 2, lastOrderAt: '2026-10-01T12:00:00Z', consentMarketing: true, lastMarketingAt: null, ...o })
const marketing = { status: 'approved' as const, category: 'marketing' as const }

describe('planBroadcast', () => {
  it('never presumes consent and lets suppression win', () => {
    const p = planBroadcast({ recipients: [r('1'), r('2', { consentMarketing: null }), r('3', { consentMarketing: false }), r('4')], rule: EMPTY_SEGMENT, template: marketing, suppressed: new Set(['11999990004']), nowMs: NOW })
    expect(p.eligible.map((x) => x.id)).toEqual(['1'])
    expect(Object.fromEntries(p.blocked.map((b) => [b.reason, b.count]))).toEqual({ 'no-consent': 1, 'consent-unknown': 1, suppressed: 1 })
    expect(p.costCents).toBe(35)
  })
  it('utility templates do not need marketing opt-in, but suppression still applies', () => {
    const p = planBroadcast({ recipients: [r('1', { consentMarketing: null }), r('2')], rule: EMPTY_SEGMENT, template: { status: 'approved', category: 'utility' }, suppressed: new Set(['11999990002']), nowMs: NOW })
    expect(p.eligible.map((x) => x.id)).toEqual(['1'])
  })
  it('enforces frequency cap and dedupes phones', () => {
    const p = planBroadcast({ recipients: [r('1', { lastMarketingAt: '2026-11-24T12:00:00Z' }), r('2'), r('3', { phone: '11999990002' })], rule: EMPTY_SEGMENT, template: marketing, suppressed: new Set(), nowMs: NOW })
    expect(p.eligible.map((x) => x.id)).toEqual(['2'])
  })
  it('blocks unapproved templates', () => {
    const p = planBroadcast({ recipients: [r('1')], rule: EMPTY_SEGMENT, template: { status: 'pending', category: 'marketing' }, suppressed: new Set(), nowMs: NOW })
    expect(p.errors.length).toBeGreaterThan(0)
  })
})

describe('quiet hours', () => {
  it('moves a 22h send to 8h next day', () => {
    const at = new Date(2026, 10, 26, 22, 30).getTime()
    expect(new Date(nextAllowedTime(at)).getHours()).toBe(8)
    expect(new Date(nextAllowedTime(at)).getDate()).toBe(27)
  })
  it('keeps daytime sends', () => {
    const at = new Date(2026, 10, 26, 10, 0).getTime()
    expect(nextAllowedTime(at)).toBe(at)
  })
})

it('recognizes opt-out replies', () => {
  expect(isOptOutReply(' SAIR ')).toBe(true)
  expect(isOptOutReply('parar.')).toBe(true)
  expect(isOptOutReply('Quero sair mais cedo amanhã')).toBe(false)
})
