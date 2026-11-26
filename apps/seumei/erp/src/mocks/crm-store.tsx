'use client'

import { createContext, type ReactNode, use, useEffect, useState, useSyncExternalStore } from 'react'
import { CRM_SCHEMA_VERSION, type CrmState, type DealInput, type DealStage, type ErpEvent, type InteractionInput, type TaskInput } from '@/domain/crm/contracts'
import { customerRefsFromErp, erpTaskRefs } from '@/adapters/erp-crm-port'
import { type InboxResult, receiveErpEvents } from '@/domain/crm/inbox'
import { dueEvents } from '@/domain/events/outbox'
import { type CrmCtx, CrmError, addTask, createDeal, importErpTasks, logInteraction, markDelivered, moveDeal, pendingEvents, retryEvent, toggleTask } from '@/domain/crm/pipeline'
import { createCrmSeed } from '@/domain/crm/seed'
import {
  type ChannelHealth,
  type InboundInput,
  type SendTemplateInput,
  type SendTextInput,
  assignConversation,
  ensureConversations,
  markConversationRead,
  receiveInbound,
  retryMessage,
  sendTemplate,
  sendText,
  setConversationStatus,
  togglePin,
} from '@/domain/crm/conversations'
import type { ConversationStatus, LeadInput, TicketPriority } from '@/domain/crm/contracts'
import { type ArticleInput, assignTicket, ensureSupport, markHelpful, openTicket, reopenTicket, replyTicket, saveArticle, setTicketPriority, solveTicket, type TicketInput } from '@/domain/crm/support'
import { assignLead, convertLead, createLead, discardLead, ensureLeads, setLeadStatus } from '@/domain/crm/leads'
import type { BusinessType } from '@/domain/onboarding/contracts'
import { useErpActions, useErpMaybe } from './store'
import type { ErpState } from './types'

/**
 * CRM mock repository — the CRM app's OWN storage (separate key from the ERP), so removing or
 * reinstalling the app never touches ERP data and vice versa. Same rules as the ERP repository:
 * versioned, per company, cross-tab sync through the `storage` event.
 */

type Listener = () => void
let seq = 0
const uid = (p: string) => `${p}_${Date.now().toString(36)}${(++seq).toString(36)}`
const ctx = (): CrmCtx => ({ now: new Date().toISOString(), newId: uid })

export type CrmResult = { ok: true } | { ok: false; message: string; fieldErrors: Record<string, string> }

class CrmRepository {
  state: CrmState | null = null
  listeners = new Set<Listener>()
  key: string
  lastWritten: string | null = null
  /** Latest ERP state: the seed and the actor id come from the ERP master data. */
  seedSource: ErpState | null = null

  setSeedSource(erp: ErpState) {
    this.seedSource = erp
  }

  constructor(companyId: string) {
    this.key = `seumei-crm-lab:${companyId}`
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getSnapshot = () => this.state
  getServerSnapshot = () => null
  emit() {
    for (const l of this.listeners) l()
  }

  hydrate(seed: () => CrmState) {
    if (this.state) return
    try {
      const raw = window.localStorage.getItem(this.key)
      this.lastWritten = raw
      const parsed = raw ? (JSON.parse(raw) as CrmState) : null
      this.state = parsed && parsed.schema === CRM_SCHEMA_VERSION ? parsed : seed()
    } catch {
      this.state = seed()
    }
    this.write()
    this.emit()
  }

  write() {
    if (!this.state) return
    try {
      const raw = JSON.stringify(this.state)
      window.localStorage.setItem(this.key, raw)
      this.lastWritten = raw
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }

  adoptExternal(raw: string | null) {
    if (!raw || raw === this.lastWritten) return
    try {
      const parsed = JSON.parse(raw) as CrmState
      if (parsed.schema !== CRM_SCHEMA_VERSION) return
      this.lastWritten = raw
      this.state = parsed
      this.emit()
    } catch {
      // ignore malformed foreign writes
    }
  }

  apply(fn: (s: CrmState) => CrmState): CrmResult {
    if (!this.state) return { ok: false, message: 'O CRM ainda está carregando.', fieldErrors: {} }
    try {
      const next = fn(this.state)
      if (next !== this.state) {
        this.state = next
        this.write()
        this.emit()
      }
      return { ok: true }
    } catch (e) {
      if (e instanceof CrmError) return { ok: false, message: e.message, fieldErrors: e.fieldErrors }
      return { ok: false, message: 'Não foi possível salvar agora.', fieldErrors: {} }
    }
  }

  reset(seed: () => CrmState) {
    this.state = seed()
    this.write()
    this.emit()
  }
}

function createCrmActions(repo: CrmRepository, actorId: () => string, seed: () => CrmState) {
  return {
    createDeal: (input: DealInput) => repo.apply((s) => createDeal(s, input, ctx()).state),
    moveDeal: (id: string, stage: DealStage, lostReason?: string) => repo.apply((s) => moveDeal(s, id, stage, ctx(), lostReason)),
    addTask: (input: TaskInput) => repo.apply((s) => addTask(s, input, ctx()).state),
    toggleTask: (id: string) => repo.apply((s) => toggleTask(s, id, ctx())),
    logInteraction: (input: InteractionInput) => repo.apply((s) => logInteraction(s, input, actorId(), ctx())),
    markDelivered: (keys: string[]) => repo.apply((s) => markDelivered(s, keys, new Date().toISOString())),
    retryEvent: (key: string) => repo.apply((s) => retryEvent(s, key)),
    sendText: (input: SendTextInput, channel: ChannelHealth) => repo.apply((s) => sendText(s, input, actorId(), ctx(), channel)),
    sendTemplate: (input: SendTemplateInput, channel: ChannelHealth) => repo.apply((s) => sendTemplate(s, input, actorId(), ctx(), channel)),
    retryMessage: (id: string, channel: ChannelHealth) => repo.apply((s) => retryMessage(s, id, ctx(), channel)),
    receiveInbound: (input: InboundInput) => repo.apply((s) => receiveInbound(s, input, ctx())),
    markConversationRead: (id: string) => repo.apply((s) => markConversationRead(s, id)),
    assignConversation: (id: string, assigneeId: string | null) => repo.apply((s) => assignConversation(s, id, assigneeId)),
    setConversationStatus: (id: string, status: ConversationStatus) => repo.apply((s) => setConversationStatus(s, id, status)),
    togglePin: (id: string) => repo.apply((s) => togglePin(s, id)),
    createLead: (input: LeadInput): CrmResult & { id?: string } => {
      let id: string | undefined
      const r = repo.apply((s) => {
        const out = createLead(s, input, ctx())
        id = out.lead.id
        return out.state
      })
      return r.ok ? { ...r, id } : r
    },
    openTicket: (input: TicketInput): CrmResult & { id?: string } => {
      const customers = repo.seedSource ? customerRefsFromErp(repo.seedSource) : []
      let id: string | undefined
      const r = repo.apply((s) => {
        const out = openTicket(s, input, customers, ctx())
        id = out.ticket.id
        return out.state
      })
      return r.ok ? { ...r, id } : r
    },
    replyTicket: (id: string, kind: 'agent' | 'note' | 'customer', text: string) => repo.apply((s) => replyTicket(s, id, { kind, text, authorId: kind === 'customer' ? null : actorId() }, ctx())),
    solveTicket: (id: string) => repo.apply((s) => solveTicket(s, id, ctx())),
    reopenTicket: (id: string) => repo.apply((s) => reopenTicket(s, id)),
    assignTicket: (id: string, assigneeId: string | null) => repo.apply((s) => assignTicket(s, id, assigneeId)),
    setTicketPriority: (id: string, p: TicketPriority) => repo.apply((s) => setTicketPriority(s, id, p)),
    saveArticle: (input: ArticleInput, id?: string) => repo.apply((s) => saveArticle(s, input, ctx(), id).state),
    markHelpful: (id: string) => repo.apply((s) => markHelpful(s, id)),
    setLeadStatus: (id: string, status: 'new' | 'contacted' | 'qualified') => repo.apply((s) => setLeadStatus(s, id, status, ctx())),
    assignLead: (id: string, ownerId: string | null) => repo.apply((s) => assignLead(s, id, ownerId, ctx())),
    discardLead: (id: string, reason: string) => repo.apply((s) => discardLead(s, id, reason, ctx())),
    /** Customers come from the ERP port (match by phone/e-mail before minting a new id). */
    convertLead: (id: string): CrmResult & { customerId?: string; matchedExisting?: boolean } => {
      const customers = repo.seedSource ? customerRefsFromErp(repo.seedSource) : []
      let out: { customerId?: string; matchedExisting?: boolean } = {}
      const r = repo.apply((s) => {
        const c = convertLead(s, id, customers, ctx())
        out = { customerId: c.customerId, matchedExisting: c.matchedExisting }
        return c.state
      })
      return r.ok ? { ...r, ...out } : r
    },
    /** CRM inbox for ERP events. Returns what to acknowledge or report as failed to the ERP. */
    receiveErpEvents: (events: readonly ErpEvent[]): Pick<InboxResult, 'acknowledged' | 'failed'> => {
      let out: Pick<InboxResult, 'acknowledged' | 'failed'> = { acknowledged: [], failed: [] }
      repo.apply((s) => {
        const r = receiveErpEvents(s, events)
        out = { acknowledged: r.acknowledged, failed: r.failed }
        return r.state
      })
      return out
    },
    resetDemo: () => repo.reset(seed),
  }
}

export type CrmActions = ReturnType<typeof createCrmActions>

interface CrmCtxValue {
  repo: CrmRepository
  actions: CrmActions
  enabled: boolean
}

const CrmContext = createContext<CrmCtxValue | null>(null)

function seedFrom(erp: ErpState | null, companyId: string, businessType: BusinessType | null): CrmState {
  return createCrmSeed({
    companyId,
    now: Date.now(),
    businessType,
    customers: erp ? customerRefsFromErp(erp) : [],
    memberIds: erp ? erp.members.filter((m) => m.status === 'active').map((m) => m.id) : [],
  })
}

/**
 * Mount inside ErpStoreProvider (the CRM reads customers and legacy tasks from the ERP port).
 * `enabled=false` (CRM not installed): nothing is hydrated and every hook returns null.
 */
export function CrmStoreProvider({ companyId, businessType, enabled, children }: { companyId: string; businessType: BusinessType | null; enabled: boolean; children: ReactNode }) {
  const erp = useErpMaybe()
  const [value] = useState<CrmCtxValue>(() => {
    const repo = new CrmRepository(companyId)
    const seed = () => seedFrom(repo.seedSource, companyId, businessType)
    return { repo, enabled, actions: createCrmActions(repo, () => repo.seedSource?.currentMemberId ?? 'mbr_owner', seed) }
  })
  const ready = erp !== null

  useEffect(() => {
    if (!enabled || !erp) return
    value.repo.setSeedSource(erp)
    value.repo.hydrate(() => seedFrom(erp, companyId, businessType))
    // One-time, idempotent migration of the ERP's legacy tasks.
    value.repo.apply((s) => importErpTasks(s, erpTaskRefs(erp)))
    // Saved states from before the inbox get demo conversations once (mapped to ERP customers).
    const memberIds = erp.members.filter((m) => m.status === 'active').map((m) => m.id)
    value.repo.apply((s) => ensureConversations(s, { customers: customerRefsFromErp(erp), memberIds, now: Date.now() }))
    value.repo.apply((s) => ensureLeads(s, { memberIds, now: Date.now() }))
    value.repo.apply((s) => ensureSupport(s, { customers: customerRefsFromErp(erp), memberIds, now: Date.now() }))
  }, [enabled, erp, value, companyId, businessType])

  useEffect(() => {
    if (!enabled || !ready) return
    const onStorage = (e: StorageEvent) => {
      if (e.key === value.repo.key) value.repo.adoptExternal(e.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [enabled, ready, value])

  return <CrmContext value={enabled === value.enabled ? value : { ...value, enabled }}>{children}</CrmContext>
}

function useCrmCtx(): CrmCtxValue | null {
  return use(CrmContext)
}

/** CRM state, or null when the CRM is not installed or still hydrating. */
export function useCrmMaybe(): CrmState | null {
  const c = useCrmCtx()
  const state = useSyncExternalStore(c?.repo.subscribe ?? noopSubscribe, c?.repo.getSnapshot ?? nullSnapshot, nullSnapshot)
  return c?.enabled ? state : null
}

export function useCrmActions(): CrmActions | null {
  const c = useCrmCtx()
  return c?.enabled ? c.actions : null
}

export function useCrmInstalled(): boolean {
  return useCrmCtx()?.enabled ?? false
}

const noopSubscribe = () => () => {}
const nullSnapshot = () => null

/**
 * Delivers the outbox in both directions: CRM → ERP (`deal.*`) and ERP → CRM (`order.completed`).
 * Both sides dedupe by idempotency key, so running this on every mount (ERP and CRM shells) is
 * safe. When the CRM is not installed nothing runs and ERP events simply wait as "pendente".
 */
export function CrmOutboxBridge() {
  const crm = useCrmMaybe()
  const crmActions = useCrmActions()
  const erp = useErpMaybe()
  const erpActions = useErpActions()
  const pending = crm ? pendingEvents(crm) : []
  const signature = pending.map((e) => e.idempotencyKey).join('|')
  const erpDue = dueEvents(erp?.erpOutbox ?? [])
  const erpSignature = erpDue.map((e) => e.idempotencyKey).join('|')
  useEffect(() => {
    if (!crm || !crmActions || !signature) return
    const keys = erpActions.receiveCrmEvents(pendingEvents(crm))
    crmActions.markDelivered(keys)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the pending set changes
  }, [signature])
  useEffect(() => {
    if (!crm || !crmActions || !erpSignature) return
    erpActions.settleErpEvents(crmActions.receiveErpEvents(erpDue))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the due set changes
  }, [erpSignature, Boolean(crm)])
  return null
}
