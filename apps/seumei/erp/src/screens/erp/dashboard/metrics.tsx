import { AlertTriangle, Ban, Banknote, ChefHat, CircleDollarSign, Package, Percent, Receipt, ShoppingBag, TrendingDown, UserPlus, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { integer, money, moneyCompact, percent } from '@/formatters'
import type { ChartMetric, DashboardPrefs, DashboardSection, MetricId } from '@/mocks/types'
import type { Provenance } from '@matriz/tokens'

/**
 * Dashboard metric catalog. The customer picks 4 of these with plain selects.
 * `periodic` metrics compare against the previous period; snapshot metrics show "agora".
 */
export interface MetricDef {
  id: MetricId
  label: string
  description: string
  icon: ReactNode
  format: (n: number) => string
  provenance: Provenance
  periodic: boolean
  invertDelta?: boolean
  href: string
  /** Snapshot metrics that need attention when > 0. */
  attentionWhenPositive?: boolean
}

export const METRICS: Record<MetricId, MetricDef> = {
  sales_confirmed: { id: 'sales_confirmed', label: 'Vendas confirmadas', description: 'Pedidos pagos, sem simulações nem cancelados.', icon: <CircleDollarSign aria-hidden="true" />, format: moneyCompact, provenance: 'confirmed', periodic: true, href: '/erp/orders' },
  orders_count: { id: 'orders_count', label: 'Pedidos', description: 'Pedidos válidos no período.', icon: <Receipt aria-hidden="true" />, format: integer, provenance: 'confirmed', periodic: true, href: '/erp/orders' },
  avg_ticket: { id: 'avg_ticket', label: 'Ticket médio', description: 'Vendas confirmadas ÷ pedidos.', icon: <Banknote aria-hidden="true" />, format: money, provenance: 'confirmed', periodic: true, href: '/erp/reports' },
  margin_estimated: { id: 'margin_estimated', label: 'Margem estimada', description: 'Vendas menos o custo das fichas técnicas. Estimativa.', icon: <Percent aria-hidden="true" />, format: moneyCompact, provenance: 'estimate', periodic: true, href: '/erp/pricing' },
  products_active: { id: 'products_active', label: 'Produtos ativos', description: 'Disponíveis para venda agora.', icon: <Package aria-hidden="true" />, format: integer, provenance: 'confirmed', periodic: false, href: '/erp/products' },
  stock_critical: { id: 'stock_critical', label: 'Estoque crítico', description: 'Ingredientes zerados ou abaixo do limite.', icon: <AlertTriangle aria-hidden="true" />, format: integer, provenance: 'confirmed', periodic: false, href: '/erp/stock', attentionWhenPositive: true },
  purchases_pending: { id: 'purchases_pending', label: 'Compras pendentes', description: 'Rascunhos, planejadas e a caminho.', icon: <ShoppingBag aria-hidden="true" />, format: integer, provenance: 'pending', periodic: false, href: '/erp/purchases' },
  customers_new: { id: 'customers_new', label: 'Clientes novos', description: 'Primeiro registro no período.', icon: <UserPlus aria-hidden="true" />, format: integer, provenance: 'confirmed', periodic: true, href: '/erp/customers' },
  receipts_confirmed: { id: 'receipts_confirmed', label: 'Recebimentos', description: 'Lançamentos de entrada confirmados. Não é saldo bancário.', icon: <Wallet aria-hidden="true" />, format: moneyCompact, provenance: 'confirmed', periodic: true, href: '/erp/finance' },
  expenses_confirmed: { id: 'expenses_confirmed', label: 'Despesas pagas', description: 'Saídas confirmadas no período.', icon: <TrendingDown aria-hidden="true" />, format: moneyCompact, provenance: 'confirmed', periodic: true, invertDelta: true, href: '/erp/finance' },
  cancel_rate: { id: 'cancel_rate', label: 'Cancelamentos', description: 'Cancelados ÷ total de pedidos.', icon: <Ban aria-hidden="true" />, format: percent, provenance: 'confirmed', periodic: true, invertDelta: true, href: '/erp/orders' },
  in_kitchen: { id: 'in_kitchen', label: 'Na fila agora', description: 'Aguardando + em preparo.', icon: <ChefHat aria-hidden="true" />, format: integer, provenance: 'confirmed', periodic: false, href: '/erp/kitchen' },
}

export const METRIC_OPTIONS = Object.values(METRICS).map((m) => ({ value: m.id, label: m.label }))

export const CHART_OPTIONS: { value: ChartMetric; label: string }[] = [
  { value: 'sales', label: 'Vendas confirmadas' },
  { value: 'orders', label: 'Pedidos' },
  { value: 'ticket', label: 'Ticket médio' },
]

export const SECTION_LABELS: Record<DashboardSection, { label: string; description: string }> = {
  queue: { label: 'Fila operacional', description: 'Aguardando, em preparo, prontos e tarefas atrasadas.' },
  stock: { label: 'Alertas de estoque', description: 'Itens abaixo do limite com sugestão de reposição.' },
  top_products: { label: 'Mais vendidos', description: 'Ranking por receita no período.' },
  channels: { label: 'Canais', description: 'De onde vêm as vendas.' },
  finance: { label: 'Resumo financeiro', description: 'Entradas, saídas e contas a vencer.' },
  activity: { label: 'Atividade recente', description: 'Quem fez o quê, a partir da auditoria.' },
  insights: { label: 'Sugestões', description: 'Leituras automáticas dos seus dados. Sempre estimativas.' },
}

export const DEFAULT_DASHBOARD: Omit<DashboardPrefs, 'customizedAt'> = {
  kpis: ['sales_confirmed', 'orders_count', 'avg_ticket', 'stock_critical'],
  chart: 'sales',
  period: '7d',
  compare: true,
  includeSimulations: false,
  sections: { queue: true, stock: true, top_products: true, channels: true, activity: true, finance: true, insights: true },
}
