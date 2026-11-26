/**
 * One outbox mechanism for the whole suite (ERP ↔ CRM ↔ connectors).
 *
 * Each side keeps the events it EMITS (the producer owns its outbox) and the idempotency keys it
 * has PROCESSED (the consumer owns its inbox ledger). The rules below are the same on both sides:
 *
 *  - one event per `idempotencyKey`, ever (enqueue is a no-op on a repeated key);
 *  - delivery is at-least-once: the consumer dedupes by key, so redelivery is harmless;
 *  - a failed delivery stays visible with its error and is only retried on "Tentar de novo".
 *
 * Pure functions over arrays; persistence is the caller's job.
 */

export type AppSide = 'erp' | 'crm'

export interface OutboxEnvelope {
  id: string
  type: string
  idempotencyKey: string
  version: number
  at: string
  deliveredAt: string | null
  /** Producer side. Missing on events persisted before the unified outbox = the CRM. */
  source?: AppSide
  /** Connector/app this event travels through (for the "Eventos" tab). Missing = the CRM app. */
  channel?: string
  attempts?: number
  lastError?: string | null
  lastAttemptAt?: string | null
}

export type DeliveryState = 'pending' | 'delivered' | 'failed'

export const DELIVERY_META: Record<DeliveryState, { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  pending: { label: 'Pendente', tone: 'warning' },
  delivered: { label: 'Entregue', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
}

export function deliveryState(e: Pick<OutboxEnvelope, 'deliveredAt' | 'lastError'>): DeliveryState {
  if (e.deliveredAt) return 'delivered'
  if (e.lastError) return 'failed'
  return 'pending'
}

/** Ready to be sent: not delivered and not parked as failed. */
export function dueEvents<E extends OutboxEnvelope>(list: readonly E[]): E[] {
  return list.filter((e) => deliveryState(e) === 'pending')
}

export function enqueueOnce<E extends OutboxEnvelope>(list: readonly E[], event: E): readonly E[] {
  return list.some((e) => e.idempotencyKey === event.idempotencyKey) ? list : [...list, event]
}

export function markDeliveredKeys<E extends OutboxEnvelope>(list: readonly E[], keys: readonly string[], now: string): readonly E[] {
  if (!keys.length) return list
  const set = new Set(keys)
  if (!list.some((e) => set.has(e.idempotencyKey) && !e.deliveredAt)) return list
  return list.map((e) => (set.has(e.idempotencyKey) && !e.deliveredAt ? { ...e, deliveredAt: now, lastError: null, attempts: (e.attempts ?? 0) + 1, lastAttemptAt: now } : e))
}

export function markFailedKeys<E extends OutboxEnvelope>(list: readonly E[], failures: readonly { key: string; error: string }[], now: string): readonly E[] {
  if (!failures.length) return list
  const byKey = new Map(failures.map((f) => [f.key, f.error]))
  return list.map((e) => {
    const error = byKey.get(e.idempotencyKey)
    if (error === undefined || e.deliveredAt) return e
    return { ...e, lastError: error.slice(0, 200), attempts: (e.attempts ?? 0) + 1, lastAttemptAt: now }
  })
}

/** "Tentar de novo": the event goes back to pending; the next sync sends it again. */
export function retryKey<E extends OutboxEnvelope>(list: readonly E[], key: string): readonly E[] {
  const target = list.find((e) => e.idempotencyKey === key)
  if (!target || deliveryState(target) !== 'failed') return list
  return list.map((e) => (e.idempotencyKey === key ? { ...e, lastError: null } : e))
}

/* ---------- Read model for the "Eventos" tab ---------- */

export const EVENT_LABEL: Record<string, { label: string; from: AppSide; to: AppSide }> = {
  'deal.won': { label: 'Oportunidade ganha', from: 'crm', to: 'erp' },
  'deal.lost': { label: 'Oportunidade perdida', from: 'crm', to: 'erp' },
  'order.completed': { label: 'Venda concluída', from: 'erp', to: 'crm' },
  'campaign.replied': { label: 'Resposta de campanha', from: 'erp', to: 'crm' },
}

export interface OutboxRow {
  key: string
  type: string
  label: string
  from: AppSide
  to: AppSide
  channel: string
  state: DeliveryState
  at: string
  attempts: number
  lastError: string | null
  summary: string
}

export function outboxRows(events: readonly (OutboxEnvelope & { summary?: string })[], channel?: string): OutboxRow[] {
  return events
    .map((e) => {
      const meta = EVENT_LABEL[e.type]
      const from = e.source ?? meta?.from ?? 'crm'
      return {
        key: e.idempotencyKey,
        type: e.type,
        label: meta?.label ?? e.type,
        from,
        to: meta?.to ?? (from === 'erp' ? 'crm' : 'erp'),
        channel: e.channel ?? 'crm',
        state: deliveryState(e),
        at: e.at,
        attempts: e.attempts ?? (e.deliveredAt ? 1 : 0),
        lastError: e.lastError ?? null,
        summary: e.summary ?? '',
      } satisfies OutboxRow
    })
    .filter((r) => !channel || r.channel === channel)
    .sort((a, b) => b.at.localeCompare(a.at))
}

export function outboxCounts(rows: readonly OutboxRow[]): Record<DeliveryState, number> {
  const out: Record<DeliveryState, number> = { pending: 0, delivered: 0, failed: 0 }
  for (const r of rows) out[r.state]++
  return out
}
