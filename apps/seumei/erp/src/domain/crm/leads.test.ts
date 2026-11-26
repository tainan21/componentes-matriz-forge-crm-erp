import { describe, expect, it } from 'vitest'
import { customerFromLead, sameCustomerAs } from '@/adapters/erp-crm-port'
import type { Customer } from '@/mocks/types'
import { customerActivity } from './activity'
import type { CrmState, CustomerRef, LeadConvertedEvent } from './contracts'
import { convertLead, createLead, customerIdForLead, discardLead, leadCounts, matchCustomer, scoreLead, seedLeads, unattendedLeads } from './leads'
import type { CrmCtx } from './pipeline'

const NOW = Date.parse('2026-03-10T15:00:00.000Z')
let n = 0
const ctx = (): CrmCtx => ({ now: new Date(NOW).toISOString(), newId: (p) => `${p}_${++n}` })
const base = (): CrmState => ({ schema: 1, companyId: 'co', seededAt: '', deals: [], tasks: [], interactions: [], outbox: [], importedErpTaskIds: [], leads: [] })
const ref = (id: string, phone: string | null, email: string | null = null): CustomerRef => ({ id, name: id, phone, email, consentMarketing: null, kind: 'pf', totalCents: 0, orderCount: 0, lastOrderAt: null })

/** Minimal ERP inbox: the same rule the store applies (link if it exists, create otherwise). */
function erpReceive(customers: Customer[], seen: Set<string>, events: LeadConvertedEvent[]): Customer[] {
  const next = [...customers]
  for (const e of events) {
    if (seen.has(e.idempotencyKey)) continue
    seen.add(e.idempotencyKey)
    if (!sameCustomerAs(next, e.payload)) next.unshift(customerFromLead(e.payload, e.at, 'mbr_1'))
  }
  return next
}

describe('lead input', () => {
  it('needs a way to reach the person and rejects duplicate contacts', () => {
    expect(() => createLead(base(), { name: 'Ana' }, ctx())).toThrow(/Revise/)
    const { state } = createLead(base(), { name: 'Ana', phone: '(11) 98888-7777' }, ctx())
    expect(state.leads![0]).toMatchObject({ phone: '11988887777', status: 'new', customerId: null })
    expect(() => createLead(state, { name: 'Outra Ana', phone: '+55 11 98888-7777' }, ctx())).toThrow(/Já existe um lead/)
  })

  it('score is explainable and capped at 100', () => {
    const s = scoreLead({ phone: '1', email: 'a@b.c', companyName: 'X', source: 'indicacao', status: 'qualified', interest: 'Evento para 80 pessoas', ownerId: 'm' })
    expect(s.score).toBe(100)
    expect(s.reasons.map((r) => r.label)).toContain('É empresa (B2B)')
  })
})

describe('conversion (idempotent)', () => {
  it('converting twice never creates two customers (CRM and ERP sides)', () => {
    const { state, lead } = createLead(base(), { name: 'Grupo Aurora', phone: '11934567812', companyName: 'Grupo Aurora Eventos' }, ctx())
    const first = convertLead(state, lead.id, [], ctx())
    expect(first.customerId).toBe(customerIdForLead(lead.id))
    const second = convertLead(first.state, lead.id, [], ctx())
    expect(second.state).toBe(first.state)
    expect(first.state.outbox.filter((e) => e.type === 'lead.converted')).toHaveLength(1)

    const seen = new Set<string>()
    const events = first.state.outbox as LeadConvertedEvent[]
    let customers = erpReceive([], seen, events)
    customers = erpReceive(customers, seen, events)
    customers = erpReceive(customers, new Set(), events)
    expect(customers).toHaveLength(1)
    expect(customers[0]).toMatchObject({ id: first.customerId, kind: 'pj', name: 'Grupo Aurora Eventos', consent: { marketing: null } })
  })

  it('links to an ERP customer with the same phone instead of minting a new one', () => {
    const { state, lead } = createLead(base(), { name: 'Daniel', phone: '+55 (11) 98234-5612' }, ctx())
    const erpCustomers = [ref('cus_daniel', '11982345612')]
    expect(matchCustomer(lead, erpCustomers)?.id).toBe('cus_daniel')
    const r = convertLead(state, lead.id, erpCustomers, ctx())
    expect(r).toMatchObject({ customerId: 'cus_daniel', matchedExisting: true })
    const erp: Customer[] = [customerFromLead({ leadId: 'x', customerId: 'cus_daniel', name: 'Daniel', phone: '11982345612', email: null, companyName: null, matchedExisting: false }, '', 'm')]
    expect(erpReceive(erp, new Set(), r.state.outbox as LeadConvertedEvent[])).toHaveLength(1)
  })

  it('discarded leads must be reopened first; converted leads are read-only', () => {
    const { state, lead } = createLead(base(), { name: 'Thiago', email: 't@x.com' }, ctx())
    expect(() => discardLead(state, lead.id, 'x', ctx())).toThrow(/motivo|por que/i)
    const discarded = discardLead(state, lead.id, 'Outro serviço', ctx())
    expect(() => convertLead(discarded, lead.id, [], ctx())).toThrow(/Reabra/)
    const converted = convertLead(state, lead.id, [], ctx()).state
    expect(() => discardLead(converted, lead.id, 'Outro serviço', ctx())).toThrow(/já virou cliente/)
  })
})

describe('read side', () => {
  it('counts, unattended leads and the 360 view entry', () => {
    const leads = seedLeads({ memberIds: ['mbr_1'], now: NOW })
    const counts = leadCounts(leads)
    expect(counts.open).toBe(leads.filter((l) => l.status !== 'converted' && l.status !== 'discarded').length)
    expect(unattendedLeads(leads, NOW).every((l) => !l.ownerId && l.status === 'new')).toBe(true)
    const s = convertLead({ ...base(), leads }, leads[0].id, [], ctx())
    const activity = customerActivity(s.state, s.customerId, { orders: [{ id: 'o1', number: 7, at: new Date(NOW + 1000).toISOString(), totalCents: 1000, status: 'completed', simulated: false }], notes: [{ id: 'note_x:converted', at: '', text: 'mirror' }] })
    expect(activity.map((a) => a.source)).toEqual(['pedido', 'lead'])
  })
})
