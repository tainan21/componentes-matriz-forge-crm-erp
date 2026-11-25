import type { Capability } from './capabilities'

/** One source for the dialog, the settings page and the G-sequence handler. */
export interface GoShortcut {
  key: string
  label: string
  href: string
  requires: Capability | null
}

export const GO_SHORTCUTS: GoShortcut[] = [
  { key: 'i', label: 'Início', href: '/erp', requires: null },
  { key: 'd', label: 'Dashboard', href: '/erp/dashboard', requires: null },
  { key: 'o', label: 'Operações do dia', href: '/erp/operations', requires: null },
  { key: 'p', label: 'Pedidos', href: '/erp/orders', requires: 'sales.orders' },
  { key: 'k', label: 'Cozinha', href: '/erp/kitchen', requires: 'food.kitchen' },
  { key: 'a', label: 'Agenda', href: '/erp/agenda', requires: 'services.appointments' },
  { key: 'r', label: 'Catálogo', href: '/erp/products', requires: 'catalog.products' },
  { key: 'e', label: 'Estoque', href: '/erp/stock', requires: 'stock.inventory' },
  { key: 'c', label: 'Clientes', href: '/erp/customers', requires: 'crm.relationships' },
  { key: 'f', label: 'Financeiro', href: '/erp/finance', requires: 'finance.entries' },
  { key: 'l', label: 'Loja', href: '/erp/store', requires: 'storefront.online' },
  { key: 'n', label: 'Notificações', href: '/erp/notifications', requires: null },
  { key: 's', label: 'Configurações', href: '/erp/settings', requires: null },
]

export interface GlobalShortcut {
  keys: string[]
  label: string
  group: 'Geral' | 'Navegação' | 'Aparência'
}

export const GLOBAL_SHORTCUTS: GlobalShortcut[] = [
  { keys: ['⌘', 'K'], label: 'Buscar e ir para', group: 'Geral' },
  { keys: ['N'], label: 'Nova venda no balcão', group: 'Geral' },
  { keys: ['?'], label: 'Mostrar atalhos', group: 'Geral' },
  { keys: ['Esc'], label: 'Fechar painel ou diálogo', group: 'Geral' },
  { keys: ['⌘', ','], label: 'Abrir Configurações', group: 'Navegação' },
  { keys: ['['], label: 'Recolher ou expandir o menu', group: 'Navegação' },
  { keys: ['/'], label: 'Filtrar o menu', group: 'Navegação' },
  { keys: ['↑', '↓'], label: 'Navegar em listas e menus', group: 'Navegação' },
  { keys: ['Shift', 'T'], label: 'Alternar claro / escuro', group: 'Aparência' },
  { keys: ['Shift', 'F'], label: 'Modo foco (esconde o menu)', group: 'Aparência' },
]

export const SEQUENCE_TIMEOUT_MS = 1400
