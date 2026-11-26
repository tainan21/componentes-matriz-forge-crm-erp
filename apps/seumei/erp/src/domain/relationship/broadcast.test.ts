import { describe, expect, it } from 'vitest'
import { COST_CONFIRM_CENTS, EMPTY_SEGMENT, isOptOutReply, nextAllowedTime, planBroadcast, type Recipient, rehearseBroadcast } from './broadcast'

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

describe('rehearseBroadcast (Ensaio do disparo)', () => {
  const tpl = { body: 'Oi {nome}, novidade na {empresa}!', status: 'approved' as const, category: 'marketing' as const }
  const vars = (x: Recipient) => ({ nome: x.name, empresa: x.id === '3' ? undefined : 'Padaria' })
  const plan = planBroadcast({ recipients: ['1', '2', '3', '4', '5'].map((id) => r(id)), rule: EMPTY_SEGMENT, template: tpl, suppressed: new Set(), nowMs: NOW })

  it('previews first, middle and last eligible customers with the opt-out footer', () => {
    const x = rehearseBroadcast({ plan, template: tpl, vars, selfTestSent: false, costConfirmed: false })
    expect(x.samples.map((s) => s.recipientId)).toEqual(['1', '3', '5'])
    expect(x.samples[0].text).toContain('Responda SAIR')
    expect(x.samples[1].missing).toEqual(['empresa'])
    expect(x.alerts.some((a) => a.id === 'missing-var')).toBe(true)
  })

  it('blocks the send until the self-test is done', () => {
    expect(rehearseBroadcast({ plan, template: tpl, vars, selfTestSent: false, costConfirmed: false }).ready).toBe(false)
    expect(rehearseBroadcast({ plan, template: tpl, vars, selfTestSent: true, costConfirmed: false }).ready).toBe(true)
  })

  it('asks to confirm a high cost and flags bodies over the WhatsApp limit', () => {
    const big = { ...plan, costCents: COST_CONFIRM_CENTS }
    expect(rehearseBroadcast({ plan: big, template: tpl, vars, selfTestSent: true, costConfirmed: false }).ready).toBe(false)
    expect(rehearseBroadcast({ plan: big, template: tpl, vars, selfTestSent: true, costConfirmed: true }).ready).toBe(true)
    const long = { ...tpl, body: 'x'.repeat(1100) }
    const y = rehearseBroadcast({ plan, template: long, vars, selfTestSent: true, costConfirmed: true })
    expect(y.samples.every((s) => s.overLimit)).toBe(true)
    expect(y.ready).toBe(false)
  })
})
