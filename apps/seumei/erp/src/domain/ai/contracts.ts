import { z } from 'zod'

/**
 * Assistente SeuMei — local contracts. In this phase every run is produced by the on-device
 * simulator (simulator.ts) over the demo data of this browser: no model, API or external tool
 * is called. The shapes mirror what a server runtime will return so the UI does not change.
 */

export const AiToolIdSchema = z.enum(['sales.summary', 'stock.health', 'customers.reactivation', 'finance.dues', 'catalog.margins', 'crm.createTask', 'catalog.top'])
export type AiToolId = z.infer<typeof AiToolIdSchema>

export const AiContextRefSchema = z.object({
  kind: z.enum(['orders', 'products', 'ingredients', 'customers', 'finance', 'combos']),
  label: z.string().max(80),
  count: z.number().int().nonnegative(),
  href: z.string().startsWith('/erp'),
})
export type AiContextRef = z.infer<typeof AiContextRefSchema>

export const AiStepSchema = z.object({
  id: z.string(),
  label: z.string().max(120),
  tool: AiToolIdSchema.nullable(),
  status: z.enum(['done', 'skipped', 'error']),
})
export type AiStep = z.infer<typeof AiStepSchema>

export const AiResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('metrics'), items: z.array(z.object({ label: z.string(), value: z.string(), tone: z.enum(['neutral', 'success', 'warning', 'danger']).default('neutral') })).max(6) }),
  z.object({
    kind: z.literal('table'),
    columns: z.array(z.string()).min(1).max(4),
    rows: z.array(z.array(z.string())).max(12),
    href: z.string().startsWith('/erp').optional(),
  }),
])
export type AiResult = z.infer<typeof AiResultSchema>

/** A side effect the assistant proposes; nothing runs until the person confirms. */
export const AiApprovalSchema = z.object({
  tool: AiToolIdSchema,
  title: z.string().max(120),
  detail: z.string().max(400),
  payload: z.record(z.string(), z.string()),
  status: z.enum(['pending', 'approved', 'rejected']),
})
export type AiApproval = z.infer<typeof AiApprovalSchema>

export const AiRunSchema = z.object({
  steps: z.array(AiStepSchema).max(8),
  context: z.array(AiContextRefSchema).max(6),
  results: z.array(AiResultSchema).max(3),
  approval: AiApprovalSchema.optional(),
  followUps: z.array(z.string().max(80)).max(3),
})
export type AiRun = z.infer<typeof AiRunSchema>

export const AiMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  text: z.string().max(2000),
  at: z.string(),
  run: AiRunSchema.optional(),
  error: z.string().max(200).optional(),
})
export type AiMessage = z.infer<typeof AiMessageSchema>

export const AiConversationSchema = z.object({
  id: z.string(),
  title: z.string().max(80),
  createdAt: z.string(),
  updatedAt: z.string(),
  messages: z.array(AiMessageSchema).max(60),
})
export type AiConversation = z.infer<typeof AiConversationSchema>

export const AI_MAX_PROMPT = 500
export const AI_MAX_CONVERSATIONS = 20

/** Tolerant read of persisted conversations: invalid rows are dropped, never thrown. */
export function sanitizeConversations(raw: unknown): AiConversation[] {
  if (!Array.isArray(raw)) return []
  const out: AiConversation[] = []
  for (const r of raw) {
    const parsed = AiConversationSchema.safeParse(r)
    if (parsed.success) out.push(parsed.data)
    if (out.length >= AI_MAX_CONVERSATIONS) break
  }
  return out
}
