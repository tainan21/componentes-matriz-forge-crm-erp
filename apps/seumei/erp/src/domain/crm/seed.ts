import type { BusinessType } from '@/domain/onboarding/contracts'
import { seedConversations } from './conversations'
import { seedLeads } from './leads'
import { seedSupport } from './support'
import { CRM_SCHEMA_VERSION, type CrmState, type CustomerRef, type Deal, type DealStage, type Interaction, type InteractionKind } from './contracts'

/**
 * Deterministic demo CRM, built on top of the ERP customers (never invents a customer).
 * Titles follow the business type so a café does not see "licença de software".
 * Everything here is demonstration data and is labelled as such in the UI.
 */

type DealSeed = [title: string, valueCents: number, stage: DealStage, daysAgo: number]

const DEALS_BY_TYPE: Record<BusinessType | 'DEFAULT', DealSeed[]> = {
  FOOD: [
    ['Coffee break mensal do escritório', 186_000, 'negotiation', 3],
    ['Bolo e salgados para aniversário de 40 pessoas', 92_000, 'proposal', 5],
    ['Encomenda semanal de pães para a padaria do bairro', 64_000, 'qualified', 8],
    ['Cesta de café da manhã corporativa', 38_000, 'lead', 1],
    ['Almoço de domingo para família (rotisseria)', 27_500, 'won', 12],
    ['Buffet de casamento', 540_000, 'lost', 20],
    ['Kit degustação para evento', 45_000, 'lead', 2],
  ],
  RETAIL: [
    ['Pedido de atacado para revenda', 320_000, 'negotiation', 4],
    ['Uniformes para equipe de 12 pessoas', 156_000, 'proposal', 6],
    ['Reposição mensal para loja parceira', 88_000, 'qualified', 9],
    ['Lista de presentes de fim de ano', 54_000, 'lead', 1],
    ['Compra recorrente trimestral', 72_000, 'won', 14],
    ['Kit para evento corporativo', 210_000, 'lost', 22],
    ['Encomenda personalizada', 39_000, 'lead', 3],
  ],
  SERVICES: [
    ['Contrato de manutenção mensal', 240_000, 'negotiation', 2],
    ['Pacote de 10 sessões', 150_000, 'proposal', 5],
    ['Orçamento de reforma do salão', 420_000, 'qualified', 7],
    ['Avaliação inicial', 18_000, 'lead', 1],
    ['Plano anual de atendimento', 360_000, 'won', 15],
    ['Projeto pontual', 95_000, 'lost', 25],
    ['Indicação de cliente fiel', 60_000, 'lead', 2],
  ],
  OTHER: [],
  DEFAULT: [
    ['Proposta para cliente recorrente', 120_000, 'negotiation', 3],
    ['Pedido maior do mês', 80_000, 'proposal', 6],
    ['Cliente indicado', 45_000, 'qualified', 8],
    ['Primeiro contato pelo WhatsApp', 25_000, 'lead', 1],
    ['Venda fechada no mês passado', 60_000, 'won', 13],
    ['Orçamento que não avançou', 150_000, 'lost', 21],
  ],
}

const INTERACTIONS: [InteractionKind, string][] = [
  ['whatsapp', 'Mandou mensagem perguntando sobre prazos e valores.'],
  ['call', 'Ligação de 10 minutos. Quer fechar até sexta.'],
  ['visit', 'Passou na loja para ver amostras.'],
  ['email', 'Enviamos a proposta revisada por e-mail.'],
  ['note', 'Prefere contato à tarde. Decisão passa pelo sócio.'],
]

export interface CrmSeedOptions {
  companyId: string
  now: number
  businessType: BusinessType | null
  customers: readonly CustomerRef[]
  memberIds: readonly string[]
}

export function createCrmSeed(o: CrmSeedOptions): CrmState {
  const iso = (daysAgo: number, hour = 10) => {
    const d = new Date(o.now - daysAgo * 86_400_000)
    d.setHours(hour, 0, 0, 0)
    return d.toISOString()
  }
  const seeds = (o.businessType && DEALS_BY_TYPE[o.businessType].length ? DEALS_BY_TYPE[o.businessType] : DEALS_BY_TYPE.DEFAULT)
  const owners = o.memberIds.length ? o.memberIds : ['mbr_owner']
  const ranked = [...o.customers].sort((a, b) => b.totalCents - a.totalCents)
  const deals: Deal[] = seeds.map(([title, valueCents, stage, daysAgo], i) => {
    const closed = stage === 'won' || stage === 'lost'
    return {
      id: `deal_seed_${i + 1}`,
      customerId: ranked.length ? ranked[i % ranked.length].id : null,
      title,
      valueCents,
      stage,
      ownerId: owners[i % owners.length],
      createdAt: iso(daysAgo + 6),
      updatedAt: iso(daysAgo),
      closedAt: closed ? iso(daysAgo) : null,
      lostReason: stage === 'lost' ? 'Escolheu outro fornecedor pelo preço' : null,
      version: 1,
    }
  })
  const interactions: Interaction[] = deals
    .filter((d) => d.customerId)
    .slice(0, 5)
    .map((d, i) => ({ id: `int_seed_${i + 1}`, customerId: d.customerId as string, dealId: d.id, kind: INTERACTIONS[i][0], text: INTERACTIONS[i][1], at: iso(i, 15), actorId: d.ownerId }))
  return {
    schema: CRM_SCHEMA_VERSION,
    companyId: o.companyId,
    seededAt: new Date(o.now).toISOString(),
    deals,
    tasks: [],
    interactions,
    // Seeded outcomes are history: already "delivered", so the ERP never receives seed events as news.
    outbox: deals
      .filter((d) => d.stage === 'won')
      .map((d) => ({ id: `evt_seed_${d.id}`, type: 'deal.won' as const, idempotencyKey: `${d.id}:won`, version: 1, at: d.closedAt as string, payload: { dealId: d.id, customerId: d.customerId, title: d.title, valueCents: d.valueCents }, deliveredAt: d.closedAt })),
    importedErpTaskIds: [],
    ...seedConversations({ customers: o.customers, memberIds: o.memberIds, now: o.now }),
    leads: seedLeads({ memberIds: o.memberIds, now: o.now }),
    ...seedSupport({ customers: o.customers, memberIds: o.memberIds, now: o.now }),
  }
}
