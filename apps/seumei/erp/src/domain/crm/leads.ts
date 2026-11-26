import { type CrmState, type CustomerRef, type ID, LEAD_SOURCE_LABEL, type Lead, type LeadConvertedEvent, type LeadInput, LeadInputSchema, type LeadSource, type LeadStatus } from './contracts'
import { type CrmCtx, CrmError } from './pipeline'

/**
 * Leads: people interested but not customers yet (owner: CRM). Converting a lead hands it to the
 * ERP (owner of the master record) through `lead.converted`. Conversion is idempotent twice over:
 * the lead remembers its customer (a second click does nothing) and the event key is fixed, so
 * the ERP never creates two customers for the same person.
 */

const list = (s: CrmState) => s.leads ?? []
const digits = (v: string | null) => (v ?? '').replace(/\D/g, '')
/** Last 10–11 digits: "+55 11 9…" and "11 9…" are the same phone. */
const phoneKey = (v: string | null) => digits(v).slice(-11)

function issues(e: { issues: { path: PropertyKey[]; message: string }[] }) {
  const out: Record<string, string> = {}
  for (const i of e.issues) out[i.path.map(String).join('.') || '_'] ??= i.message
  return out
}

/* ---------- Score (pure, explainable) ---------- */

export interface ScoreReason {
  label: string
  points: number
}

const SOURCE_POINTS: Record<LeadSource, number> = { indicacao: 25, whatsapp: 15, balcao: 15, site: 10, instagram: 10, outro: 5 }

export function scoreLead(l: Pick<Lead, 'phone' | 'email' | 'companyName' | 'source' | 'status' | 'interest' | 'ownerId'>): { score: number; reasons: ScoreReason[] } {
  const reasons: ScoreReason[] = [{ label: `Origem: ${LEAD_SOURCE_LABEL[l.source]}`, points: SOURCE_POINTS[l.source] }]
  if (l.phone) reasons.push({ label: 'Tem telefone', points: 15 })
  if (l.email) reasons.push({ label: 'Tem e-mail', points: 5 })
  if (l.companyName) reasons.push({ label: 'É empresa (B2B)', points: 15 })
  if (l.interest.trim().length >= 10) reasons.push({ label: 'Disse o que procura', points: 10 })
  if (l.ownerId) reasons.push({ label: 'Tem responsável', points: 5 })
  if (l.status === 'contacted') reasons.push({ label: 'Já respondeu', points: 10 })
  if (l.status === 'qualified') reasons.push({ label: 'Qualificado', points: 25 })
  return { score: Math.min(100, reasons.reduce((a, r) => a + r.points, 0)), reasons }
}

/* ---------- Reducers ---------- */

export function createLead(state: CrmState, raw: LeadInput, ctx: CrmCtx): { state: CrmState; lead: Lead } {
  const r = LeadInputSchema.safeParse(raw)
  if (!r.success) throw new CrmError('Revise os campos destacados.', issues(r.error))
  const v = r.data
  const dupe = list(state).find((l) => l.status !== 'discarded' && ((v.phone && phoneKey(l.phone) === phoneKey(v.phone)) || (v.email && l.email === v.email)))
  if (dupe) throw new CrmError(`Já existe um lead com este contato: ${dupe.name}.`, { phone: 'Contato já cadastrado como lead.' })
  const base = { ...v, status: 'new' as LeadStatus }
  const lead: Lead = { id: ctx.newId('lead'), ...v, status: 'new', score: scoreLead(base).score, createdAt: ctx.now, updatedAt: ctx.now, customerId: null, convertedAt: null, discardReason: null, version: 1 }
  return { state: { ...state, leads: [lead, ...list(state)] }, lead }
}

function patchLead(state: CrmState, id: ID, ctx: CrmCtx, fn: (l: Lead) => Partial<Lead>): CrmState {
  const l = list(state).find((x) => x.id === id)
  if (!l) throw new CrmError('Lead não encontrado.')
  if (l.status === 'converted') throw new CrmError('Este lead já virou cliente. Edite o cadastro no ERP.')
  const next = { ...l, ...fn(l), updatedAt: ctx.now, version: l.version + 1 }
  next.score = scoreLead(next).score
  return { ...state, leads: list(state).map((x) => (x.id === id ? next : x)) }
}

export function setLeadStatus(state: CrmState, id: ID, status: Exclude<LeadStatus, 'converted' | 'discarded'>, ctx: CrmCtx): CrmState {
  return patchLead(state, id, ctx, () => ({ status, discardReason: null }))
}

export function assignLead(state: CrmState, id: ID, ownerId: ID | null, ctx: CrmCtx): CrmState {
  return patchLead(state, id, ctx, () => ({ ownerId }))
}

export function discardLead(state: CrmState, id: ID, reason: string, ctx: CrmCtx): CrmState {
  const text = reason.trim()
  if (text.length < 3) throw new CrmError('Conte em poucas palavras por que o lead foi descartado.', { reason: 'Diga o motivo.' })
  return patchLead(state, id, ctx, () => ({ status: 'discarded', discardReason: text.slice(0, 200) }))
}

/** ERP customer that is the same person (phone or e-mail), if any. */
export function matchCustomer(lead: Pick<Lead, 'phone' | 'email'>, customers: readonly CustomerRef[]): CustomerRef | null {
  const p = phoneKey(lead.phone)
  const e = lead.email?.toLowerCase() ?? ''
  return customers.find((c) => (p.length >= 10 && phoneKey(c.phone) === p) || (e && c.email?.toLowerCase() === e)) ?? null
}

/** Deterministic id proposed to the ERP: converting twice can never mint two customers. */
export const customerIdForLead = (leadId: ID) => `cus_${leadId}`

export interface ConvertResult {
  state: CrmState
  customerId: ID
  /** True when the lead was linked to an ERP customer that already existed. */
  matchedExisting: boolean
}

export function convertLead(state: CrmState, id: ID, customers: readonly CustomerRef[], ctx: CrmCtx): ConvertResult {
  const lead = list(state).find((x) => x.id === id)
  if (!lead) throw new CrmError('Lead não encontrado.')
  if (lead.customerId) return { state, customerId: lead.customerId, matchedExisting: true }
  if (lead.status === 'discarded') throw new CrmError('Reabra o lead antes de converter.')
  const match = matchCustomer(lead, customers)
  const customerId = match?.id ?? customerIdForLead(lead.id)
  const key = `${lead.id}:converted`
  const event: LeadConvertedEvent = {
    id: ctx.newId('evt'),
    type: 'lead.converted',
    idempotencyKey: key,
    version: lead.version + 1,
    at: ctx.now,
    payload: { leadId: lead.id, customerId, name: lead.name, phone: lead.phone, email: lead.email, companyName: lead.companyName, matchedExisting: Boolean(match) },
    deliveredAt: null,
  }
  const converted: Lead = { ...lead, status: 'converted', customerId, convertedAt: ctx.now, updatedAt: ctx.now, version: lead.version + 1 }
  return {
    state: {
      ...state,
      leads: list(state).map((x) => (x.id === id ? converted : x)),
      outbox: state.outbox.some((e) => e.idempotencyKey === key) ? state.outbox : [...state.outbox, event],
    },
    customerId,
    matchedExisting: Boolean(match),
  }
}

/* ---------- Read side ---------- */

export function leadCounts(leads: readonly Lead[]): Record<LeadStatus | 'open', number> {
  const out = { open: 0, new: 0, contacted: 0, qualified: 0, converted: 0, discarded: 0 }
  for (const l of leads) {
    out[l.status]++
    if (l.status !== 'converted' && l.status !== 'discarded') out.open++
  }
  return out
}

/** Leads without an owner that arrived more than `minutes` ago (feeds "Fila do dia"). */
export function unattendedLeads(leads: readonly Lead[], nowMs: number, minutes = 30): Lead[] {
  return leads.filter((l) => l.status === 'new' && !l.ownerId && nowMs - Date.parse(l.createdAt) > minutes * 60_000)
}

/* ---------- Demo seed ---------- */

type LeadSeed = [name: string, phone: string | null, email: string | null, company: string | null, source: LeadSource, status: LeadStatus, interest: string, hoursAgo: number, owned: boolean]

const LEAD_SEEDS: LeadSeed[] = [
  ['Patrícia Nogueira', '11987654301', null, null, 'instagram', 'new', 'Viu o post e quer saber o preço do combo.', 2, false],
  ['Grupo Aurora Eventos', '11934567812', 'contato@auroraeventos.com.br', 'Grupo Aurora Eventos', 'indicacao', 'qualified', 'Evento corporativo para 80 pessoas em abril.', 26, true],
  ['Marcos Teixeira', '11976543210', null, null, 'whatsapp', 'contacted', 'Pediu orçamento por mensagem.', 9, true],
  ['Escritório Lima & Souza', null, 'compras@limasouza.adv.br', 'Lima & Souza Advogados', 'site', 'new', 'Fornecimento semanal para o escritório.', 1, false],
  ['Renata Alves', '11965432109', null, null, 'balcao', 'contacted', 'Deixou o contato no balcão.', 50, true],
  ['Thiago Ramos', '11954321098', 'thiago.ramos@email.com', null, 'site', 'discarded', 'Procurava outro tipo de serviço.', 120, true],
]

export function seedLeads(o: { memberIds: readonly ID[]; now: number }): Lead[] {
  const owners = o.memberIds.length ? o.memberIds : ['mbr_owner']
  return LEAD_SEEDS.map(([name, phone, email, companyName, source, status, interest, hoursAgo, owned], i) => {
    const at = new Date(o.now - hoursAgo * 3_600_000).toISOString()
    const base = { name, phone, email, companyName, source, status, interest, ownerId: owned ? owners[i % owners.length] : null }
    return { id: `lead_seed_${i + 1}`, ...base, score: scoreLead(base).score, createdAt: at, updatedAt: at, customerId: null, convertedAt: null, discardReason: status === 'discarded' ? 'Procurava outro serviço' : null, version: 1 }
  })
}

export function ensureLeads(state: CrmState, o: { memberIds: readonly ID[]; now: number }): CrmState {
  return state.leads ? state : { ...state, leads: seedLeads(o) }
}
