import { APP_CATALOG } from '@/domain/apps/installed'
import { type Capability, resolveExperience } from '@/domain/experience/capabilities'
import type { BusinessType, InstallableAppId, ModuleKey } from '@/domain/onboarding/contracts'
import type { TutorialManifest } from '@matriz/blocks'

export interface ErpTutorialContext {
  modules: ModuleKey[]
  businessType: BusinessType | null
  homeRetired: boolean
  /** Effective capabilities from the Business Experience Layer. Derived from `modules` when absent. */
  capabilities?: readonly Capability[]
  /** Installed SeuMei apps (ERP always included). Drives the "apps" and "relate" steps. */
  apps?: readonly InstallableAppId[]
  companyName?: string
  /** Title of the profile's first operation (Início pins it on top). */
  firstOperation?: string | null
}

function capabilitiesOf(ctx: ErpTutorialContext): readonly Capability[] {
  if (ctx.capabilities) return ctx.capabilities
  return [...resolveExperience({ businessType: ctx.businessType, niche: null, operationModes: [], modules: ctx.modules, modulesOff: [] }).capabilities]
}

const can = (...caps: Capability[]) => (ctx: ErpTutorialContext) => caps.some((c) => capabilitiesOf(ctx).includes(c))
const lacks = (c: Capability) => (ctx: ErpTutorialContext) => !capabilitiesOf(ctx).includes(c)
const appsOf = (ctx: ErpTutorialContext) => (ctx.apps?.length ? ctx.apps : (['erp'] as const))
const hasApp = (id: InstallableAppId) => (ctx: ErpTutorialContext) => appsOf(ctx).includes(id)
const extraApps = (ctx: ErpTutorialContext) => appsOf(ctx).filter((a) => a !== 'erp')

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`)

const TYPE_WORD: Record<BusinessType, string> = { FOOD: 'cozinha e balcão', RETAIL: 'loja e estoque', SERVICES: 'agenda e atendimentos', OTHER: 'operação' }

/**
 * v3 (hybrid assembly): the tour is resolved from how THIS system was assembled.
 *  - Copy adapts to business type, installed apps and the first operation of the profile.
 *  - Steps only exist for what was assembled; `maxSteps` keeps it short for big setups and
 *    `priority` decides what stays (assembly-specific steps beat generic shell tips).
 * Bumping `version` offers the tour again to people who finished v2.
 */
export const ERP_FIRST_RUN: TutorialManifest<ErpTutorialContext> = {
  id: 'first-run',
  appId: 'erp',
  version: 3,
  title: 'Conheça seu sistema',
  maxSteps: 8,
  steps: [
    {
      id: 'welcome',
      order: 0,
      priority: 0,
      title: (ctx) => (ctx.companyName ? `Este é o sistema da ${ctx.companyName}` : 'Bem-vindo ao seu SeuMei'),
      body: (ctx) => {
        const n = ctx.modules.length
        const apps = extraApps(ctx).map((a) => APP_CATALOG[a].name)
        const focus = ctx.businessType ? ` para ${TYPE_WORD[ctx.businessType]}` : ''
        const withApps = apps.length ? `, mais ${list(apps)}` : ''
        return `Montamos ${n} ${n === 1 ? 'módulo' : 'módulos'}${focus}${withApps}. Em menos de um minuto você vê onde fica cada coisa.`
      },
    },
    {
      id: 'home',
      order: 5,
      priority: 1,
      target: 'nav-start',
      condition: (ctx) => !ctx.homeRetired,
      title: 'Seus primeiros passos',
      body: (ctx) =>
        ctx.firstOperation
          ? `O Início guia você até a primeira operação: "${ctx.firstOperation}". Quando tudo estiver feito, ele se despede e o Dashboard assume.`
          : 'O Início guia seus primeiros passos. Quando tudo estiver feito, ele se despede e o Dashboard assume.',
    },
    {
      id: 'dashboard',
      order: 8,
      priority: 6,
      target: 'nav-dashboard',
      title: 'Um dashboard do seu jeito',
      body: 'Escolha as quatro métricas que importam para você com um select. O resto do sistema segue o padrão SeuMei.',
    },
    {
      id: 'sell',
      order: 10,
      priority: 1,
      target: 'nav-group-sell',
      condition: (ctx) => can('sales.orders')(ctx) && can('food.kitchen')(ctx),
      title: 'Vender',
      body: 'Balcão, pedidos, cozinha e retirada em sequência: o mesmo caminho que o pedido faz na vida real.',
    },
    {
      id: 'sell-counter',
      order: 10,
      priority: 1,
      target: 'nav-group-sell',
      condition: (ctx) => can('sales.orders')(ctx) && lacks('food.kitchen')(ctx),
      title: 'Vender',
      body: 'Balcão, pedidos e caixa juntos. Cada venda atualiza estoque e relatórios na hora.',
    },
    {
      id: 'agenda',
      order: 12,
      priority: 1,
      target: 'nav-group-sell',
      condition: (ctx) => can('services.appointments')(ctx) && lacks('sales.orders')(ctx),
      title: 'Agenda e atendimentos',
      body: 'Serviços, profissionais e horários. O sistema avisa conflitos antes de você marcar.',
    },
    {
      id: 'catalog',
      order: 20,
      priority: 2,
      target: 'nav-group-make',
      condition: (ctx) => can('food.recipes', 'food.production')(ctx),
      title: 'Produzir',
      body: 'Produtos, fichas técnicas, preços e produção. O custo de cada receita alimenta a margem do dashboard.',
    },
    {
      id: 'catalog-plain',
      order: 20,
      priority: 3,
      target: 'nav-group-make',
      condition: (ctx) => can('catalog.products')(ctx) && lacks('food.recipes')(ctx) && lacks('food.production')(ctx),
      title: 'Seu catálogo',
      body: 'Produtos, variações e preços num só lugar. A margem de cada item alimenta o dashboard.',
    },
    {
      id: 'stock',
      order: 30,
      priority: 3,
      target: 'nav-group-supply',
      condition: can('stock.inventory'),
      title: 'Abastecer',
      body: 'Saldo, contagens, compras e fornecedores. Alertas avisam antes de faltar.',
    },
    {
      id: 'customers',
      order: 40,
      priority: 3,
      target: 'nav-group-relate',
      condition: can('crm.relationships'),
      title: 'Relacionar',
      body: (ctx) =>
        hasApp('crm')(ctx)
          ? 'O cadastro de clientes mora aqui no ERP. Funil e tarefas ficam no SeuMei CRM, que lê esses mesmos clientes.'
          : 'Clientes vêm dos pedidos. Consentimento nunca é presumido: só fala com quem autorizou.',
    },
    {
      id: 'manage',
      order: 50,
      priority: 5,
      target: 'nav-group-manage',
      condition: can('finance.entries', 'storefront.online'),
      title: 'Gerir',
      body: 'Financeiro com fonte e competência explícitas, relatórios, loja e equipe.',
    },
    {
      id: 'apps',
      order: 55,
      priority: 1,
      target: 'erp-apps',
      condition: (ctx) => extraApps(ctx).length > 0,
      title: (ctx) => (extraApps(ctx).length === 1 ? `${APP_CATALOG[extraApps(ctx)[0]].name} instalado` : 'Seus aplicativos'),
      body: (ctx) => `${list(extraApps(ctx).map((a) => APP_CATALOG[a].name))} ${extraApps(ctx).length === 1 ? 'abre' : 'abrem'} por aqui. Eles usam os dados do ERP, sem cadastrar nada duas vezes.`,
    },
    {
      id: 'grow',
      order: 58,
      priority: 2,
      target: 'nav-add-module',
      title: 'O sistema cresce com você',
      body: (ctx) =>
        extraApps(ctx).length
          ? 'Módulos, apps e integrações entram ou saem a qualquer momento. Os dados ficam guardados.'
          : 'Módulos, apps como o SeuMei CRM e integrações entram a qualquer momento. Nada precisa ser decidido hoje.',
    },
    {
      id: 'pin',
      order: 60,
      priority: 8,
      target: 'nav-filter',
      title: 'Menu que aprende com você',
      body: 'Digite para filtrar, fixe seus atalhos no topo e recolha grupos. Pressione [ para encolher o menu.',
    },
    {
      id: 'search',
      order: 70,
      priority: 4,
      target: 'erp-search',
      title: 'Busque qualquer coisa',
      body: '⌘K abre páginas, ações, pedidos, produtos e clientes num só lugar.',
    },
    {
      id: 'quick-sale',
      order: 80,
      priority: 4,
      target: 'erp-quick-sale',
      condition: can('sales.pos'),
      title: 'Venda em dois toques',
      body: 'Nova venda fica sempre à mão, em qualquer tela.',
    },
    {
      id: 'notifications',
      order: 85,
      priority: 7,
      target: 'erp-notifications',
      title: 'Avisos que importam',
      body: 'Estoque baixo, pedidos atrasados e compras chegando. Você escolhe o que recebe.',
    },
    {
      id: 'account',
      order: 90,
      priority: 6,
      target: 'erp-account',
      title: 'Seu jeito de trabalhar',
      body: 'Tema, densidade e preferências ficam no seu avatar. Este tour também pode ser revisto por aqui.',
    },
  ],
}
