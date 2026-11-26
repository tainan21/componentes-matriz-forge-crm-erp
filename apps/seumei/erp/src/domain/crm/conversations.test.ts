import { describe, expect, it } from 'vitest'
import { defaultTemplates } from '@/domain/messaging/templates'
import type { CrmState, CustomerRef } from './contracts'
import {
  SERVICE_WINDOW_MS,
  WINDOW_CLOSED_MESSAGE,
  ensureConversations,
  inboxCounts,
  markConversationRead,
  messagesOf,
  receiveInbound,
  retryMessage,
  seedConversations,
  sendTemplate,
  sendText,
  serviceWindow,
  setConversationStatus,
  sortConversations,
} from './conversations'
import type { CrmCtx } from './pipeline'
import { createCrmSeed } from './seed'

const NOW = Date.parse('2026-03-10T15:00:00.000Z')
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString()
let n = 0
const ctx = (nowMs = NOW): CrmCtx => ({ now: new Date(nowMs).toISOString(), newId: (p) => `${p}_${++n}` })

const customers: CustomerRef[] = Array.from({ length: 10 }, (_, i) => ({ id: `cus_${i + 1}`, name: `Cliente ${i + 1}`, phone: i % 3 ? `1199999000${i}` : null, email: null, consentMarketing: i % 2 === 0, kind: "pf" as const, totalCents: (10 - i) * 1000, orderCount: 1, lastOrderAt: null }))

function base(): CrmState {
  return { schema: 1, companyId: 'co', seededAt: iso(0), deals: [], tasks: [], interactions: [], outbox: [], importedErpTaskIds: [], conversations: [], messages: [] }
}

function withConversation(lastInboundMsAgo: number | null): CrmState {
  let s = base()
  if (lastInboundMsAgo !== null) s = receiveInbound(s, { customerId: 'cus_1', text: 'Oi!', at: iso(lastInboundMsAgo) }, ctx())
  else s = { ...s, conversations: [{ id: 'conv_x', customerId: 'cus_1', channel: 'whatsapp', assigneeId: null, status: 'open', unread: 0, lastInboundAt: null, lastMessageAt: iso(0), preview: '', lastDirection: 'out', pinned: false, version: 1 }] }
  return s
}
const convId = (s: CrmState) => s.conversations![0].id
const tpl = (id: string) => defaultTemplates('FOOD').find((t) => t.id === id)!

describe('24 h service window', () => {
  it('opens with the last customer message and closes 24 h later', () => {
    expect(serviceWindow({ lastInboundAt: iso(SERVICE_WINDOW_MS - 60_000) }, NOW).open).toBe(true)
    expect(serviceWindow({ lastInboundAt: iso(SERVICE_WINDOW_MS + 1) }, NOW).open).toBe(false)
    expect(serviceWindow({ lastInboundAt: null }, NOW).open).toBe(false)
  })

  it('replying outside the window without a template is impossible (domain rule, not UI)', () => {
    const s = withConversation(SERVICE_WINDOW_MS + 60_000)
    expect(() => sendText(s, { conversationId: convId(s), text: 'Oi de novo' }, 'mbr_1', ctx(), 'ok')).toThrow(WINDOW_CLOSED_MESSAGE)
    expect(() => sendText(withConversation(null), { conversationId: 'conv_x', text: 'Oi' }, 'mbr_1', ctx(), 'ok')).toThrow(WINDOW_CLOSED_MESSAGE)
  })

  it('outside the window: internal notes and approved templates still work', () => {
    const s = withConversation(SERVICE_WINDOW_MS + 60_000)
    const noted = sendText(s, { conversationId: convId(s), text: 'Ligar amanhã', note: true }, 'mbr_1', ctx(), 'ok')
    expect(messagesOf(noted, convId(s)).at(-1)).toMatchObject({ direction: 'note', status: null })
    const sent = sendTemplate(s, { conversationId: convId(s), template: tpl('tpl_retomar'), vars: { nome: 'Cliente Um', empresa: 'Fornalha' }, consentMarketing: null }, 'mbr_1', ctx(), 'ok')
    expect(messagesOf(sent, convId(s)).at(-1)).toMatchObject({ direction: 'out', status: 'sent', templateId: 'tpl_retomar', text: expect.stringContaining('Oi, Cliente! Aqui é da Fornalha') })
  })

  it('a new customer message reopens the window', () => {
    const s = withConversation(SERVICE_WINDOW_MS * 2)
    const reopened = receiveInbound(s, { customerId: 'cus_1', text: 'Voltei', at: iso(60_000) }, ctx())
    expect(reopened.conversations).toHaveLength(1)
    expect(() => sendText(reopened, { conversationId: convId(s), text: 'Que bom!' }, 'mbr_1', ctx(), 'ok')).not.toThrow()
  })
})

describe('templates (read from the ERP)', () => {
  const s = withConversation(SERVICE_WINDOW_MS * 2)
  it('rejects templates that are not approved', () => {
    expect(() => sendTemplate(s, { conversationId: convId(s), template: tpl('tpl_novidade'), vars: {}, consentMarketing: true }, 'mbr_1', ctx(), 'ok')).toThrow(/aprovado/)
  })
  it('marketing needs explicit opt-in (null is never presumed consent)', () => {
    for (const consent of [false, null]) expect(() => sendTemplate(s, { conversationId: convId(s), template: tpl('tpl_saudade'), vars: {}, consentMarketing: consent }, 'mbr_1', ctx(), 'ok')).toThrow(/marketing/)
    expect(() => sendTemplate(s, { conversationId: convId(s), template: tpl('tpl_saudade'), vars: {}, consentMarketing: true }, 'mbr_1', ctx(), 'ok')).not.toThrow()
  })
})

describe('sending honestly', () => {
  it('channel down: the message is kept as failed and "Tentar de novo" sends it once the channel is back', () => {
    const s = withConversation(60_000)
    const failed = sendText(s, { conversationId: convId(s), text: 'Já te respondo' }, 'mbr_1', ctx(), 'down')
    const msg = messagesOf(failed, convId(s)).at(-1)!
    expect(msg.status).toBe('failed')
    expect(msg.failureReason).toMatch(/fora do ar/)
    expect(() => retryMessage(failed, msg.id, ctx(), 'down')).toThrow(/continua fora do ar/)
    const retried = retryMessage(failed, msg.id, ctx(), 'ok')
    expect(messagesOf(retried, convId(s)).at(-1)).toMatchObject({ status: 'sent', failureReason: null })
  })

  it('answering takes an unassigned conversation and clears unread; notes do not assign', () => {
    const s = withConversation(60_000)
    expect(s.conversations![0]).toMatchObject({ unread: 1, assigneeId: null })
    const noted = sendText(s, { conversationId: convId(s), text: 'Ver estoque', note: true }, 'mbr_1', ctx(), 'ok')
    expect(noted.conversations![0].assigneeId).toBeNull()
    const answered = sendText(s, { conversationId: convId(s), text: 'Oi!' }, 'mbr_7', ctx(), 'ok')
    expect(answered.conversations![0]).toMatchObject({ unread: 0, assigneeId: 'mbr_7', lastDirection: 'out' })
  })

  it('rejects empty and over-limit messages with a clear message', () => {
    const s = withConversation(60_000)
    expect(() => sendText(s, { conversationId: convId(s), text: '   ' }, 'mbr_1', ctx(), 'ok')).toThrow(/Escreva/)
    expect(() => sendText(s, { conversationId: convId(s), text: 'a'.repeat(4097) }, 'mbr_1', ctx(), 'ok')).toThrow(/4096/)
  })
})

describe('inbound idempotency and read side', () => {
  it('the same source key (e.g. a campaign reply) never creates two messages', () => {
    const once = receiveInbound(base(), { customerId: 'cus_2', text: 'Quero!', at: iso(1000), sourceKey: 'cmp_1:cus_2' }, ctx())
    const twice = receiveInbound(once, { customerId: 'cus_2', text: 'Quero!', at: iso(1000), sourceKey: 'cmp_1:cus_2' }, ctx())
    expect(twice).toBe(once)
    expect(twice.messages).toHaveLength(1)
  })

  it('counts, sorting, read and resolve', () => {
    const seeded = { ...base(), ...seedConversations({ customers, memberIds: ['mbr_1', 'mbr_2'], now: NOW }) }
    const counts = inboxCounts(seeded.conversations!, 'mbr_1')
    expect(counts.open + counts.closed).toBe(seeded.conversations!.length)
    expect(counts.unassigned).toBeGreaterThan(0)
    expect(sortConversations(seeded.conversations!)[0].pinned).toBe(true)
    const unreadId = seeded.conversations!.find((c) => c.unread > 0)!.id
    expect(markConversationRead(seeded, unreadId).conversations!.find((c) => c.id === unreadId)!.unread).toBe(0)
    const closed = setConversationStatus(seeded, unreadId, 'closed')
    expect(closed.conversations!.find((c) => c.id === unreadId)).toMatchObject({ status: 'closed', unread: 0 })
  })
})

describe('demo seed', () => {
  it('uses only ERP customer ids (no invented customers) and covers open and closed windows', () => {
    const { conversations = [], messages = [] } = seedConversations({ customers, memberIds: ['mbr_1'], now: NOW })
    const ids = new Set(customers.map((c) => c.id))
    expect(conversations.every((c) => ids.has(c.customerId))).toBe(true)
    expect(new Set(conversations.map((c) => c.customerId)).size).toBe(conversations.length)
    expect(conversations.some((c) => serviceWindow(c, NOW).open)).toBe(true)
    expect(conversations.some((c) => !serviceWindow(c, NOW).open)).toBe(true)
    expect(messages.some((m) => m.status === 'failed')).toBe(true)
  })

  it('no customers → no conversations; older saved states are seeded once', () => {
    expect(seedConversations({ customers: [], memberIds: [], now: NOW }).conversations).toEqual([])
    const legacy = { ...base(), conversations: undefined, messages: undefined }
    const filled = ensureConversations(legacy, { customers, memberIds: [], now: NOW })
    expect(filled.conversations!.length).toBeGreaterThan(0)
    expect(ensureConversations(filled, { customers, memberIds: [], now: NOW })).toBe(filled)
  })

  it('a fresh CRM seed already includes the conversations', () => {
    const s = createCrmSeed({ companyId: 'co', now: NOW, businessType: 'FOOD', customers, memberIds: ['mbr_1'] })
    expect(s.conversations!.length).toBeGreaterThan(0)
  })
})
