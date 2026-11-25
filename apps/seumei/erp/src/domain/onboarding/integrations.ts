import type { BusinessNiche, BusinessType, ModuleKey, OperationMode } from './contracts'

export type IntegrationCategory = 'DELIVERY' | 'MARKETING' | 'MESSAGING' | 'MARKETPLACE' | 'PAYMENTS' | 'ECOMMERCE' | 'SCHEDULING' | 'FINANCE'

export interface Integration {
  id: string
  name: string
  description: string
  category: IntegrationCategory
  /** Brand logo (theSVG.org, served from /public/brands). Falls back to the initials tile. */
  logo?: string
  /** Fallback tile: initials over the brand color. */
  mark: string
  color: string
  /** Signals that make it a suggestion. Empty = shared by every segment. */
  types?: BusinessType[]
  niches?: BusinessNiche[]
  modes?: OperationMode[]
  modules?: ModuleKey[]
  /** Base relevance for any business (0-3). */
  weight?: number
}

export const INTEGRATION_CATEGORIES: Record<IntegrationCategory, string> = {
  DELIVERY: 'Delivery',
  MARKETING: 'Divulgação',
  MESSAGING: 'Atendimento',
  MARKETPLACE: 'Marketplaces',
  PAYMENTS: 'Pagamentos',
  ECOMMERCE: 'Loja online',
  SCHEDULING: 'Agenda',
  FINANCE: 'Financeiro',
}

/** Full catalog: every integration SeuMei offers, regardless of segment. No hardware here. */
export const INTEGRATIONS: Integration[] = [
  { id: 'ifood', name: 'iFood', description: 'Pedidos, cardápio e delivery', category: 'DELIVERY', logo: '/brands/ifood.svg', mark: 'iF', color: '#ea1d2c', types: ['FOOD'], weight: 0 },
  { id: 'rappi', name: 'Rappi', description: 'Entregas por app', category: 'DELIVERY', mark: 'Ra', color: '#ff441f', types: ['FOOD', 'RETAIL'], weight: 0 },
  { id: 'anotaai', name: 'Anota AI', description: 'Pedidos pelo WhatsApp', category: 'DELIVERY', mark: 'AA', color: '#ff6b00', types: ['FOOD'], weight: 0 },
  { id: 'google-business', name: 'Google Meu Negócio', description: 'Presença no Google e no Maps', category: 'MARKETING', logo: '/brands/google-business.svg', mark: 'G', color: '#4285f4', modes: ['PHYSICAL', 'ON_SITE'], weight: 2 },
  { id: 'gtag', name: 'Google Tag', description: 'Tag de rastreio no seu site e loja', category: 'MARKETING', logo: '/brands/gtag.svg', mark: 'GT', color: '#246fdb', modes: ['ONLINE'], modules: ['store'], weight: 0 },
  { id: 'meta-ads', name: 'Meta Ads', description: 'Anúncios no Instagram e Facebook', category: 'MARKETING', logo: '/brands/meta-ads.svg', mark: 'M', color: '#0866ff', weight: 3 },
  { id: 'google-ads', name: 'Google Ads', description: 'Divulgue seu negócio e atraia clientes', category: 'MARKETING', logo: '/brands/google-ads.svg', mark: 'GA', color: '#34a853', weight: 3 },
  { id: 'instagram', name: 'Instagram Shopping', description: 'Produtos marcados nos posts', category: 'MARKETING', logo: '/brands/instagram.svg', mark: 'IG', color: '#d62976', types: ['RETAIL', 'FOOD'], weight: 0 },
  { id: 'whatsapp', name: 'WhatsApp Business', description: 'Atendimento e vendas', category: 'MESSAGING', logo: '/brands/whatsapp.svg', mark: 'WA', color: '#25d366', modules: ['customers'], weight: 2 },
  { id: 'email', name: 'E-mail marketing', description: 'Campanhas para seus clientes', category: 'MESSAGING', logo: '/brands/email.svg', mark: '@', color: '#0e7a4f', modules: ['customers'], weight: 0 },
  { id: 'mercado-livre', name: 'Mercado Livre', description: 'Venda no maior marketplace', category: 'MARKETPLACE', logo: '/brands/mercado-livre.svg', mark: 'ML', color: '#ffe600', types: ['RETAIL'], modes: ['ONLINE'], weight: 0 },
  { id: 'shopee', name: 'Shopee', description: 'Marketplace com frete grátis', category: 'MARKETPLACE', logo: '/brands/shopee.svg', mark: 'S', color: '#ee4d2d', types: ['RETAIL'], modes: ['ONLINE'], weight: 0 },
  { id: 'amazon', name: 'Amazon', description: 'Marketplace nacional', category: 'MARKETPLACE', logo: '/brands/amazon.svg', mark: 'a', color: '#ff9900', types: ['RETAIL'], modes: ['ONLINE'], weight: 0 },
  { id: 'nuvemshop', name: 'Nuvemshop', description: 'Sincronize sua loja virtual', category: 'ECOMMERCE', mark: 'N', color: '#2c3357', modes: ['ONLINE'], modules: ['store'], weight: 0 },
  { id: 'shopify', name: 'Shopify', description: 'Catálogo e pedidos online', category: 'ECOMMERCE', logo: '/brands/shopify.svg', mark: 'Sh', color: '#5e8e3e', modes: ['ONLINE'], modules: ['store'], weight: 0 },
  { id: 'pix', name: 'Pix', description: 'Receba na hora, sem taxa', category: 'PAYMENTS', logo: '/brands/pix.svg', mark: 'Px', color: '#32bcad', weight: 2 },
  { id: 'mercado-pago', name: 'Mercado Pago', description: 'Maquininha e link de pagamento', category: 'PAYMENTS', logo: '/brands/mercado-pago.svg', mark: 'MP', color: '#00b1ea', modules: ['finance'], weight: 1 },
  { id: 'pagseguro', name: 'PagSeguro', description: 'Pagamentos e maquininha', category: 'PAYMENTS', logo: '/brands/pagseguro.svg', mark: 'PS', color: '#1bb99a', modules: ['finance'], weight: 0 },
  { id: 'stripe', name: 'Stripe', description: 'Pagamentos online', category: 'PAYMENTS', logo: '/brands/stripe.svg', mark: 'S', color: '#635bff', modes: ['ONLINE'], weight: 0 },
  { id: 'google-calendar', name: 'Google Agenda', description: 'Horários sincronizados', category: 'SCHEDULING', logo: '/brands/google-calendar.svg', mark: 'GC', color: '#1a73e8', types: ['SERVICES'], niches: ['BEAUTY', 'PROFESSIONAL'], weight: 0 },
  { id: 'calendly', name: 'Calendly', description: 'Agendamento online', category: 'SCHEDULING', logo: '/brands/calendly.svg', mark: 'C', color: '#006bff', types: ['SERVICES'], weight: 0 },
  { id: 'nfe', name: 'Nota fiscal', description: 'Emissão de NF-e e NFC-e', category: 'FINANCE', mark: 'NF', color: '#0e7a4f', modules: ['finance'], weight: 1 },
  { id: 'bank', name: 'Conta bancária', description: 'Extrato e conciliação', category: 'FINANCE', mark: 'R$', color: '#1f6f4a', modules: ['finance'], weight: 0 },
  { id: 'accounting', name: 'Contabilidade', description: 'Lançamentos do dia para o escritório contábil', category: 'FINANCE', mark: 'CT', color: '#3d5a80', modules: ['finance'], weight: 0 },
]

const BY_ID = new Map(INTEGRATIONS.map((i) => [i.id, i]))
export const integrationById = (id: string) => BY_ID.get(id)

export interface IntegrationSignals {
  businessType: BusinessType | null
  niche: BusinessNiche | null
  operationModes: OperationMode[]
  modules: ModuleKey[]
}

/** Scores every integration; shared ones (Google, Meta, WhatsApp) surface in many segments. */
export function rankIntegrations(s: IntegrationSignals): { item: Integration; score: number }[] {
  return INTEGRATIONS.map((item) => {
    let score = item.weight ?? 0
    if (s.businessType && item.types?.includes(s.businessType)) score += 3
    if (s.niche && item.niches?.includes(s.niche)) score += 2
    if (item.modes?.some((m) => s.operationModes.includes(m))) score += 2
    if (item.modules?.some((m) => s.modules.includes(m))) score += 1
    if (item.types && s.businessType && !item.types.includes(s.businessType)) score -= 2
    return { item, score }
  }).sort((a, b) => b.score - a.score)
}

/** Top picks with variety: one per category, except Divulgação (Google + Meta reach every segment). */
export function suggestedIntegrations(s: IntegrationSignals, count = 4) {
  const perCategory = new Map<IntegrationCategory, number>()
  const out: Integration[] = []
  for (const { item } of rankIntegrations(s)) {
    const used = perCategory.get(item.category) ?? 0
    if (used >= (item.category === 'MARKETING' ? 3 : 1)) continue
    perCategory.set(item.category, used + 1)
    out.push(item)
    if (out.length === count) break
  }
  return out
}
