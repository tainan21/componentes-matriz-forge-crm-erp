import { type Capability, resolveExperience } from '@/domain/experience/capabilities'
import type { BusinessType, ModuleKey } from '@/domain/onboarding/contracts'
import type { TutorialManifest } from '@matriz/blocks'

export interface ErpTutorialContext {
  modules: ModuleKey[]
  businessType: BusinessType | null
  homeRetired: boolean
  /** Effective capabilities from the Business Experience Layer. Derived from `modules` when absent. */
  capabilities?: readonly Capability[]
}

function capabilitiesOf(ctx: ErpTutorialContext): readonly Capability[] {
  if (ctx.capabilities) return ctx.capabilities
  return [...resolveExperience({ businessType: ctx.businessType, niche: null, operationModes: [], modules: ctx.modules, modulesOff: [] }).capabilities]
}

const can = (...caps: Capability[]) => (ctx: ErpTutorialContext) => caps.some((c) => capabilitiesOf(ctx).includes(c))
const lacks = (c: Capability) => (ctx: ErpTutorialContext) => !capabilitiesOf(ctx).includes(c)

/**
 * v2: the tour follows the new shell (smart sidebar groups, ⌘K, quick sale, notifications,
 * Início → Dashboard). Same essence as v1: short, skippable, only the modules you chose.
 * Bumping `version` offers the tour again to people who finished v1.
 */
export const ERP_FIRST_RUN: TutorialManifest<ErpTutorialContext> = {
  id: 'first-run',
  appId: 'erp',
  version: 2,
  title: 'Conheça seu sistema',
  steps: [
    {
      id: 'welcome',
      order: 0,
      title: 'Bem-vindo ao seu SeuMei',
      body: 'Em menos de um minuto você vê onde fica cada coisa. Pode pular quando quiser e rever pelo seu avatar.',
    },
    {
      id: 'home',
      order: 5,
      target: 'nav-start',
      condition: (ctx) => !ctx.homeRetired,
      title: 'Início é temporário',
      body: 'Aqui ficam seus primeiros passos. Quando você concluir o tour e as tarefas, o Início se despede e o Dashboard vira sua página principal.',
    },
    {
      id: 'dashboard',
      order: 8,
      target: 'nav-dashboard',
      title: 'Um dashboard do seu jeito',
      body: 'Escolha as quatro métricas que importam para você com um select. O resto do sistema segue o padrão SeuMei.',
    },
    {
      id: 'sell',
      order: 10,
      target: 'nav-group-sell',
      condition: (ctx) => can('sales.orders')(ctx) && can('food.kitchen')(ctx),
      title: 'Vender',
      body: 'Balcão, pedidos, cozinha e retirada em sequência: o mesmo caminho que o pedido faz na vida real.',
    },
    {
      id: 'sell-counter',
      order: 10,
      target: 'nav-group-sell',
      condition: (ctx) => can('sales.orders')(ctx) && lacks('food.kitchen')(ctx),
      title: 'Vender',
      body: 'Balcão, pedidos e caixa juntos. Cada venda atualiza estoque e relatórios na hora.',
    },
    {
      id: 'catalog',
      order: 20,
      target: 'nav-group-make',
      condition: (ctx) => can('food.recipes', 'food.production')(ctx),
      title: 'Produzir',
      body: 'Produtos, fichas técnicas, preços e produção. O custo de cada receita alimenta a margem do dashboard.',
    },
    {
      id: 'catalog-plain',
      order: 20,
      target: 'nav-group-make',
      condition: (ctx) => can('catalog.products')(ctx) && lacks('food.recipes')(ctx) && lacks('food.production')(ctx),
      title: 'Seu catálogo',
      body: 'Produtos, variações e preços num só lugar. A margem de cada item alimenta o dashboard.',
    },
    {
      id: 'stock',
      order: 30,
      target: 'nav-group-supply',
      condition: can('stock.inventory'),
      title: 'Abastecer',
      body: 'Saldo, contagens, compras e fornecedores. Alertas avisam antes de faltar.',
    },
    {
      id: 'customers',
      order: 40,
      target: 'nav-group-relate',
      condition: can('crm.relationships'),
      title: 'Relacionar',
      body: 'Clientes vêm dos pedidos. Consentimento nunca é presumido: só fala com quem autorizou.',
    },
    {
      id: 'manage',
      order: 50,
      target: 'nav-group-manage',
      condition: can('finance.entries', 'storefront.online'),
      title: 'Gerir',
      body: 'Financeiro com fonte e competência explícitas, relatórios, loja e equipe.',
    },
    {
      id: 'pin',
      order: 60,
      target: 'nav-filter',
      title: 'Menu que aprende com você',
      body: 'Digite para filtrar, fixe seus atalhos no topo e recolha grupos. Pressione [ para encolher o menu.',
    },
    {
      id: 'search',
      order: 70,
      target: 'erp-search',
      title: 'Busque qualquer coisa',
      body: '⌘K abre páginas, ações, pedidos, produtos e clientes num só lugar.',
    },
    {
      id: 'quick-sale',
      order: 80,
      target: 'erp-quick-sale',
      condition: can('sales.pos'),
      title: 'Venda em dois toques',
      body: 'Nova venda fica sempre à mão, em qualquer tela.',
    },
    {
      id: 'notifications',
      order: 85,
      target: 'erp-notifications',
      title: 'Avisos que importam',
      body: 'Estoque baixo, pedidos atrasados e compras chegando. Você escolhe o que recebe.',
    },
    {
      id: 'account',
      order: 90,
      target: 'erp-account',
      title: 'Seu jeito de trabalhar',
      body: 'Tema claro ou escuro, densidade e idioma ficam no seu avatar. Este tour também pode ser revisto por aqui.',
    },
  ],
}
