import { INTEGRATIONS, type IntegrationCategory, integrationById } from '@/domain/onboarding/integrations'

/**
 * An activated integration becomes an app of the company: it shows up in the apps menu
 * (under Integrações) and opens its own workspace. Everything here is demonstrative — no
 * provider account is accessed; numbers are deterministic per integration so they stay stable.
 */
export interface ConnectedApp {
  id: string
  account: string
  connectedAt: string
  /** Sync switches by option id (missing = default on). */
  sync: Record<string, boolean>
  logs: { at: string; text: string; tone: 'info' | 'success' | 'warning' }[]
  /** Last sync failure, cleared by the next successful sync. Optional for older saved states. */
  lastError?: { at: string; message: string } | null
}

export interface SyncOption {
  id: string
  label: string
  hint: string
}

export const SYNC_OPTIONS: Record<IntegrationCategory, SyncOption[]> = {
  DELIVERY: [
    { id: 'orders', label: 'Receber pedidos', hint: 'Entram em Pedidos e na Cozinha com a origem marcada.' },
    { id: 'menu', label: 'Publicar cardápio', hint: 'Preços e disponibilidade saem do Catálogo.' },
    { id: 'pause', label: 'Pausar quando a cozinha lotar', hint: 'Fecha a loja no app acima de 12 pedidos em preparo.' },
  ],
  MARKETING: [
    { id: 'catalog', label: 'Enviar catálogo', hint: 'Produtos ativos com foto e preço.' },
    { id: 'conversions', label: 'Enviar conversões', hint: 'Pedidos da loja contam como venda nas campanhas.' },
    { id: 'hours', label: 'Atualizar horários', hint: 'Usa os horários de funcionamento da empresa.' },
  ],
  MESSAGING: [
    { id: 'inbox', label: 'Receber mensagens', hint: 'Conversas aparecem no Relacionamento.' },
    { id: 'status', label: 'Avisar status do pedido', hint: 'Mensagem automática em cada etapa.' },
    { id: 'campaigns', label: 'Disparar campanhas', hint: 'Só para clientes que aceitaram receber.' },
  ],
  MARKETPLACE: [
    { id: 'listings', label: 'Publicar anúncios', hint: 'Produtos marcados para o marketplace.' },
    { id: 'stock', label: 'Sincronizar estoque', hint: 'Baixa automática a cada venda.' },
    { id: 'orders', label: 'Importar pedidos', hint: 'Entram em Pedidos com a taxa do canal.' },
  ],
  PAYMENTS: [
    { id: 'reconcile', label: 'Conciliar recebimentos', hint: 'Cada pagamento vira lançamento no Financeiro.' },
    { id: 'links', label: 'Links de pagamento', hint: 'Gera link no pedido para pagar à distância.' },
    { id: 'fees', label: 'Lançar taxas', hint: 'Taxa do meio de pagamento como despesa.' },
  ],
  ECOMMERCE: [
    { id: 'catalog', label: 'Sincronizar catálogo', hint: 'Produtos, variações e fotos.' },
    { id: 'stock', label: 'Sincronizar estoque', hint: 'Mantém os dois lados iguais.' },
    { id: 'orders', label: 'Importar pedidos', hint: 'Entram em Pedidos com a origem marcada.' },
  ],
  SCHEDULING: [
    { id: 'events', label: 'Enviar agendamentos', hint: 'Cada horário marcado vira evento.' },
    { id: 'busy', label: 'Bloquear horários ocupados', hint: 'Compromissos pessoais fecham a agenda.' },
  ],
  FINANCE: [
    { id: 'issue', label: 'Emitir automaticamente', hint: 'Ao concluir o pedido.' },
    { id: 'statement', label: 'Importar extrato', hint: 'Lançamentos do banco no Financeiro.' },
  ],
}

export interface AppMetric {
  label: string
  value: string
  hint: string
}

/** Small stable hash so each integration gets its own (fake) volume. */
function seedOf(id: string): number {
  let h = 2166136261
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return Math.abs(h)
}

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function appMetrics(id: string): AppMetric[] {
  const item = integrationById(id)
  const s = seedOf(id)
  const n = (min: number, span: number, shift = 0) => min + ((s >>> shift) % span)
  switch (item?.category) {
    case 'DELIVERY':
      return [
        { label: 'Pedidos (7 dias)', value: String(n(18, 60)), hint: 'Recebidos pelo canal' },
        { label: 'Faturamento', value: brl(n(90_000, 400_000, 3)), hint: 'Antes da taxa do app' },
        { label: 'Tempo médio de aceite', value: `${n(1, 4, 5)} min`, hint: 'Meta: até 3 min' },
      ]
    case 'MARKETING':
      return [
        { label: 'Alcance (7 dias)', value: n(2_000, 18_000).toLocaleString('pt-BR'), hint: 'Pessoas impactadas' },
        { label: 'Cliques', value: String(n(80, 900, 2)), hint: 'Para a loja ou o perfil' },
        { label: 'Conversões', value: String(n(4, 40, 4)), hint: 'Pedidos atribuídos' },
      ]
    case 'MESSAGING':
      return [
        { label: 'Conversas (7 dias)', value: String(n(30, 220)), hint: 'Iniciadas por clientes' },
        { label: 'Tempo de resposta', value: `${n(2, 14, 3)} min`, hint: 'Mediana' },
        { label: 'Vendas iniciadas', value: String(n(5, 40, 5)), hint: 'Viraram pedido' },
      ]
    case 'MARKETPLACE':
    case 'ECOMMERCE':
      return [
        { label: 'Anúncios ativos', value: String(n(8, 80)), hint: 'Produtos publicados' },
        { label: 'Pedidos (7 dias)', value: String(n(3, 40, 2)), hint: 'Importados' },
        { label: 'Faturamento', value: brl(n(40_000, 600_000, 4)), hint: 'Bruto no canal' },
      ]
    case 'PAYMENTS':
      return [
        { label: 'Recebido (7 dias)', value: brl(n(150_000, 900_000)), hint: 'Conciliado' },
        { label: 'Transações', value: String(n(40, 300, 3)), hint: 'Aprovadas' },
        { label: 'Taxa média', value: `${(n(0, 30, 5) / 10 + 0.9).toFixed(1).replace('.', ',')}%`, hint: 'Sobre o valor' },
      ]
    case 'SCHEDULING':
      return [
        { label: 'Eventos enviados', value: String(n(10, 90)), hint: 'Últimos 30 dias' },
        { label: 'Conflitos evitados', value: String(n(0, 8, 2)), hint: 'Horários bloqueados' },
      ]
    case 'FINANCE':
      return [
        { label: 'Documentos (30 dias)', value: String(n(20, 300)), hint: 'Emitidos ou importados' },
        { label: 'Pendências', value: String(n(0, 4, 3)), hint: 'Aguardando revisão' },
      ]
    default:
      return []
  }
}

/** Tolerant read of the persisted collection: drops unknown ids and malformed rows. */
export function sanitizeConnectedApps(raw: unknown): ConnectedApp[] {
  if (!Array.isArray(raw)) return []
  const known = new Set(INTEGRATIONS.map((i) => i.id))
  const seen = new Set<string>()
  const out: ConnectedApp[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const a = r as Partial<ConnectedApp>
    if (typeof a.id !== 'string' || !known.has(a.id) || seen.has(a.id)) continue
    seen.add(a.id)
    out.push({
      id: a.id,
      account: typeof a.account === 'string' ? a.account.slice(0, 120) : 'Conta demonstrativa',
      connectedAt: typeof a.connectedAt === 'string' ? a.connectedAt : new Date(0).toISOString(),
      sync: a.sync && typeof a.sync === 'object' ? Object.fromEntries(Object.entries(a.sync).filter(([, v]) => typeof v === 'boolean')) : {},
      logs: Array.isArray(a.logs) ? a.logs.filter((l) => l && typeof l.text === 'string').slice(0, 30) : [],
      lastError: a.lastError && typeof a.lastError.message === 'string' && typeof a.lastError.at === 'string' ? { at: a.lastError.at, message: a.lastError.message.slice(0, 200) } : null,
    })
  }
  return out
}

export const syncOn = (app: ConnectedApp, optionId: string) => app.sync[optionId] ?? true

/** Simulated account choices per integration (same steps as the real OAuth flow). */
export function demoAccounts(id: string, company: string): string[] {
  const item = integrationById(id)
  if (!item) return [`${company} · Conta principal`]
  switch (item.category) {
    case 'DELIVERY':
      return [`${company} · Delivery`, `${company} · Retirada`]
    case 'PAYMENTS':
    case 'FINANCE':
      return [`${company} · CNPJ principal`, `${company} · Conta PF`]
    default:
      return [`${company} · Conta principal`, `${company} · Nova conta`]
  }
}
