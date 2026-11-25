import type { Tone } from '@matriz/tokens'

/**
 * SeuMei ERP display vocabulary: one label + tone per domain status, shared by every
 * badge, filter, chart legend and export. Keys mirror the ERP contracts.
 */

type Meta = { label: string; tone: Tone }

export const ORDER_STATUS = {
  pending: { label: 'Aguardando', tone: 'warning' },
  confirmed: { label: 'Confirmado', tone: 'info' },
  preparing: { label: 'Em preparo', tone: 'brand' },
  ready: { label: 'Pronto', tone: 'success' },
  completed: { label: 'Entregue', tone: 'neutral' },
  canceled: { label: 'Cancelado', tone: 'danger' },
} as const satisfies Record<string, Meta>
export type OrderStatusKey = keyof typeof ORDER_STATUS

export const PAYMENT_STATUS = {
  pending: { label: 'A receber', tone: 'warning' },
  paid: { label: 'Pago', tone: 'success' },
  refunded: { label: 'Estornado', tone: 'neutral' },
  failed: { label: 'Falhou', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const PAYMENT_METHOD: Record<string, string> = {
  pix: 'Pix',
  card: 'Cartão',
  cash: 'Dinheiro',
  voucher: 'Vale-refeição',
  transfer: 'Transferência',
  boleto: 'Boleto',
}

export const CHANNEL: Record<string, string> = {
  counter: 'Balcão',
  online: 'Loja online',
  phone: 'Telefone',
  delivery: 'Delivery',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  instagram: 'Instagram',
  loja: 'Loja online',
  balcao: 'Balcão',
  none: 'Sem preferência',
}

export const FULFILLMENT: Record<string, string> = { pickup: 'Retirada', dine_in: 'No local', delivery: 'Entrega' }

export const PRODUCT_STATUS = {
  active: { label: 'Ativo', tone: 'success' },
  draft: { label: 'Rascunho', tone: 'neutral' },
  archived: { label: 'Arquivado', tone: 'warning' },
} as const satisfies Record<string, Meta>

export const PRODUCT_TYPE: Record<string, string> = { prepared: 'Preparado', resale: 'Revenda', combo: 'Combo' }

export const STOCK_STATUS = {
  ok: { label: 'Em dia', tone: 'success' },
  low: { label: 'Abaixo do limite', tone: 'warning' },
  out: { label: 'Zerado', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const MOVEMENT_TYPE = {
  entry: { label: 'Entrada', tone: 'success' },
  exit: { label: 'Saída', tone: 'info' },
  loss: { label: 'Perda', tone: 'danger' },
  adjustment: { label: 'Reconciliação', tone: 'warning' },
  consumption: { label: 'Consumo', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const PURCHASE_STATUS = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  planned: { label: 'Planejada', tone: 'info' },
  ordered: { label: 'Pedida', tone: 'brand' },
  partial: { label: 'Recebida em parte', tone: 'warning' },
  received: { label: 'Recebida', tone: 'success' },
  canceled: { label: 'Cancelada', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const BATCH_STATUS = {
  planned: { label: 'Planejado', tone: 'info' },
  in_progress: { label: 'Em produção', tone: 'brand' },
  done: { label: 'Concluído', tone: 'success' },
  canceled: { label: 'Cancelado', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const BATCH_STAGE: Record<string, string> = { prep: 'Pré-preparo', cooking: 'Cocção', finishing: 'Finalização', done: 'Pronto' }

export const CUSTOMER_STAGE = {
  new: { label: 'Novo', tone: 'info' },
  active: { label: 'Ativo', tone: 'success' },
  loyal: { label: 'Fiel', tone: 'brand' },
  at_risk: { label: 'Em risco', tone: 'warning' },
  inactive: { label: 'Inativo', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const CAMPAIGN_STATUS = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  scheduled: { label: 'Agendada', tone: 'info' },
  running: { label: 'Em andamento', tone: 'brand' },
  finished: { label: 'Encerrada', tone: 'success' },
  paused: { label: 'Pausada', tone: 'warning' },
} as const satisfies Record<string, Meta>

export const AUTOMATION_STATUS = {
  active: { label: 'Ativa', tone: 'success' },
  paused: { label: 'Pausada', tone: 'neutral' },
  error: { label: 'Com erro', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const FINANCE_KIND = {
  receipt: { label: 'Recebimento', tone: 'success' },
  other_income: { label: 'Outra entrada', tone: 'success' },
  expense: { label: 'Despesa', tone: 'danger' },
  refund: { label: 'Estorno', tone: 'warning' },
} as const satisfies Record<string, Meta>

export const FINANCE_STATUS = {
  confirmed: { label: 'Confirmado', tone: 'success' },
  pending: { label: 'Pendente', tone: 'warning' },
  scheduled: { label: 'Agendado', tone: 'info' },
  forecast: { label: 'Previsão', tone: 'info' },
  canceled: { label: 'Cancelado', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const RETURN_STATUS = {
  requested: { label: 'Solicitada', tone: 'warning' },
  approved: { label: 'Aprovada', tone: 'info' },
  refunded: { label: 'Estornada', tone: 'success' },
  rejected: { label: 'Recusada', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const MEMBER_STATUS = {
  active: { label: 'Ativo', tone: 'success' },
  invited: { label: 'Convite enviado', tone: 'info' },
  suspended: { label: 'Suspenso', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const ROLE: Record<string, { label: string; description: string }> = {
  owner: { label: 'Proprietária(o)', description: 'Acesso total, inclusive equipe, plano e dados fiscais.' },
  manager: { label: 'Gerente', description: 'Opera tudo do dia a dia, sem mexer em plano e equipe.' },
  cashier: { label: 'Caixa', description: 'Vende no balcão, recebe e acompanha pedidos.' },
  kitchen: { label: 'Cozinha', description: 'Vê a fila de preparo, produção e fichas técnicas.' },
  stock: { label: 'Estoque', description: 'Entradas, contagens, compras e fornecedores.' },
  attendant: { label: 'Atendimento', description: 'Retirada, clientes e pedidos, sem financeiro.' },
}

export const NOTIFICATION_KIND: Record<string, string> = {
  stock: 'Estoque',
  order: 'Pedidos',
  purchase: 'Compras',
  team: 'Equipe',
  system: 'Sistema',
  finance: 'Financeiro',
  crm: 'Relacionamento',
  production: 'Produção',
  agenda: 'Agenda',
  delivery: 'Delivery',
  integrations: 'Integrações',
}

export const APPOINTMENT_STATUS = {
  scheduled: { label: 'Agendado', tone: 'neutral' },
  confirmed: { label: 'Confirmado', tone: 'info' },
  in_service: { label: 'Em atendimento', tone: 'brand' },
  completed: { label: 'Concluído', tone: 'success' },
  no_show: { label: 'Faltou', tone: 'warning' },
  canceled: { label: 'Cancelado', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const DELIVERY_STATUS = {
  awaiting_pick: { label: 'Separando', tone: 'warning' },
  ready: { label: 'Pronto p/ despacho', tone: 'info' },
  assigned: { label: 'Atribuído', tone: 'brand' },
  en_route: { label: 'Em rota', tone: 'brand' },
  delivered: { label: 'Entregue', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
  canceled: { label: 'Cancelado', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const TABLE_STATUS = {
  free: { label: 'Livre', tone: 'success' },
  occupied: { label: 'Ocupada', tone: 'brand' },
  reserved: { label: 'Reservada', tone: 'info' },
  cleaning: { label: 'Limpeza', tone: 'warning' },
} as const satisfies Record<string, Meta>

export const RESERVATION_STATUS = {
  booked: { label: 'Reservado', tone: 'neutral' },
  confirmed: { label: 'Confirmado', tone: 'info' },
  seated: { label: 'Sentou', tone: 'success' },
  no_show: { label: 'Não veio', tone: 'warning' },
  canceled: { label: 'Cancelado', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const TRANSFER_STATUS = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  sent: { label: 'Em trânsito', tone: 'warning' },
  received: { label: 'Recebida', tone: 'success' },
  canceled: { label: 'Cancelada', tone: 'danger' },
} as const satisfies Record<string, Meta>

export const DEVICE_STATUS = {
  online: { label: 'Conectado (simulado)', tone: 'success' },
  offline: { label: 'Sem resposta', tone: 'danger' },
  not_configured: { label: 'Não configurado', tone: 'neutral' },
} as const satisfies Record<string, Meta>

export const DEVICE_KIND: Record<string, string> = {
  printer: 'Impressora térmica',
  kitchen_display: 'Tela da cozinha',
  pickup_display: 'Display de retirada',
  scanner: 'Leitor de código',
  scale: 'Balança',
  card_terminal: 'Maquininha',
}

export const INTEGRATION_STATUS = {
  not_connected: { label: 'Não conectada', tone: 'neutral' },
  demo: { label: 'Demonstração', tone: 'simulation' },
  coming_soon: { label: 'Em breve', tone: 'info' },
} as const satisfies Record<string, Meta>

export const SEVERITY_TONE: Record<string, Tone> = { info: 'info', warning: 'warning', critical: 'danger', success: 'success' }

export const CATEGORY_TINT: Record<number, string> = {
  1: 'var(--chart-1)',
  2: 'var(--chart-2)',
  3: 'var(--chart-3)',
  4: 'var(--chart-4)',
  5: 'var(--chart-5)',
}
