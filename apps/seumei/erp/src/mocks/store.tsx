'use client'

import { createContext, type ReactNode, use, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import type { HomeEvent } from '@/domain/experience/home'
import { type CustomNavGroup, EMPTY_NAV_PREFS, type NavPrefs, navPrefsFor, sanitizeNavPrefs, toggleCollapsed, togglePinned } from '@/domain/navigation/prefs'
import { type AppearancePolicy, DEFAULT_POLICY, type PersonalLook } from '@/domain/theme/policy'
import { createOpsActions, newDeliveryForOrder } from './actions-ops'
import { SEED_VERSION, type SeedProfile } from '@/domain/experience/seed-profile'
import { SCHEMA_VERSION, type SeedOptions, createSeed, resolveSeedProfile } from './seed'
import { migrateV3 } from './seed-ops'
import { upgradeErpState } from './upgrade'
import { isSeedOutdated, refreshSeedKeepingUserData } from './seed-refresh'
import { derive } from './selectors'
import { type ComboInput, sanitizeCombo } from '@/domain/catalog/combos'
import { type Compensation, clampRate } from '@/domain/people/payroll'
import { type LoyaltyProgram, sanitizeLoyalty } from '@/domain/relationship/loyalty'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { AI_MAX_CONVERSATIONS, type AiConversation, sanitizeConversations } from '@/domain/ai/contracts'
import { integrationById } from '@/domain/onboarding/integrations'
import { type CrmEvent, isDealEvent, isTicketEvent } from '@/domain/crm/contracts'
import { enqueueOnce, markDeliveredKeys, markFailedKeys, retryKey } from '@/domain/events/outbox'
import { customerFromLead, messageTemplatesFromErp, orderCompletedEvent, recipientsFromErp, sameCustomerAs, suppressedPhones } from '@/adapters/erp-crm-port'
import type { CampaignRepliedEvent } from '@/domain/crm/contracts'
import type { BusinessType } from '@/domain/onboarding/contracts'
import { planBroadcast, type SegmentRule, simulateDeliveries } from '@/domain/relationship/broadcast'
import type {
  AppNotification,
  ComboDefinition,
  Campaign,
  CashMovement,
  Category,
  CompanySettings,
  CountSession,
  Customer,
  DashboardPrefs,
  ErpState,
  FinanceEntry,
  Ingredient,
  Member,
  MovementType,
  NotificationPrefs,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductionBatch,
  PurchaseStatus,
  RecipeItem,
  ReturnRequest,
  RoleId,
  StoreSettings,
  Supplier,
} from './types'

/**
 * Local mock repository — the ONLY source of data for the visual lab.
 * · One state tree, persisted in localStorage per company (versioned, resettable)
 * · Every mutation clones, applies, writes an audit entry and emits a domain event
 * · `undo()` restores the previous tree (used by "Desfazer" toasts)
 * In Matriz2027 each action maps to a real command/endpoint; screens keep the same calls.
 */

type Listener = () => void
type EventListener = (e: HomeEvent, payload?: unknown) => void

let idSeq = 0
const uid = (p: string) => `${p}_${Date.now().toString(36)}${(++idSeq).toString(36)}`
const nowIso = () => new Date().toISOString()

/** ERP → CRM: one `order.completed` per order, ever (key `${orderId}:completed`). */
function emitOrderCompleted(st: ErpState, order: Order) {
  const event = orderCompletedEvent(st, order, uid)
  if (event) st.erpOutbox = [...enqueueOnce(st.erpOutbox ?? [], event)].slice(-500)
}

/** Copy-on-write of the current member's menu prefs (starts from the legacy company values). */
function writeNav(st: ErpState, change: (p: NavPrefs) => NavPrefs) {
  const memberId = st.currentMemberId
  st.ui = { ...st.ui, nav: { ...(st.ui.nav ?? {}), [memberId]: sanitizeNavPrefs(change(navPrefsFor(st.ui, memberId))) } }
}

class ErpRepository {
  state: ErpState | null = null
  previous: ErpState | null = null
  listeners = new Set<Listener>()
  eventListeners = new Set<EventListener>()
  key: string
  saveTimer: number | null = null

  seedOptions: SeedOptions

  constructor(companyId: string, seedOptions: SeedOptions = {}) {
    this.key = `seumei-erp-lab:${companyId}`
    this.seedOptions = seedOptions
  }

  hydrate() {
    if (this.state) return
    try {
      const raw = window.localStorage.getItem(this.key)
      this.lastWritten = raw
      if (raw) {
        const parsed = JSON.parse(raw) as ErpState
        if (parsed.schema === SCHEMA_VERSION) {
          this.state = upgradeErpState(parsed, nowIso())
          if (this.state !== parsed) this.persist()
          this.emit()
          return
        }
        if (parsed.schema === 3) {
          this.state = upgradeErpState(migrateV3(parsed, createSeed(Date.now(), this.seedOptions)), nowIso())
          this.persist()
          this.emit()
          return
        }
      }
    } catch {
      // Corrupt or blocked storage: fall through to a fresh seed.
    }
    this.state = upgradeErpState(createSeed(Date.now(), this.seedOptions), nowIso())
    this.persist()
    this.emit()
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

  /** Last raw value this tab wrote: lets the `storage` listener ignore echoes and adopt only foreign writes. */
  lastWritten: string | null = null
  /** Bumped on every undoable commit; an undo token is only honoured while it still matches. */
  rev = 0

  persist() {
    if (this.saveTimer) window.clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => this.flush(), 150)
  }

  /** Synchronous write (also used on pagehide so a reload right after a change never loses it). */
  flush = () => {
    if (this.saveTimer) window.clearTimeout(this.saveTimer)
    this.saveTimer = null
    if (!this.state) return
    const write = (s: ErpState) => {
      const raw = JSON.stringify(s)
      window.localStorage.setItem(this.key, raw)
      this.lastWritten = raw
    }
    try {
      write(this.state)
    } catch {
      // Quota exceeded: trim history (audit/notifications grow forever) and retry once,
      // so preferences like the theme keep persisting instead of silently living only in memory.
      try {
        this.state = { ...this.state, audit: this.state.audit.slice(0, 150), notifications: this.state.notifications.slice(0, 60) }
        write(this.state)
      } catch {
        // Still full: keep working in memory for this session.
      }
    }
  }

  /** Another tab of the same company wrote: adopt it, so the last writer never resurrects stale data. */
  adoptExternal(raw: string | null) {
    if (!raw || raw === this.lastWritten) return
    try {
      const parsed = JSON.parse(raw) as ErpState
      if (parsed.schema !== SCHEMA_VERSION) return
      if (this.saveTimer) window.clearTimeout(this.saveTimer)
      this.saveTimer = null
      this.lastWritten = raw
      this.state = parsed
      this.previous = null
      this.emit()
    } catch {
      // ignore malformed foreign writes
    }
  }

  commit(action: string, entity: { type: string; id: string; label: string } | null, mutate: (s: ErpState) => void, event?: HomeEvent, detail?: string | null) {
    if (!this.state) return
    const next = structuredClone(this.state)
    mutate(next)
    if (entity) next.audit.unshift({ id: uid('aud'), at: nowIso(), actorId: next.currentMemberId, action, entity, detail: detail ?? null })
    if (next.audit.length > 400) next.audit.length = 400
    this.previous = this.state
    this.state = next
    this.rev++
    this.persist()
    this.emit()
    if (event) for (const l of this.eventListeners) l(event)
  }

  /**
   * Preferences (menu, pins, appearance, recent pages) are not "work" and must never be undone by
   * a stale "Desfazer" toast — nor should they swallow the undo of the last real change. They are
   * applied to the undo snapshot too, and don't move the undo token.
   */
  prefer(mutate: (s: ErpState) => void, flushNow = false) {
    if (!this.state) return
    const next = structuredClone(this.state)
    mutate(next)
    if (this.previous) {
      const prev = structuredClone(this.previous)
      mutate(prev)
      this.previous = prev
    }
    this.state = next
    if (flushNow) this.flush()
    else this.persist()
    this.emit()
  }

  emitEvent(event: HomeEvent) {
    for (const l of this.eventListeners) l(event)
  }

  undoToken() {
    return this.rev
  }

  /** Without a token: undo the last change. With a token: only if nothing else changed since. */
  undo(token?: number) {
    if (!this.previous) return false
    if (token !== undefined && token !== this.rev) return false
    this.state = this.previous
    this.previous = null
    this.rev++
    this.persist()
    this.emit()
    return true
  }

  reset() {
    this.previous = null
    this.rev++
    this.state = upgradeErpState(createSeed(Date.now(), this.seedOptions), nowIso())
    this.persist()
    this.emit()
  }

  /** New demo pack in, person's own records kept. Undoable like any other change. */
  refreshSeed(): number {
    if (!this.state) return 0
    const original = createSeed(Date.parse(this.state.seededAt), { ...this.seedOptions, profile: this.state.seed?.profile ?? 'cafe' })
    const merged = refreshSeedKeepingUserData(this.state, createSeed(Date.now(), this.seedOptions), original)
    const kept = merged.kept
    // The installation registry belongs to the person, not to the demo pack: keep it and its marker.
    const state = { ...merged.state, connectedApps: this.state.connectedApps, integrationsUnifiedAt: this.state.integrationsUnifiedAt ?? nowIso() }
    state.audit.unshift({ id: uid('aud'), at: nowIso(), actorId: state.currentMemberId, action: 'Atualizou dados de exemplo', entity: { type: 'Sistema', id: 'seed', label: 'Dados de exemplo' }, detail: `${kept} registro(s) seu(s) mantido(s)` })
    this.previous = this.state
    this.state = state
    this.rev++
    this.persist()
    this.emit()
    return kept
  }

  get expectedProfile(): SeedProfile {
    return resolveSeedProfile(this.seedOptions)
  }
}

/* ====================================================================== */
/* Actions                                                                */
/* ====================================================================== */

export interface ProductInput {
  name: string
  description: string
  categoryId: string
  status: Product['status']
  type: Product['type']
  channels: Product['channels']
  variants: { id?: string; name: string; priceCents: number; sku: string; stock: number | null; available: boolean }[]
  tags: string[]
  favorite: boolean
  prepMinutes: number
  image: string | null
  optionGroups?: Product['optionGroups']
}

export interface OrderInput {
  items: OrderItem[]
  channel: Order['channel']
  fulfillment: Order['fulfillment']
  method: PaymentMethod
  paid: boolean
  customerId: string | null
  customerName: string | null
  discountCents: number
  notes: string
  simulated: boolean
  /** Where the order came from, for the timeline. Store demo orders are always `simulated`. */
  origin?: 'counter' | 'store_demo'
}

function createActions(repo: ErpRepository) {
  const s = () => repo.state as ErpState
  const memberLabel = (id: string) => s().members.find((m) => m.id === id)?.name ?? 'Pessoa'

  const pushNotification = (st: ErpState, n: Omit<AppNotification, 'id' | 'at' | 'read'>) => {
    st.notifications.unshift({ ...n, id: uid('ntf'), at: nowIso(), read: false })
  }

  return {
    ...createOpsActions({ state: s, commit: (a, e, m, ev, d) => repo.commit(a, e, m, ev, d), uid, nowIso, notify: pushNotification }),
    undo: (token?: number) => repo.undo(token),
    undoToken: () => repo.undoToken(),
    reset: () => repo.reset(),
    refreshSeed: () => repo.refreshSeed(),
    dismissSeedNotice() {
      const key = `${SEED_VERSION}:${repo.expectedProfile}`
      repo.prefer((st) => {
        st.seedNoticeDismissed = key
      })
    },

    /* ---------- Catalog ---------- */
    createCategory(name: string): string {
      const id = uid('cat')
      repo.commit('Criou categoria', { type: 'Categoria', id, label: name }, (st) => {
        st.categories.push({ id, name: name.trim(), color: ((st.categories.length % 5) + 1) as Category['color'] })
      })
      return id
    },
    createProduct(input: ProductInput): string {
      const id = uid('prd')
      repo.commit(
        'Criou produto',
        { type: 'Produto', id, label: input.name },
        (st) => {
          const t = nowIso()
          st.products.unshift({ ...input, id, variants: input.variants.map((v) => ({ ...v, id: v.id ?? uid('var') })), revision: 1, createdAt: t, updatedAt: t })
        },
        'product.created',
      )
      return id
    },
    createCombo(input: ComboInput): string {
      const id = uid('cmb')
      repo.commit('Criou combo', { type: 'Combo', id, label: input.name }, (st) => {
        const t = nowIso()
        st.combos = [{ ...sanitizeCombo(input), id, createdAt: t, updatedAt: t }, ...(st.combos ?? [])]
      })
      return id
    },
    updateCombo(id: string, input: ComboInput) {
      repo.commit('Editou combo', { type: 'Combo', id, label: input.name }, (st) => {
        st.combos = (st.combos ?? []).map((c) => (c.id === id ? { ...c, ...sanitizeCombo(input), updatedAt: nowIso() } : c))
      })
    },
    setCompensation(c: Compensation) {
      const m = s().members.find((x) => x.id === c.memberId)
      repo.commit('Ajustou remuneração', { type: 'Pessoa', id: c.memberId, label: m?.name ?? '' }, (st) => {
        const clean: Compensation = {
          memberId: c.memberId,
          baseCents: Math.max(0, Math.round(c.baseCents)),
          commissionRate: clampRate(c.commissionRate),
          benefits: c.benefits.filter((b) => b.label.trim()).map((b) => ({ ...b, label: b.label.trim().slice(0, 60), cents: Math.max(0, Math.round(b.cents)) })),
        }
        const data = st.people ?? { compensation: [], advances: [] }
        st.people = { ...data, compensation: [...data.compensation.filter((x) => x.memberId !== c.memberId), clean] }
      })
    },
    addAdvance(input: { memberId: string; cents: number; note: string }): string {
      const id = uid('adv')
      const m = s().members.find((x) => x.id === input.memberId)
      repo.commit('Registrou adiantamento', { type: 'Pessoa', id: input.memberId, label: m?.name ?? '' }, (st) => {
        const data = st.people ?? { compensation: [], advances: [] }
        st.people = { ...data, advances: [{ id, memberId: input.memberId, cents: Math.max(1, Math.round(input.cents)), note: input.note.trim().slice(0, 120), at: nowIso(), settled: false }, ...data.advances] }
      })
      return id
    },
    setAdvanceSettled(id: string, settled: boolean) {
      repo.commit(settled ? 'Descontou adiantamento' : 'Reabriu adiantamento', { type: 'Adiantamento', id, label: '' }, (st) => {
        if (st.people) st.people = { ...st.people, advances: st.people.advances.map((a) => (a.id === id ? { ...a, settled } : a)) }
      })
    },
    updateLoyalty(program: Partial<LoyaltyProgram>) {
      repo.commit('Alterou programa de fidelidade', { type: 'Fidelidade', id: 'loyalty', label: 'Programa' }, (st) => {
        st.loyalty = sanitizeLoyalty({ ...sanitizeLoyalty(st.loyalty), ...program })
      })
    },
    /* ---------- Apps (activated integrations) ---------- */
    connectApp(id: string, account: string) {
      const name = integrationById(id)?.name ?? id
      repo.commit('Ativou integração', { type: 'Integração', id, label: name }, (st) => {
        const t = nowIso()
        const rest = sanitizeConnectedApps(st.connectedApps).filter((a) => a.id !== id)
        st.connectedApps = [...rest, { id, account: account.slice(0, 120), connectedAt: t, sync: {}, logs: [{ at: t, text: `Conexão demonstrativa ativada (${account})`, tone: 'success' }] }]
      })
    },
    disconnectApp(id: string) {
      const name = integrationById(id)?.name ?? id
      repo.commit('Desativou integração', { type: 'Integração', id, label: name }, (st) => {
        st.connectedApps = sanitizeConnectedApps(st.connectedApps).filter((a) => a.id !== id)
      })
    },
    setAppSync(id: string, optionId: string, on: boolean) {
      repo.commit(on ? 'Ligou sincronização' : 'Pausou sincronização', { type: 'Integração', id, label: integrationById(id)?.name ?? id }, (st) => {
        st.connectedApps = sanitizeConnectedApps(st.connectedApps).map((a) =>
          a.id === id ? { ...a, sync: { ...a.sync, [optionId]: on }, logs: [{ at: nowIso(), text: `${on ? 'Ligou' : 'Pausou'}: ${optionId}`, tone: 'info' as const }, ...a.logs].slice(0, 30) } : a,
        )
      })
    },
    simulateAppSync(id: string) {
      repo.prefer((st) => {
        st.connectedApps = sanitizeConnectedApps(st.connectedApps).map((a) =>
          a.id === id ? { ...a, lastError: null, logs: [{ at: nowIso(), text: a.lastError ? 'Nova tentativa concluída: sincronização normalizada' : 'Sincronização manual concluída (demonstração)', tone: 'success' as const }, ...a.logs].slice(0, 30) } : a,
        )
      })
    },
    /** Training aid: puts the connector in "Com erro" so the team sees the recovery flow. */
    simulateAppSyncFailure(id: string) {
      repo.prefer((st) => {
        const t = nowIso()
        const message = 'O serviço não respondeu. Nada foi perdido: a próxima tentativa reenvia o que faltou.'
        st.connectedApps = sanitizeConnectedApps(st.connectedApps).map((a) => (a.id === id ? { ...a, lastError: { at: t, message }, logs: [{ at: t, text: 'Falha na sincronização (simulada)', tone: 'warning' as const }, ...a.logs].slice(0, 30) } : a))
      })
    },

    /* ---------- Assistente (per member, not audited: personal workspace) ---------- */
    saveAiConversation(conv: AiConversation) {
      const memberId = s().currentMemberId
      repo.prefer((st) => {
        const all = st.aiConversations ?? {}
        const mine = sanitizeConversations(all[memberId]).filter((c) => c.id !== conv.id)
        st.aiConversations = { ...all, [memberId]: [conv, ...mine].slice(0, AI_MAX_CONVERSATIONS) }
      })
    },
    deleteAiConversation(id: string) {
      const memberId = s().currentMemberId
      repo.prefer((st) => {
        const all = st.aiConversations ?? {}
        st.aiConversations = { ...all, [memberId]: sanitizeConversations(all[memberId]).filter((c) => c.id !== id) }
      })
    },
    setComboStatus(id: string, status: ComboDefinition['status']) {
      const c = s().combos?.find((x) => x.id === id)
      repo.commit(status === 'archived' ? 'Arquivou combo' : 'Alterou combo', { type: 'Combo', id, label: c?.name ?? '' }, (st) => {
        st.combos = (st.combos ?? []).map((x) => (x.id === id ? { ...x, status, updatedAt: nowIso() } : x))
      })
    },
    /** Optimistic concurrency: returns `conflict` when the stored revision moved on. */
    updateProduct(id: string, input: ProductInput, expectedRevision: number): { ok: true } | { ok: false; conflict: Product } {
      const current = s().products.find((p) => p.id === id)
      if (!current) return { ok: true }
      if (current.revision !== expectedRevision) return { ok: false, conflict: current }
      repo.commit('Editou produto', { type: 'Produto', id, label: input.name }, (st) => {
        const p = st.products.find((x) => x.id === id)!
        Object.assign(p, { ...input, variants: input.variants.map((v) => ({ ...v, id: v.id ?? uid('var') })), revision: p.revision + 1, updatedAt: nowIso() })
      })
      return { ok: true }
    },
    /** Demo hook: simulates another session saving the same product. */
    simulateConcurrentProductEdit(id: string) {
      repo.commit('Editou produto (outra sessão)', { type: 'Produto', id, label: s().products.find((p) => p.id === id)?.name ?? '' }, (st) => {
        const p = st.products.find((x) => x.id === id)!
        p.revision += 1
        p.description = `${p.description} (ajuste de outra sessão)`
        if (p.variants[0]) p.variants[0].priceCents += 50
        p.updatedAt = nowIso()
      })
    },
    setProductsStatus(ids: string[], status: Product['status']) {
      repo.commit(status === 'archived' ? 'Arquivou produtos' : 'Alterou status de produtos', { type: 'Produto', id: ids.join(','), label: `${ids.length} produto(s)` }, (st) => {
        for (const p of st.products) if (ids.includes(p.id)) Object.assign(p, { status, revision: p.revision + 1, updatedAt: nowIso() })
      })
    },
    toggleFavorite(id: string) {
      repo.commit('Alterou favorito do balcão', null, (st) => {
        const p = st.products.find((x) => x.id === id)
        if (p) p.favorite = !p.favorite
      })
    },
    setVariantAvailability(productId: string, variantId: string, available: boolean) {
      repo.commit(available ? 'Liberou variante para venda' : 'Pausou variante', { type: 'Produto', id: productId, label: s().products.find((p) => p.id === productId)?.name ?? '' }, (st) => {
        const v = st.products.find((p) => p.id === productId)?.variants.find((x) => x.id === variantId)
        if (v) v.available = available
      })
    },
    duplicateProduct(id: string): string {
      const src = s().products.find((p) => p.id === id)!
      const newId = uid('prd')
      repo.commit('Duplicou produto', { type: 'Produto', id: newId, label: `${src.name} (cópia)` }, (st) => {
        const t = nowIso()
        st.products.unshift({ ...structuredClone(src), id: newId, name: `${src.name} (cópia)`, status: 'draft', variants: src.variants.map((v) => ({ ...v, id: uid('var'), sku: `${v.sku}-C` })), revision: 1, createdAt: t, updatedAt: t })
      })
      return newId
    },
    saveRecipe(productId: string, variantId: string, items: RecipeItem[], yieldN: number) {
      const pv = derive(s()).variantById.get(variantId)
      repo.commit(
        'Salvou ficha técnica',
        { type: 'Receita', id: variantId, label: pv ? `${pv.product.name} · ${pv.variant.name}` : variantId },
        (st) => {
          const r = st.recipes.find((x) => x.variantId === variantId)
          if (r) Object.assign(r, { items, yield: yieldN, revision: r.revision + 1, updatedAt: nowIso() })
          else st.recipes.push({ id: uid('rcp'), productId, variantId, items, yield: yieldN, revision: 1, updatedAt: nowIso() })
        },
        'recipe.saved',
        `${items.length} ingredientes · rende ${yieldN}`,
      )
    },
    importProducts(rows: Record<string, string>[], mode: 'skip' | 'update') {
      let accepted = 0
      repo.commit('Importou produtos', { type: 'Importação', id: uid('imp'), label: 'produtos.csv' }, (st) => {
        for (const r of rows) {
          const cat = st.categories.find((c) => c.name.toLowerCase() === (r.category ?? '').toLowerCase()) ?? st.categories[0]
          const price = Math.round(Number((r.price ?? '0').replace(',', '.')) * 100)
          const existing = st.products.find((p) => p.variants.some((v) => v.sku === r.sku))
          if (existing && mode === 'update') {
            existing.name = r.name || existing.name
            existing.variants[0].priceCents = price || existing.variants[0].priceCents
            accepted++
          } else if (!existing) {
            const t = nowIso()
            st.products.unshift({ id: uid('prd'), name: r.name, description: r.description ?? '', categoryId: cat.id, status: 'draft', type: 'prepared', channels: ['counter'], variants: [{ id: uid('var'), name: 'Único', priceCents: price, sku: r.sku, stock: null, available: true }], tags: ['importado'], favorite: false, prepMinutes: 3, image: null, revision: 1, createdAt: t, updatedAt: t })
            accepted++
          }
        }
        st.imports.unshift({ id: uid('imp'), entity: 'products', fileName: 'produtos.csv', status: 'completed', accepted, skipped: rows.length - accepted, rejected: 0, at: nowIso(), actorId: st.currentMemberId })
      })
      return accepted
    },

    /* ---------- Ingredients & stock ---------- */
    createIngredient(input: Pick<Ingredient, 'name' | 'code' | 'unit' | 'minimum' | 'costCents' | 'supplierId' | 'group'>): string {
      const id = uid('ing')
      repo.commit('Criou ingrediente', { type: 'Ingrediente', id, label: input.name }, (st) => {
        const t = nowIso()
        st.ingredients.unshift({ ...input, id, active: true, createdAt: t, updatedAt: t })
      })
      return id
    },
    updateIngredient(id: string, patch: Partial<Ingredient>) {
      repo.commit('Editou ingrediente', { type: 'Ingrediente', id, label: patch.name ?? s().ingredients.find((i) => i.id === id)?.name ?? '' }, (st) => {
        const i = st.ingredients.find((x) => x.id === id)
        if (i) Object.assign(i, patch, { updatedAt: nowIso() })
      })
    },
    moveStock(input: { ingredientId: string; type: MovementType; quantity: number; reason: string; note?: string; ref?: { kind: 'purchase' | 'count' | 'production' | 'import' | 'daily'; id: string; label: string } }) {
      const ing = derive(s()).ingredientById.get(input.ingredientId)
      const signed = input.type === 'entry' ? Math.abs(input.quantity) : input.type === 'adjustment' ? input.quantity : -Math.abs(input.quantity)
      repo.commit(
        input.type === 'entry' ? 'Registrou entrada' : input.type === 'adjustment' ? 'Reconciliou saldo' : 'Registrou saída',
        { type: 'Estoque', id: input.ingredientId, label: ing?.name ?? '' },
        (st) => {
          st.movements.unshift({ id: uid('mov'), ingredientId: input.ingredientId, type: input.type, quantity: signed, reason: input.reason, note: input.note, at: nowIso(), actorId: st.currentMemberId, ref: input.ref })
          if (ing && ing.balance + signed < ing.minimum && ing.balance >= ing.minimum)
            pushNotification(st, { kind: 'stock', severity: 'warning', title: `${ing.name} abaixo do limite`, body: 'O saldo ficou abaixo do mínimo definido.', href: `/erp/stock/${ing.id}` })
        },
        'stock.moved',
        `${signed > 0 ? '+' : ''}${signed} ${ing?.unit ?? ''} · ${input.reason}`,
      )
    },

    /* ---------- Suppliers & purchases ---------- */
    createSupplier(input: Omit<Supplier, 'id' | 'createdAt' | 'active'>): string {
      const id = uid('sup')
      repo.commit('Cadastrou fornecedor', { type: 'Fornecedor', id, label: input.name }, (st) => {
        st.suppliers.unshift({ ...input, id, active: true, createdAt: nowIso() })
      })
      return id
    },
    updateSupplier(id: string, patch: Partial<Supplier>) {
      repo.commit('Editou fornecedor', { type: 'Fornecedor', id, label: patch.name ?? s().suppliers.find((x) => x.id === id)?.name ?? '' }, (st) => {
        const x = st.suppliers.find((v) => v.id === id)
        if (x) Object.assign(x, patch)
      })
    },
    createPurchase(input: { supplierId: string; items: { ingredientId: string; quantity: number; unitCostCents: number }[]; expectedAt: string; notes: string; status: PurchaseStatus }): string {
      const id = uid('pur')
      const code = `CP-${2400 + s().purchases.length + 12}`
      repo.commit('Criou compra', { type: 'Compra', id, label: code }, (st) => {
        st.purchases.unshift({ id, code, supplierId: input.supplierId, status: input.status, items: input.items.map((i) => ({ ...i, received: 0 })), createdAt: nowIso(), expectedAt: input.expectedAt, receivedAt: null, notes: input.notes, history: [{ at: nowIso(), text: input.status === 'draft' ? 'Rascunho criado' : 'Compra planejada', actorId: st.currentMemberId }] })
      })
      return id
    },
    setPurchaseStatus(id: string, status: PurchaseStatus, text: string) {
      const p = s().purchases.find((x) => x.id === id)
      repo.commit(text, { type: 'Compra', id, label: p?.code ?? id }, (st) => {
        const x = st.purchases.find((v) => v.id === id)
        if (!x) return
        x.status = status
        x.history.unshift({ at: nowIso(), text, actorId: st.currentMemberId })
        if (status === 'ordered') {
          const supplier = st.suppliers.find((sp) => sp.id === x.supplierId)
          st.finance.unshift({ id: uid('fin'), kind: 'expense', description: `${supplier?.name ?? 'Fornecedor'} · ${x.code}`, amountCents: x.items.reduce((a, i) => a + i.quantity * i.unitCostCents, 0), status: 'scheduled', source: { type: 'purchase', id: x.id }, category: 'Insumos', competenceDate: x.expectedAt, dueDate: x.expectedAt, paymentDate: null, method: 'boleto', simulated: false, history: [{ at: nowIso(), text: 'Agendado a partir da compra', actorId: st.currentMemberId }] })
        }
      })
    },
    receivePurchase(id: string, received: Record<string, number>) {
      const p = s().purchases.find((x) => x.id === id)
      if (!p) return
      repo.commit(
        'Registrou recebimento',
        { type: 'Compra', id, label: p.code },
        (st) => {
          const x = st.purchases.find((v) => v.id === id)!
          const t = nowIso()
          for (const it of x.items) {
            const q = received[it.ingredientId] ?? 0
            if (q > 0) {
              it.received = Math.min(it.quantity, it.received + q)
              st.movements.unshift({ id: uid('mov'), ingredientId: it.ingredientId, type: 'entry', quantity: q, reason: 'Recebimento de compra', at: t, actorId: st.currentMemberId, ref: { kind: 'purchase', id: x.id, label: x.code } })
            }
          }
          const complete = x.items.every((it) => it.received >= it.quantity)
          x.status = complete ? 'received' : 'partial'
          x.receivedAt = complete ? t : x.receivedAt
          x.history.unshift({ at: t, text: complete ? 'Recebido e conferido' : 'Recebimento parcial registrado', actorId: st.currentMemberId })
        },
        'stock.moved',
      )
    },

    /* ---------- Counts, rules, history ---------- */
    createCount(name: string, ingredientIds: string[]): string {
      const id = uid('cnt')
      repo.commit('Abriu contagem', { type: 'Contagem', id, label: name }, (st) => {
        st.counts.unshift({ id, name, status: 'open', createdAt: nowIso(), appliedAt: null, actorId: st.currentMemberId, lines: ingredientIds.map((i) => ({ ingredientId: i, expected: 0, counted: null, lot: null })) })
      })
      return id
    },
    updateCountLine(countId: string, ingredientId: string, patch: { counted?: number | null; lot?: string | null }) {
      repo.commit('Atualizou contagem', null, (st) => {
        const line = st.counts.find((c) => c.id === countId)?.lines.find((l) => l.ingredientId === ingredientId)
        if (line) Object.assign(line, patch)
      })
    },
    applyCount(countId: string) {
      const c = s().counts.find((x) => x.id === countId)
      if (!c) return
      const d = derive(s())
      repo.commit(
        'Aplicou contagem',
        { type: 'Contagem', id: countId, label: c.name },
        (st) => {
          const x = st.counts.find((v) => v.id === countId)!
          const t = nowIso()
          for (const l of x.lines) {
            const expected = d.ingredientById.get(l.ingredientId)?.balance ?? 0
            l.expected = expected
            if (l.counted === null) continue
            const diff = Math.round((l.counted - expected) * 1000) / 1000
            if (diff !== 0) st.movements.unshift({ id: uid('mov'), ingredientId: l.ingredientId, type: 'adjustment', quantity: diff, reason: 'Reconciliação da contagem física', at: t, actorId: st.currentMemberId, ref: { kind: 'count', id: x.id, label: x.name } })
          }
          x.status = 'applied'
          x.appliedAt = t
        },
        'stock.moved',
      )
    },
    setCountStatus(countId: string, status: CountSession['status']) {
      repo.commit('Enviou contagem para revisão', null, (st) => {
        const x = st.counts.find((v) => v.id === countId)
        if (x) x.status = status
      })
    },
    toggleRule(id: string) {
      repo.commit('Alterou regra de estoque', { type: 'Regra', id, label: s().stockRules.find((r) => r.id === id)?.name ?? '' }, (st) => {
        const r = st.stockRules.find((x) => x.id === id)
        if (r) r.active = !r.active
      })
    },
    createRule(input: { name: string; kind: 'reorder' | 'alert' | 'forecast'; ingredientId: string | null; coverageDays: number }) {
      repo.commit('Criou regra de estoque', { type: 'Regra', id: uid('rul'), label: input.name }, (st) => {
        st.stockRules.unshift({ ...input, id: uid('rul'), active: true, lastTriggeredAt: null })
      })
    },
    importStockHistory(fileName: string, rows: number) {
      repo.commit('Importou histórico de estoque', { type: 'Importação', id: uid('sth'), label: fileName }, (st) => {
        st.stockHistory.unshift({ id: uid('sth'), fileName, period: 'Importado agora', rows, status: 'applied', at: nowIso() })
        st.imports.unshift({ id: uid('imp'), entity: 'stock_history', fileName, status: 'completed', accepted: rows, skipped: 0, rejected: 0, at: nowIso(), actorId: st.currentMemberId })
      })
    },

    /* ---------- Production ---------- */
    createBatch(input: Pick<ProductionBatch, 'productId' | 'variantId' | 'quantity' | 'assigneeId' | 'scheduledFor' | 'notes'>): string {
      const id = uid('prod')
      const code = `LT-${new Date().toISOString().slice(5, 10).replace('-', '')}-${String(s().production.length + 1).padStart(2, '0')}`
      repo.commit('Planejou lote', { type: 'Produção', id, label: code }, (st) => {
        st.production.unshift({ ...input, id, code, status: 'planned', stage: 'prep', startedAt: null, finishedAt: null })
      })
      return id
    },
    advanceBatch(id: string) {
      const order: ProductionBatch['stage'][] = ['prep', 'cooking', 'finishing', 'done']
      const b = s().production.find((x) => x.id === id)
      repo.commit('Avançou etapa de produção', { type: 'Produção', id, label: b?.code ?? id }, (st) => {
        const x = st.production.find((v) => v.id === id)
        if (!x) return
        if (x.status === 'planned') {
          x.status = 'in_progress'
          x.startedAt = nowIso()
          return
        }
        const next = order[Math.min(order.length - 1, order.indexOf(x.stage) + 1)]
        x.stage = next
        if (next === 'done') {
          x.status = 'done'
          x.finishedAt = nowIso()
        }
      })
    },
    cancelBatch(id: string) {
      repo.commit('Cancelou lote', { type: 'Produção', id, label: s().production.find((x) => x.id === id)?.code ?? id }, (st) => {
        const x = st.production.find((v) => v.id === id)
        if (x) x.status = 'canceled'
      })
    },

    /* ---------- Orders ---------- */
    createOrder(input: OrderInput): Order {
      const st0 = s()
      const number = Math.max(1000, ...st0.orders.map((o) => o.number)) + 1
      const id = `ord_${number}`
      const t = nowIso()
      const order: Order = {
        id,
        number,
        channel: input.channel,
        fulfillment: input.fulfillment,
        status: 'confirmed',
        payment: { method: input.method, status: input.paid ? 'paid' : 'pending', paidAt: input.paid ? t : null },
        customerId: input.customerId,
        customerName: input.customerName,
        items: input.items,
        discountCents: input.discountCents,
        simulated: input.simulated,
        notes: input.notes,
        priority: false,
        createdAt: t,
        updatedAt: t,
        readyAt: null,
        calledAt: null,
        completedAt: null,
        canceledReason: null,
        timeline: [
          input.origin === 'store_demo'
            ? { at: t, text: 'Pedido de demonstração vindo da loja (WhatsApp) — só neste navegador', actorId: null, tone: 'info' as const }
            : { at: t, text: 'Pedido registrado no balcão', actorId: st0.currentMemberId },
          ...(input.paid ? [{ at: t, text: input.simulated ? 'Pagamento simulado (sem captura)' : 'Pagamento confirmado', actorId: null, tone: 'success' as const }] : []),
        ],
      }
      repo.commit(
        input.simulated ? 'Registrou venda de simulação' : 'Registrou venda',
        { type: 'Pedido', id, label: `#${number}` },
        (st) => {
          st.orders.unshift(order)
          const total = order.items.reduce((a, i) => a + i.quantity * i.unitPriceCents, 0) - order.discountCents
          if (input.paid)
            st.finance.unshift({ id: uid('fin'), kind: 'receipt', description: `Recebimento pedido #${number}`, amountCents: total, status: input.simulated ? 'pending' : 'confirmed', source: { type: 'order', id }, category: 'Vendas', competenceDate: t, dueDate: null, paymentDate: t, method: input.method, simulated: input.simulated, history: [{ at: t, text: input.simulated ? 'Simulação — sem captura real' : 'Pagamento confirmado no balcão', actorId: st.currentMemberId }] })
          if (order.fulfillment === 'delivery') st.deliveries.unshift(newDeliveryForOrder(order, `dlv_${number}`))
          const cash = st.cashSessions.find((c) => c.status === 'open')
          if (cash && input.paid && input.method === 'cash' && !input.simulated) cash.movements.unshift({ id: uid('cxm'), at: t, type: 'sale', amountCents: total, note: `Pedido #${number}`, orderId: id, actorId: st.currentMemberId })
          for (const it of order.items) {
            const v = st.products.find((p) => p.id === it.productId)?.variants.find((x) => x.id === it.variantId)
            if (v && v.stock !== null && !input.simulated) v.stock = Math.max(0, v.stock - it.quantity)
          }
        },
        'order.created',
      )
      return order
    },
    setOrderStatus(id: string, status: OrderStatus) {
      const labels: Record<OrderStatus, string> = { pending: 'Aguardando', confirmed: 'Confirmado', preparing: 'Em preparo', ready: 'Pronto para retirada', completed: 'Entregue ao cliente', canceled: 'Cancelado' }
      const o = s().orders.find((x) => x.id === id)
      repo.commit(`Pedido: ${labels[status]}`, { type: 'Pedido', id, label: `#${o?.number}` }, (st) => {
        const x = st.orders.find((v) => v.id === id)
        if (!x) return
        const t = nowIso()
        x.status = status
        x.updatedAt = t
        if (status === 'ready') x.readyAt = t
        if (status === 'completed') x.completedAt = t
        x.timeline.push({ at: t, text: status === 'preparing' ? 'Enviado para a cozinha' : labels[status], actorId: st.currentMemberId, tone: status === 'ready' || status === 'completed' ? 'success' : 'info' })
        emitOrderCompleted(st, x)
      })
    },
    /** Bulk transition in one commit (one "Desfazer" reverts all). */
    setOrdersStatus(ids: string[], status: OrderStatus) {
      repo.commit(`Pedidos em lote: ${status}`, { type: 'Pedido', id: ids.join(','), label: `${ids.length} pedido(s)` }, (st) => {
        const t = nowIso()
        for (const x of st.orders) {
          if (!ids.includes(x.id)) continue
          x.status = status
          x.updatedAt = t
          if (status === 'ready') x.readyAt = t
          if (status === 'completed') x.completedAt = t
          x.timeline.push({ at: t, text: status === 'preparing' ? 'Enviado para a cozinha (em lote)' : status === 'completed' ? 'Entregue ao cliente (em lote)' : `Status: ${status}`, actorId: st.currentMemberId, tone: status === 'completed' ? 'success' : 'info' })
          emitOrderCompleted(st, x)
        }
      })
    },
    callOrder(id: string) {
      repo.commit('Chamou pedido no display', { type: 'Pedido', id, label: `#${s().orders.find((o) => o.id === id)?.number}` }, (st) => {
        const x = st.orders.find((v) => v.id === id)
        if (x) {
          x.calledAt = nowIso()
          x.timeline.push({ at: x.calledAt, text: 'Chamado no display de retirada', actorId: st.currentMemberId, tone: 'info' })
        }
      })
    },
    togglePriority(id: string) {
      repo.commit('Alterou prioridade', null, (st) => {
        const x = st.orders.find((v) => v.id === id)
        if (x) x.priority = !x.priority
      })
    },
    cancelOrder(id: string, reason: string) {
      const o = s().orders.find((x) => x.id === id)
      repo.commit('Cancelou pedido', { type: 'Pedido', id, label: `#${o?.number}` }, (st) => {
        const x = st.orders.find((v) => v.id === id)
        if (!x) return
        const t = nowIso()
        x.status = 'canceled'
        x.canceledReason = reason
        x.updatedAt = t
        x.timeline.push({ at: t, text: `Cancelado: ${reason}`, actorId: st.currentMemberId, tone: 'danger' })
        if (x.payment.status === 'paid') x.timeline.push({ at: t, text: 'Pagamento capturado continua registrado. Abra uma devolução para estornar.', actorId: null, tone: 'warning' })
      })
    },
    createReturn(input: { orderId: string; reason: string; amountCents: number; restock: boolean }): string {
      const id = uid('ret')
      const code = `DV-${34 + s().returns.length}`
      repo.commit('Abriu devolução', { type: 'Devolução', id, label: code }, (st) => {
        st.returns.unshift({ id, code, ...input, status: 'requested', createdAt: nowIso(), resolvedAt: null, note: '' })
        const o = st.orders.find((x) => x.id === input.orderId)
        o?.timeline.push({ at: nowIso(), text: `Devolução ${code} aberta`, actorId: st.currentMemberId, tone: 'warning' })
      })
      return id
    },
    resolveReturn(id: string, status: ReturnRequest['status'], note: string) {
      const r = s().returns.find((x) => x.id === id)
      repo.commit(status === 'refunded' ? 'Registrou estorno' : status === 'approved' ? 'Aprovou devolução' : 'Recusou devolução', { type: 'Devolução', id, label: r?.code ?? id }, (st) => {
        const x = st.returns.find((v) => v.id === id)
        if (!x) return
        x.status = status
        x.note = note
        if (status !== 'approved') x.resolvedAt = nowIso()
        if (status === 'refunded') {
          st.finance.unshift({ id: uid('fin'), kind: 'refund', description: `Estorno ${x.code}`, amountCents: x.amountCents, status: 'confirmed', source: { type: 'return', id: x.id }, category: 'Devoluções', competenceDate: nowIso(), dueDate: null, paymentDate: nowIso(), method: 'pix', simulated: false, history: [{ at: nowIso(), text: 'Estorno registrado na devolução (demonstração)', actorId: st.currentMemberId }] })
        }
      })
    },

    /* ---------- Cash register ---------- */
    openCash(openingCents: number) {
      repo.commit('Abriu caixa', { type: 'Caixa', id: uid('cx'), label: 'Caixa' }, (st) => {
        st.cashSessions.unshift({ id: uid('cx'), openedAt: nowIso(), closedAt: null, openedBy: st.currentMemberId, closedBy: null, openingCents, countedCents: null, status: 'open', movements: [] })
      })
    },
    addCashMovement(type: CashMovement['type'], amountCents: number, note: string) {
      repo.commit(type === 'withdrawal' ? 'Registrou sangria' : 'Registrou suprimento', { type: 'Caixa', id: 'open', label: 'Caixa aberto' }, (st) => {
        const c = st.cashSessions.find((x) => x.status === 'open')
        c?.movements.unshift({ id: uid('cxm'), at: nowIso(), type, amountCents, note, actorId: st.currentMemberId })
      })
    },
    closeCash(countedCents: number) {
      repo.commit('Fechou caixa', { type: 'Caixa', id: 'open', label: 'Caixa' }, (st) => {
        const c = st.cashSessions.find((x) => x.status === 'open')
        if (!c) return
        c.status = 'closed'
        c.closedAt = nowIso()
        c.closedBy = st.currentMemberId
        c.countedCents = countedCents
      })
    },

    /* ---------- Customers & CRM ---------- */
    updateCustomer(id: string, patch: Partial<Customer>, detail?: string) {
      repo.commit('Atualizou cliente', { type: 'Cliente', id, label: s().customers.find((c) => c.id === id)?.name ?? '' }, (st) => {
        const c = st.customers.find((x) => x.id === id)
        if (c) Object.assign(c, patch)
      }, 'customer.updated', detail)
    },
    addCustomerNote(id: string, text: string) {
      repo.commit('Registrou nota', { type: 'Cliente', id, label: s().customers.find((c) => c.id === id)?.name ?? '' }, (st) => {
        st.customers.find((x) => x.id === id)?.notes.unshift({ id: uid('note'), at: nowIso(), text, actorId: st.currentMemberId })
      }, 'customer.updated')
    },
    createCustomer(input: Pick<Customer, 'name' | 'phone' | 'email' | 'preferredChannel' | 'tags'> & { consent: boolean | null }): string {
      const id = uid('cus')
      repo.commit('Cadastrou cliente manualmente', { type: 'Cliente', id, label: input.name }, (st) => {
        st.customers.unshift({ id, name: input.name, phone: input.phone, email: input.email, preferredChannel: input.preferredChannel, tags: input.tags, consent: { marketing: input.consent, updatedAt: input.consent === null ? null : nowIso(), source: input.consent === null ? null : 'Registrado no cadastro manual' }, stage: 'new', notes: [], nextAction: null, source: 'manual', createdAt: nowIso(), mergedInto: null })
      }, 'customer.updated')
      return id
    },
    importCustomers(rows: Record<string, string>[]) {
      repo.commit('Importou clientes', { type: 'Importação', id: uid('imp'), label: 'clientes.csv' }, (st) => {
        for (const r of rows) st.customers.unshift({ id: uid('cus'), name: r.name, phone: r.phone || null, email: r.email || null, preferredChannel: r.phone ? 'whatsapp' : r.email ? 'email' : 'none', tags: ['importado'], consent: { marketing: r.consent === 'sim' ? true : r.consent === 'não' || r.consent === 'nao' ? false : null, updatedAt: r.consent ? nowIso() : null, source: r.consent ? 'Declarado no arquivo importado' : null }, stage: 'new', notes: [], nextAction: null, source: 'import', createdAt: nowIso(), mergedInto: null })
        st.imports.unshift({ id: uid('imp'), entity: 'customers', fileName: 'clientes.csv', status: 'completed', accepted: rows.length, skipped: 0, rejected: 0, at: nowIso(), actorId: st.currentMemberId })
      })
    },
    mergeCustomers(primaryId: string, duplicateId: string, choices: Partial<Pick<Customer, 'name' | 'phone' | 'email'>> & { consent: Customer['consent'] }) {
      const p = s().customers.find((c) => c.id === primaryId)
      repo.commit('Mesclou clientes', { type: 'Cliente', id: primaryId, label: p?.name ?? '' }, (st) => {
        const primary = st.customers.find((c) => c.id === primaryId)
        const dup = st.customers.find((c) => c.id === duplicateId)
        if (!primary || !dup) return
        Object.assign(primary, choices, { tags: [...new Set([...primary.tags, ...dup.tags])], notes: [...primary.notes, ...dup.notes] })
        dup.mergedInto = primaryId
        for (const o of st.orders) if (o.customerId === duplicateId) o.customerId = primaryId
      }, 'customer.updated', 'Registro duplicado preservado na auditoria; pode ser revertido')
    },
    toggleTask(id: string) {
      repo.commit('Atualizou tarefa', null, (st) => {
        const t = st.crmTasks.find((x) => x.id === id)
        if (t) t.done = !t.done
      })
    },
    createTask(input: { customerId: string | null; title: string; dueAt: string; assigneeId: string }) {
      repo.commit('Criou tarefa', { type: 'Tarefa', id: uid('tsk'), label: input.title }, (st) => {
        st.crmTasks.unshift({ id: uid('tsk'), ...input, done: false })
      })
    },
    /**
     * ERP inbox for CRM events. Idempotent by key: a repeated delivery changes nothing.
     * deal.won → note on the customer + notification (a draft order is a next step, see report).
     * Returns the keys acknowledged so the CRM can mark them delivered.
     */
    receiveCrmEvents(events: readonly CrmEvent[]): string[] {
      const seen = new Set(s().crmInbox ?? [])
      const fresh = events.filter((e) => !seen.has(e.idempotencyKey))
      if (!fresh.length) return events.map((e) => e.idempotencyKey)
      repo.commit('Recebeu eventos do CRM', { type: 'Integração', id: 'crm', label: 'SeuMei CRM' }, (st) => {
        st.crmInbox = [...(st.crmInbox ?? []), ...fresh.map((e) => e.idempotencyKey)].slice(-500)
        for (const e of fresh) {
          if (e.type === 'lead.converted') {
            // Never two customers for one person: same id or same phone/e-mail → link, don't create.
            const existing = sameCustomerAs(st.customers, e.payload)
            if (existing) {
              existing.notes.unshift({ id: `note_${e.idempotencyKey}`, at: e.at, text: `Lead do CRM ligado a este cadastro (${e.payload.name}).`, actorId: st.currentMemberId })
            } else {
              st.customers.unshift(customerFromLead(e.payload, e.at, st.currentMemberId))
              pushNotification(st, { kind: 'crm', severity: 'success', title: 'Novo cliente vindo do CRM', body: `${e.payload.name} virou cliente.`, href: `/erp/customers/${e.payload.customerId}` })
            }
            continue
          }
          if (isTicketEvent(e)) {
            const target = st.customers.find((c) => c.id === e.payload.customerId)
            target?.notes.unshift({ id: `note_${e.idempotencyKey}`, at: e.at, text: `${e.type === 'ticket.opened' ? 'Atendimento aberto' : 'Atendimento resolvido'} no CRM: ${e.payload.subject}`, actorId: st.currentMemberId })
            if (e.type === 'ticket.opened') pushNotification(st, { kind: 'crm', severity: 'warning', title: 'Atendimento aberto no CRM', body: `${e.payload.subject}${target ? ` · ${target.name}` : ''}`, href: target ? `/erp/customers/${target.id}` : '/erp/crm' })
            continue
          }
          if (!isDealEvent(e)) continue
          const customer = e.payload.customerId ? st.customers.find((c) => c.id === e.payload.customerId) : undefined
          const value = (e.payload.valueCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
          if (e.type === 'deal.won') {
            customer?.notes.unshift({ id: `note_${e.idempotencyKey}`, at: e.at, text: `Oportunidade ganha no CRM: ${e.payload.title} (${value})`, actorId: st.currentMemberId })
            pushNotification(st, { kind: 'crm', severity: 'success', title: 'Oportunidade ganha no CRM', body: `${e.payload.title}${customer ? ` · ${customer.name}` : ''} · ${value}`, href: customer ? `/erp/customers/${customer.id}` : '/erp/crm' })
          } else if (customer) {
            customer.notes.unshift({ id: `note_${e.idempotencyKey}`, at: e.at, text: `Oportunidade perdida no CRM: ${e.payload.title}`, actorId: st.currentMemberId })
          }
        }
      })
      return events.map((e) => e.idempotencyKey)
    },
    /** Outcome of delivering the ERP outbox (ERP → CRM). Delivered keys stop; failed ones wait for "Tentar de novo". */
    settleErpEvents(result: { acknowledged: readonly string[]; failed: readonly { key: string; error: string }[] }) {
      const outbox = s().erpOutbox ?? []
      const t = nowIso()
      const settle = (list: NonNullable<ErpState['erpOutbox']>) => markFailedKeys(markDeliveredKeys(list, result.acknowledged, t), result.failed, t)
      if (settle(outbox) === outbox) return
      // Delivery bookkeeping is not "work": a "Desfazer" must never put a delivered event back in the queue.
      repo.prefer((st) => {
        st.erpOutbox = [...settle(st.erpOutbox ?? [])]
      })
    },
    retryErpEvent(key: string) {
      const outbox = s().erpOutbox ?? []
      if (retryKey(outbox, key) === outbox) return
      repo.prefer((st) => {
        st.erpOutbox = [...retryKey(st.erpOutbox ?? [], key)]
      })
    },
    createCampaign(input: Omit<Campaign, 'id' | 'actual'>): string {
      const id = uid('cmp')
      repo.commit('Criou campanha', { type: 'Campanha', id, label: input.name }, (st) => {
        st.campaigns.unshift({ ...input, id, actual: null })
      })
      return id
    },
    /**
     * Sends a campaign over WhatsApp. The plan is recomputed HERE from the current state (never
     * trusted from the screen), so consent, suppression and frequency are always enforced.
     * Replies go to the CRM as `campaign.replied`; a "SAIR" updates consent + suppression at once.
     */
    sendBroadcast(input: { campaignId: string; templateId: string; rule: SegmentRule; scheduledAtMs: number | null; businessType: BusinessType | null }): { ok: true; id: string; sent: number } | { ok: false; message: string } {
      const state = s()
      const campaign = state.campaigns.find((c) => c.id === input.campaignId)
      const template = messageTemplatesFromErp(state, input.businessType).find((t) => t.id === input.templateId) ?? null
      if (!campaign) return { ok: false, message: 'Campanha não encontrada.' }
      const nowMs = Date.now()
      const plan = planBroadcast({ recipients: recipientsFromErp(state), rule: input.rule, template, suppressed: suppressedPhones(state), nowMs, scheduledAtMs: input.scheduledAtMs })
      if (plan.errors.length || !template) return { ok: false, message: plan.errors[0] ?? 'Escolha um modelo.' }
      const id = uid('bc')
      const deliveries = simulateDeliveries(plan.eligible, plan.sendAtMs)
      repo.commit('Disparou campanha no WhatsApp', { type: 'Campanha', id: campaign.id, label: campaign.name }, (st) => {
        const t = nowIso()
        st.broadcasts = [{ id, campaignId: campaign.id, templateId: template.id, templateName: template.name, category: template.category, rule: input.rule, sendAt: new Date(plan.sendAtMs).toISOString(), createdAt: t, costCents: plan.costCents, blocked: plan.blocked, deliveries }, ...(st.broadcasts ?? [])]
        const c = st.campaigns.find((x) => x.id === campaign.id)
        if (c) {
          c.status = plan.sendAtMs > nowMs + 60_000 ? 'scheduled' : 'running'
          c.audienceSize = plan.eligible.length
          c.actual = { reach: (c.actual?.reach ?? 0) + deliveries.length, orders: c.actual?.orders ?? 0, revenueCents: c.actual?.revenueCents ?? 0 }
        }
        for (const d of deliveries) {
          if (d.outcome === 'sent') continue
          const customer = st.customers.find((x) => x.id === d.customerId)
          if (d.outcome === 'opted-out' && customer) {
            customer.consent = { marketing: false, updatedAt: d.at, source: `Respondeu SAIR na campanha "${campaign.name}"` }
            const phone = (customer.phone ?? '').replace(/\D/g, '')
            if (phone && !(st.suppressionList ?? []).some((x) => x.phone === phone)) st.suppressionList = [...(st.suppressionList ?? []), { phone, customerId: customer.id, at: d.at, source: `SAIR · ${campaign.name}` }]
          }
          const event: CampaignRepliedEvent = { id: uid('evt'), type: 'campaign.replied', source: 'erp', idempotencyKey: `${id}:${d.customerId}`, version: 1, at: d.at, deliveredAt: null, payload: { broadcastId: id, campaignName: campaign.name, customerId: d.customerId, text: d.reply ?? '', repliedAt: d.at, optedOut: d.outcome === 'opted-out' } }
          st.erpOutbox = [...enqueueOnce(st.erpOutbox ?? [], event)].slice(-500)
        }
      })
      return { ok: true, id, sent: deliveries.length }
    },
    /** Manual LGPD action: block a phone for every future send. */
    suppressPhone(customerId: string) {
      const c = s().customers.find((x) => x.id === customerId)
      const phone = (c?.phone ?? '').replace(/\D/g, '')
      if (!c || !phone) return
      repo.commit('Bloqueou contato para disparos', { type: 'Cliente', id: c.id, label: c.name }, (st) => {
        const t = nowIso()
        if (!(st.suppressionList ?? []).some((x) => x.phone === phone)) st.suppressionList = [...(st.suppressionList ?? []), { phone, customerId: c.id, at: t, source: 'Bloqueio manual' }]
        const target = st.customers.find((x) => x.id === c.id)
        if (target) target.consent = { marketing: false, updatedAt: t, source: 'Bloqueio manual na lista de supressão' }
      })
    },
    unsuppressPhone(phone: string) {
      repo.commit('Removeu contato da lista de bloqueio', { type: 'Integração', id: 'lgpd', label: phone }, (st) => {
        st.suppressionList = (st.suppressionList ?? []).filter((x) => x.phone !== phone)
      })
    },
    setCampaignStatus(id: string, status: Campaign['status']) {
      repo.commit('Alterou campanha', { type: 'Campanha', id, label: s().campaigns.find((c) => c.id === id)?.name ?? '' }, (st) => {
        const c = st.campaigns.find((x) => x.id === id)
        if (c) c.status = status
      })
    },
    toggleAutomation(id: string) {
      repo.commit('Alterou automação', { type: 'Automação', id, label: s().automations.find((a) => a.id === id)?.name ?? '' }, (st) => {
        const a = st.automations.find((x) => x.id === id)
        if (a) a.status = a.status === 'active' ? 'paused' : 'active'
      })
    },
    runAutomation(id: string) {
      repo.commit('Executou automação manualmente', { type: 'Automação', id, label: s().automations.find((a) => a.id === id)?.name ?? '' }, (st) => {
        const a = st.automations.find((x) => x.id === id)
        if (!a) return
        const t = nowIso()
        a.lastRunAt = t
        a.runs.unshift({ id: uid('run'), at: t, result: a.status === 'error' ? 'failed' : 'success', note: a.status === 'error' ? 'Mesmo erro: corrija o produto sem foto' : 'Execução manual de demonstração' })
      })
    },

    /* ---------- Finance ---------- */
    createFinanceEntry(input: Pick<FinanceEntry, 'kind' | 'description' | 'amountCents' | 'status' | 'category' | 'competenceDate' | 'dueDate' | 'method' | 'costCenter'>): string {
      const id = uid('fin')
      repo.commit('Lançou no financeiro', { type: 'Financeiro', id, label: input.description }, (st) => {
        st.finance.unshift({ ...input, id, source: { type: 'manual', id: null }, paymentDate: input.status === 'confirmed' ? nowIso() : null, simulated: false, history: [{ at: nowIso(), text: 'Lançamento manual', actorId: st.currentMemberId }] })
      }, 'finance.created')
      return id
    },
    setFinanceStatus(id: string, status: FinanceEntry['status']) {
      repo.commit(status === 'confirmed' ? 'Confirmou pagamento' : 'Alterou lançamento', { type: 'Financeiro', id, label: s().finance.find((f) => f.id === id)?.description ?? '' }, (st) => {
        const f = st.finance.find((x) => x.id === id)
        if (!f) return
        f.status = status
        if (status === 'confirmed') f.paymentDate = nowIso()
        f.history.unshift({ at: nowIso(), text: status === 'confirmed' ? 'Marcado como pago' : status === 'canceled' ? 'Cancelado' : `Status: ${status}`, actorId: st.currentMemberId })
      })
    },

    /* ---------- Notifications ---------- */
    markNotifications(ids: string[], read: boolean) {
      repo.commit(read ? 'Marcou notificações como lidas' : 'Marcou como não lida', null, (st) => {
        for (const n of st.notifications) if (ids.includes(n.id)) n.read = read
      })
    },
    updateNotificationPrefs(prefs: NotificationPrefs) {
      repo.commit('Atualizou preferências de notificação', { type: 'Preferências', id: 'notif', label: 'Notificações' }, (st) => {
        st.notificationPrefs = prefs
      })
    },

    /* ---------- Team ---------- */
    inviteMember(input: { name: string; email: string; role: RoleId }): string {
      const id = uid('mbr')
      repo.commit('Convidou pessoa', { type: 'Equipe', id, label: input.name }, (st) => {
        st.members.push({ ...input, id, status: 'invited', lastActiveAt: null, invitedAt: nowIso(), extraCapabilities: [] })
      }, 'member.invited', `Papel: ${input.role}`)
      return id
    },
    updateMember(id: string, patch: Partial<Member>, detail?: string) {
      repo.commit('Alterou pessoa da equipe', { type: 'Equipe', id, label: memberLabel(id) }, (st) => {
        const m = st.members.find((x) => x.id === id)
        if (m) Object.assign(m, patch)
      }, undefined, detail)
    },
    removeMember(id: string) {
      repo.commit('Revogou acesso', { type: 'Equipe', id, label: memberLabel(id) }, (st) => {
        st.members = st.members.filter((m) => m.id !== id)
      })
    },

    /* ---------- Store, settings, prefs ---------- */
    updateStore(patch: Partial<StoreSettings>, text: string) {
      repo.commit('Atualizou loja', { type: 'Loja', id: 'store', label: 'Configuração da loja' }, (st) => {
        Object.assign(st.store, patch)
        st.store.history.unshift({ id: uid('sh'), at: nowIso(), text, actorId: st.currentMemberId })
      })
    },
    logExport(label: string, detail: string) {
      repo.commit('Exportou dados', { type: 'Exportação', id: uid('exp'), label }, () => {}, undefined, detail)
    },
    markStorePreviewed() {
      repo.commit('Abriu prévia da loja', null, () => {}, 'store.previewed')
    },

    /* ---------- ERP appearance (company policy + personal looks) ---------- */
    setAppearancePolicy(policy: AppearancePolicy) {
      const at = nowIso()
      repo.prefer((st) => {
        const cur = st.appearance ?? { policy: DEFAULT_POLICY, personal: {} }
        st.appearance = { ...cur, policy: { ...policy, updatedAt: at, updatedBy: st.currentMemberId } }
      }, true)
      repo.commit('Alterou política de aparência', { type: 'Aparência', id: 'policy', label: 'Opções da empresa' }, () => {})
    },
    /** `null` removes the override: the member goes back to inheriting the company default. */
    /** Accepts an updater so rapid toggles compose on the latest value instead of a stale render. */
    setPersonalLook(memberId: string, next: PersonalLook | null | ((cur: PersonalLook | null) => PersonalLook | null)) {
      repo.prefer((st) => {
        const cur = st.appearance ?? { policy: DEFAULT_POLICY, personal: {} }
        const personal = { ...cur.personal }
        const look = typeof next === 'function' ? next(personal[memberId] ?? null) : next
        if (look) personal[memberId] = look
        else delete personal[memberId]
        st.appearance = { ...cur, personal }
      }, true)
    },
    updateSettings(patch: Partial<CompanySettings>, text = 'Atualizou configurações') {
      repo.commit(text, { type: 'Configurações', id: 'settings', label: 'Empresa' }, (st) => {
        st.settings = { ...st.settings, ...patch, defaults: { ...st.settings.defaults, ...(patch.defaults ?? {}) } }
      })
    },
    updateDashboard(patch: Partial<DashboardPrefs>, customized = true) {
      repo.prefer((st) => {
        st.dashboard = { ...st.dashboard, ...patch, customizedAt: customized ? nowIso() : st.dashboard.customizedAt }
      })
      if (customized) repo.emitEvent('dashboard.customized')
    },
    setShellLook(memberId: string, look: import('@/domain/theme/shell').ShellLook | null) {
      repo.prefer((st) => {
        const shell = { ...(st.ui.shell ?? {}) }
        if (look) shell[memberId] = look
        else delete shell[memberId]
        st.ui = { ...st.ui, shell }
      }, true)
    },
    /** Grammar: `company` for everyone, `personal` only for this member. `null` clears the choice. */
    setGrammar(scope: 'company' | 'personal', memberId: string, id: string | null) {
      repo.prefer((st) => {
        const g = { company: st.ui.grammar?.company, personal: { ...(st.ui.grammar?.personal ?? {}) } }
        if (scope === 'company') g.company = id ?? undefined
        else if (id) g.personal[memberId] = id
        else delete g.personal[memberId]
        st.ui = { ...st.ui, grammar: g }
      }, true)
    },
    /** Menu pins, collapsed groups and custom groups are personal: they only touch the current member. */
    togglePin(id: string) {
      repo.prefer((st) => writeNav(st, (p) => togglePinned(p, id)))
    },
    toggleGroup(id: string) {
      repo.prefer((st) => writeNav(st, (p) => toggleCollapsed(p, id)))
    },
    setNavGroups(groups: CustomNavGroup[]) {
      repo.prefer((st) => writeNav(st, (p) => ({ ...p, groups })))
    },
    resetNavPrefs() {
      repo.prefer((st) => writeNav(st, () => EMPTY_NAV_PREFS))
    },
    setChrome(memberId: string, prefs: import('@/domain/theme/shell').ChromePrefs) {
      repo.prefer((st) => {
        st.ui.chrome = { ...(st.ui.chrome ?? {}), [memberId]: prefs }
      })
    },
    /** `null` returns the member to the default of their role. */
    setCrmExperience(memberId: string, experience: import('@/domain/crm/experience').CrmExperience | null) {
      repo.prefer((st) => {
        const next = { ...(st.ui.crmExperience ?? {}) }
        if (experience) next[memberId] = experience
        else delete next[memberId]
        st.ui.crmExperience = next
      })
    },
    pushRecent(href: string, label: string) {
      const cur = s()
      if (!cur || cur.ui.recent[0]?.href === href) return
      repo.prefer((st) => {
        st.ui.recent = [{ href, label, at: nowIso() }, ...st.ui.recent.filter((r) => r.href !== href)].slice(0, 8)
      })
    },
  }
}

export type ErpActions = ReturnType<typeof createActions>

/* ====================================================================== */
/* React bindings                                                         */
/* ====================================================================== */

interface Ctx {
  repo: ErpRepository
  actions: ErpActions
}
const StoreContext = createContext<Ctx | null>(null)

export function ErpStoreProvider({ companyId, seedOptions, children }: { companyId: string; seedOptions?: SeedOptions; children: ReactNode }) {
  const [ctx] = useState<Ctx>(() => {
    const repo = new ErpRepository(companyId, seedOptions)
    return { repo, actions: createActions(repo) }
  })
  useEffect(() => {
    const { repo } = ctx
    repo.hydrate()
    const onStorage = (e: StorageEvent) => {
      if (e.key === repo.key) repo.adoptExternal(e.newValue)
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') repo.flush()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('pagehide', repo.flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      repo.flush()
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pagehide', repo.flush)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [ctx])
  return <StoreContext value={ctx}>{children}</StoreContext>
}

function useCtx() {
  const ctx = use(StoreContext)
  if (!ctx) throw new Error('ErpStoreProvider missing')
  return ctx
}

/** Current state or `null` while hydrating from localStorage. */
export function useErpMaybe(): ErpState | null {
  const { repo } = useCtx()
  return useSyncExternalStore(repo.subscribe, repo.getSnapshot, repo.getServerSnapshot)
}

/** Use inside <StoreGate>: state is guaranteed. */
export function useErp(): ErpState {
  const s = useErpMaybe()
  if (!s) throw new Error('useErp used outside StoreGate')
  return s
}

export function useErpActions(): ErpActions {
  return useCtx().actions
}

/** Whether the stored example data came from an older or different demo pack. */
export function useSeedNotice(): { outdated: boolean; expected: SeedProfile; current: SeedProfile | null } {
  const { repo } = useCtx()
  const state = useErp()
  const expected = repo.expectedProfile
  return { outdated: isSeedOutdated(state, expected), expected, current: state.seed?.profile ?? null }
}

export function useDomainEvents(handler: (e: HomeEvent) => void) {
  const { repo } = useCtx()
  const onEvent = useEffectEvent(handler)
  useEffect(() => {
    const l: EventListener = (e) => onEvent(e)
    repo.eventListeners.add(l)
    return () => {
      repo.eventListeners.delete(l)
    }
  }, [repo])
}

/** Ticking clock for timers (kitchen, pickup). Client-only; starts after mount. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(t)
  }, [intervalMs])
  return now
}

export function StoreGate({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const s = useErpMaybe()
  return s ? children : fallback
}
