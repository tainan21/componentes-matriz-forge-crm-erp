import {
  ClipboardList,
  Grid3x3,
  LayoutGrid,
  Link2,
  Percent,
  Radar,
  Wrench,
  Sprout,
  Activity,
  Armchair,
  ArrowLeftRight,
  Bike,
  Cake,
  Target,
  CalendarCheck,
  CalendarDays,
  MapPin,
  Scissors,
  UserRoundCheck,
  BadgeDollarSign,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  CalendarClock,
  ChefHat,
  ClipboardCheck,
  Cog,
  Factory,
  FileClock,
  FileUp,
  Gauge,
  HandPlatter,
  Award,
  IdCard,
  Layers,
  Handshake,
  LayoutDashboard,
  Megaphone,
  PlayCircle,
  Plug,
  Receipt,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Tags,
  Truck,
  Users,
  Wallet,
  Warehouse,
  Workflow,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { Capability, ResolvedExperience } from '@/domain/experience/capabilities'
import { ownerOfNavEntry } from '@/domain/modules/registry'
import { type CustomNavGroup, organizeNav } from '@/domain/navigation/prefs'
import type { SidebarNavGroup } from '@matriz/shells'

/**
 * Information architecture. Groups follow the path money and goods take through a
 * small business: Sell → Make → Supply → Relate → Manage, plus a quiet System group.
 * Each item declares the capability it needs (resolved by the Business Experience Layer)
 * and whether it is "advanced" (hidden in Simple mode). `null` = transversal, always present.
 */

export interface NavEntry {
  id: string
  label: string
  href: string
  icon: ReactNode
  requires: Capability | null
  advanced?: boolean
  keywords?: string
  exact?: boolean
  tour?: string
  /** 'apps' = lives in the apps menu (AppRail), not in the side menu; still searchable in ⌘K. */
  placement?: 'apps'
}

export interface NavSection {
  id: string
  label: string
  tour?: string
  items: NavEntry[]
}

const i = (node: ReactNode) => node

export const NAV: NavSection[] = [
  {
    id: 'overview',
    label: 'Visão geral',
    items: [
      { id: 'start', label: 'Início', href: '/erp', icon: i(<Sparkles aria-hidden="true" />), requires: null, exact: true, tour: 'nav-start', keywords: 'primeiros passos tarefas' },
      { id: 'dashboard', label: 'Dashboard', href: '/erp/dashboard', icon: i(<LayoutDashboard aria-hidden="true" />), requires: null, tour: 'nav-dashboard', keywords: 'painel métricas indicadores' },
      { id: 'operations', label: 'Operações do dia', href: '/erp/operations', icon: i(<Activity aria-hidden="true" />), requires: null, keywords: 'checklist abertura fechamento' },
      { id: 'apps', label: 'Aplicativos', href: '/erp/apps', icon: i(<LayoutGrid aria-hidden="true" />), requires: null, keywords: 'apps módulos ferramentas launcher' },
    ],
  },
  {
    id: 'serve',
    label: 'Atender',
    items: [
      { id: 'agenda', label: 'Agenda', href: '/erp/agenda', icon: i(<CalendarDays aria-hidden="true" />), requires: 'services.appointments', keywords: 'horários marcar calendário' },
      { id: 'appointments', label: 'Atendimentos', href: '/erp/appointments', icon: i(<CalendarCheck aria-hidden="true" />), requires: 'services.appointments', keywords: 'agendamentos falta remarcar' },
      { id: 'services', label: 'Serviços', href: '/erp/services', icon: i(<Scissors aria-hidden="true" />), requires: 'services.appointments', keywords: 'catálogo de serviços duração preço' },
      { id: 'service-orders', label: 'Ordens de serviço', href: '/erp/service-orders', icon: i(<Wrench aria-hidden="true" />), requires: null, keywords: 'os conserto assistência orçamento técnico entrega garantia' },
      { id: 'professionals', label: 'Profissionais', href: '/erp/professionals', icon: i(<UserRoundCheck aria-hidden="true" />), requires: 'services.appointments', advanced: true, keywords: 'equipe especialidade expediente' },
    ],
  },
  {
    id: 'sell',
    label: 'Vender',
    tour: 'nav-group-sell',
    items: [
      { id: 'pos', label: 'Balcão', href: '/erp/orders/new', icon: i(<ShoppingCart aria-hidden="true" />), requires: 'sales.pos', keywords: 'nova venda pdv pos caixa' },
      { id: 'orders', label: 'Pedidos', href: '/erp/orders', icon: i(<Receipt aria-hidden="true" />), requires: 'sales.orders', keywords: 'vendas comandas' },
      { id: 'kitchen', label: 'Cozinha', href: '/erp/kitchen', icon: i(<ChefHat aria-hidden="true" />), requires: 'food.kitchen', keywords: 'kds preparo fila' },
      { id: 'pickup', label: 'Retirada', href: '/erp/pickup', icon: i(<HandPlatter aria-hidden="true" />), requires: 'fulfillment.pickup', keywords: 'prontos chamar display' },
      { id: 'delivery', label: 'Delivery', href: '/erp/delivery', icon: i(<Bike aria-hidden="true" />), requires: 'fulfillment.delivery', keywords: 'entregas despacho entregador região taxa' },
      { id: 'tables', label: 'Salão', href: '/erp/tables', icon: i(<Armchair aria-hidden="true" />), requires: 'dining.tables', keywords: 'mesas ocupação fila de espera' },
      { id: 'reservations', label: 'Reservas', href: '/erp/reservations', icon: i(<CalendarCheck aria-hidden="true" />), requires: 'dining.reservations', keywords: 'reserva mesa horário' },
      { id: 'cash', label: 'Caixa', href: '/erp/cash-register', icon: i(<Wallet aria-hidden="true" />), requires: 'finance.cash-register', keywords: 'turno sangria fechamento' },
      { id: 'returns', label: 'Devoluções', href: '/erp/returns', icon: i(<RotateCcw aria-hidden="true" />), requires: 'sales.returns', advanced: true, keywords: 'estorno reembolso' },
    ],
  },
  {
    id: 'make',
    label: 'Produzir',
    tour: 'nav-group-make',
    items: [
      // One concept, one label: the onboarding module is "Catálogo", so the menu, title and search say the same. /erp/catalogo redirects here.
      { id: 'products', label: 'Catálogo', href: '/erp/products', icon: i(<Tags aria-hidden="true" />), requires: 'catalog.products', keywords: 'produtos cardápio itens preços fotos' },
      { id: 'combos', label: 'Combos', href: '/erp/combos', icon: i(<Layers aria-hidden="true" />), requires: 'catalog.products', keywords: 'kit pacote composição promoção' },
      { id: 'variants', label: 'Grade de variantes', href: '/erp/variants', icon: i(<Grid3x3 aria-hidden="true" />), requires: 'catalog.products', keywords: 'tamanho cor sku grade numeração moda' },
      { id: 'markup', label: 'Markup', href: '/erp/markup', icon: i(<Percent aria-hidden="true" />), requires: null, keywords: 'formação de preço custo margem imposto divisor multiplicador' },
      { id: 'pricing', label: 'Preços e margem', href: '/erp/pricing', icon: i(<BadgeDollarSign aria-hidden="true" />), requires: 'catalog.products', advanced: true, keywords: 'estúdio custo cenário' },
      { id: 'production', label: 'Produção', href: '/erp/production', icon: i(<Factory aria-hidden="true" />), requires: 'food.production', keywords: 'lotes bancada' },
      { id: 'production-planning', label: 'Planejamento', href: '/erp/production/planning', icon: i(<CalendarClock aria-hidden="true" />), requires: 'food.production', advanced: true, keywords: 'demanda capacidade' },
    ],
  },
  {
    id: 'supply',
    label: 'Abastecer',
    tour: 'nav-group-supply',
    items: [
      { id: 'stock', label: 'Estoque', href: '/erp/stock', icon: i(<Warehouse aria-hidden="true" />), requires: 'stock.inventory', keywords: 'saldo reposição alerta' },
      { id: 'ingredients', label: 'Ingredientes', href: '/erp/ingredients', icon: i(<Boxes aria-hidden="true" />), requires: 'stock.ingredients', keywords: 'insumos matéria-prima' },
      { id: 'purchases', label: 'Compras', href: '/erp/purchases', icon: i(<ShoppingBag aria-hidden="true" />), requires: 'stock.purchasing', keywords: 'pedido de compra reposição recebimento' },
      { id: 'suppliers', label: 'Fornecedores', href: '/erp/suppliers', icon: i(<Truck aria-hidden="true" />), requires: 'stock.purchasing', keywords: 'parceiros' },
      { id: 'counts', label: 'Contagens', href: '/erp/inventory-counts', icon: i(<ClipboardCheck aria-hidden="true" />), requires: 'stock.inventory', keywords: 'inventário físico lotes' },
      { id: 'stock-intelligence', label: 'Inteligência', href: '/erp/stock-intelligence', icon: i(<Gauge aria-hidden="true" />), requires: 'stock.inventory', advanced: true, keywords: 'previsão cobertura regras demanda' },
      { id: 'locations', label: 'Locais', href: '/erp/locations', icon: i(<MapPin aria-hidden="true" />), requires: 'stock.locations', advanced: true, keywords: 'unidades filiais depósito' },
      { id: 'transfers', label: 'Transferências', href: '/erp/transfers', icon: i(<ArrowLeftRight aria-hidden="true" />), requires: 'stock.locations', advanced: true, keywords: 'mover estoque entre locais trânsito' },
      { id: 'stock-history', label: 'Histórico', href: '/erp/stock-history', icon: i(<FileClock aria-hidden="true" />), requires: 'stock.inventory', advanced: true, keywords: 'importar movimentos' },
    ],
  },
  {
    id: 'relate',
    label: 'Relacionar',
    tour: 'nav-group-relate',
    items: [
      { id: 'customers', label: 'Clientes', href: '/erp/customers', icon: i(<Users aria-hidden="true" />), requires: 'crm.relationships', keywords: 'contatos' },
      { id: 'reactivation', label: 'Aniversários e retorno', href: '/erp/customers/reactivation', icon: i(<Cake aria-hidden="true" />), requires: 'crm.relationships', keywords: 'aniversariantes reativação sumidos inativos whatsapp parabéns' },
      { id: 'loyalty', label: 'Fidelidade e segmentos', href: '/erp/customers/loyalty', icon: i(<Award aria-hidden="true" />), requires: 'crm.relationships', keywords: 'pontos clube rfm campeões fiéis risco segmentação recompensa' },
      { id: 'crm', label: 'Momentos dos clientes', href: '/erp/crm', icon: i(<Handshake aria-hidden="true" />), requires: 'crm.relationships', keywords: 'crm momentos estágio risco funil tarefas relacionamento' },
      { id: 'growth', label: 'Crescimento', href: '/erp/growth', icon: i(<Sprout aria-hidden="true" />), requires: 'crm.relationships', advanced: true, keywords: 'growth reconquista funil retenção' },
      { id: 'telemetry', label: 'Telemetria', href: '/erp/telemetry', icon: i(<Radar aria-hidden="true" />), requires: null, keywords: 'acessos visitas origem tráfego utm analytics de onde vieram' },
      { id: 'links', label: 'Links', href: '/erp/links', icon: i(<Link2 aria-hidden="true" />), requires: null, keywords: 'encurtador bio bitly instagram qr code' },
      { id: 'campaigns', label: 'Campanhas', href: '/erp/campaigns', icon: i(<Megaphone aria-hidden="true" />), requires: 'crm.relationships', advanced: true, keywords: 'marketing promoção' },
      { id: 'automations', label: 'Automações', href: '/erp/automations', icon: i(<Workflow aria-hidden="true" />), requires: 'crm.relationships', advanced: true, keywords: 'rotinas gatilhos' },
    ],
  },
  {
    id: 'manage',
    label: 'Gerir',
    tour: 'nav-group-manage',
    items: [
      { id: 'finance', label: 'Financeiro', href: '/erp/finance', icon: i(<BookOpen aria-hidden="true" />), requires: 'finance.entries', keywords: 'lançamentos despesas recebimentos contas' },
      { id: 'dre', label: 'DRE', href: '/erp/dre', icon: i(<ClipboardList aria-hidden="true" />), requires: null, keywords: 'demonstrativo resultado lucro prejuízo receita despesa margem' },
      { id: 'people', label: 'Pessoas', href: '/erp/people', icon: i(<IdCard aria-hidden="true" />), requires: null, keywords: 'folha salário comissão benefícios vale adiantamento funcionários pró-labore' },
      { id: 'goals', label: 'Metas', href: '/erp/goals', icon: i(<Target aria-hidden="true" />), requires: null, keywords: 'objetivo faturamento ranking conquistas gamificação ritmo' },
      { id: 'reports', label: 'Relatórios', href: '/erp/reports', icon: i(<BarChart3 aria-hidden="true" />), requires: null, keywords: 'análises vendas margem' },
      { id: 'store', label: 'Loja', href: '/erp/store', icon: i(<Store aria-hidden="true" />), requires: 'storefront.online', keywords: 'vitrine online horários endereço' },
      { id: 'integrations', label: 'Integrações', href: '/erp/integrations', icon: i(<Plug aria-hidden="true" />), requires: null, placement: 'apps', keywords: 'google meu negócio gtag tag rastreio analytics meta facebook instagram google ads ifood whatsapp marketplace' },
    ],
  },
  {
    id: 'system',
    label: 'Sistema',
    items: [
      { id: 'notifications', label: 'Notificações', href: '/erp/notifications', icon: i(<Bell aria-hidden="true" />), requires: null, keywords: 'avisos alertas' },
      { id: 'imports', label: 'Importações', href: '/erp/imports', icon: i(<FileUp aria-hidden="true" />), requires: null, advanced: true, keywords: 'csv planilha' },
      { id: 'settings', label: 'Configurações', href: '/erp/settings', icon: i(<Cog aria-hidden="true" />), requires: null, keywords: 'empresa padrões módulos equipe membros tema aparência interface atalhos dispositivos integrações auditoria' },
      { id: 'demo', label: 'Demonstração', href: '/erp/demo', icon: i(<PlayCircle aria-hidden="true" />), requires: null, keywords: 'exemplo somente leitura' },
    ],
  },
]

/** Extra labels for breadcrumbs of routes that are not menu destinations. */
export const ROUTE_LABELS: Record<string, string> = {
  new: 'Novo',
  edit: 'Editar',
  recipe: 'Ficha técnica',
  comanda: 'Comanda',
  import: 'Importar',
  export: 'Exportar',
  duplicates: 'Duplicados',
  preview: 'Prévia',
  studio: 'Store Studio',
  preferences: 'Preferências',
  purchase: 'Compra',
  planning: 'Planejamento',
  growth: 'Crescimento',
  reactivation: 'Aniversários e retorno',
  display: 'Display',
  receive: 'Recebimento',
  general: 'Empresa',
  business: 'Negócio',
  modules: 'Módulos',
  operations: 'Operação',
  billing: 'Plano',
  appearance: 'Temas do sistema',
  interface: 'Interface',
  shortcuts: 'Atalhos',
  companies: 'Empresas',
  team: 'Equipe',
  audit: 'Auditoria',
  devices: 'Dispositivos',
  integrations: 'Integrações',
  settings: 'Configurações',
  templates: 'Modelos',
  combos: 'Combos',
  loyalty: 'Fidelidade e segmentos',
  people: 'Pessoas',
  menu: 'Menu da loja',
  apps: 'Integrações',
  assistant: 'Assistente',
}

export interface NavContext {
  experience: ResolvedExperience
  simpleMode: boolean
  homeRetired: boolean
  badges: Partial<Record<string, { value: number; tone?: 'brand' | 'danger' | 'neutral' | 'success'; label?: string }>>
  /** Personal custom groups, applied by item ID after the availability filter. */
  customGroups?: CustomNavGroup[]
}

/** Side-menu entries this company can use right now (availability first, preferences never add items). */
export function sideMenuEntries(ctx: Pick<NavContext, 'experience' | 'simpleMode' | 'homeRetired'>): (NavEntry & { group: string })[] {
  return ALL_NAV_ENTRIES.filter((it) => it.placement !== 'apps' && (it.id === 'start' ? !ctx.homeRetired : true) && isEntryAvailable(it, ctx.experience) && !(ctx.simpleMode && it.advanced))
}

export function buildNav(ctx: NavContext): SidebarNavGroup[] {
  const groups = NAV.map((g) => ({
    id: g.id,
    label: g.label,
    'data-tour': g.tour,
    items: g.items
      .filter((it) => it.placement !== 'apps')
      .filter((it) => (it.id === 'start' ? !ctx.homeRetired : true))
      .filter((it) => isEntryAvailable(it, ctx.experience))
      .filter((it) => !(ctx.simpleMode && it.advanced))
      .map((it) => ({
        id: it.id,
        label: it.label,
        href: it.href,
        icon: it.icon,
        exact: it.exact,
        keywords: it.keywords,
        'data-tour': it.tour,
        badge: ctx.badges[it.id]?.value || undefined,
        badgeTone: ctx.badges[it.id]?.tone,
        badgeLabel: ctx.badges[it.id]?.label,
      })),
  })).filter((g) => g.items.length > 0)
  return ctx.customGroups?.length ? organizeNav(groups, ctx.customGroups) : groups
}

export const ALL_NAV_ENTRIES = NAV.flatMap((g) => g.items.map((it) => ({ ...it, group: g.label })))

/**
 * Availability comes from the resolver only: the capability the entry needs and the state of the
 * module that owns it (registry). Navigation never decides availability on its own.
 */
export function isEntryAvailable(entry: Pick<NavEntry, 'id' | 'requires'>, experience: ResolvedExperience): boolean {
  if (entry.requires !== null && !experience.has(entry.requires)) return false
  const owner = ownerOfNavEntry(entry.id)
  return owner ? experience.isModuleActive(owner.id) : true
}

/** Menu section that owns the current page (deepest matching entry), for the breadcrumb's sibling menu. */
export function sectionForPath(pathname: string): (NavSection & { activeId: string }) | null {
  let best: { section: NavSection; entry: NavEntry } | null = null
  for (const section of NAV) {
    for (const entry of section.items) {
      if (entry.href === '/erp' || entry.placement === 'apps') continue
      const match = pathname === entry.href || pathname.startsWith(`${entry.href}/`)
      if (match && (!best || entry.href.length > best.entry.href.length)) best = { section, entry }
    }
  }
  return best ? { ...best.section, activeId: best.entry.id } : null
}

export function labelForPath(pathname: string): { label: string; href: string }[] {
  const parts = pathname.split('/').filter(Boolean)
  const crumbs: { label: string; href: string }[] = []
  for (let n = 2; n <= parts.length; n++) {
    const href = `/${parts.slice(0, n).join('/')}`
    const entry = ALL_NAV_ENTRIES.find((e) => e.href === href)
    const seg = parts[n - 1]
    const label = entry?.label ?? ROUTE_LABELS[seg] ?? null
    crumbs.push({ label: label ?? '…', href })
  }
  return crumbs
}
