import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { APP_ORDER, installedApps } from '@/domain/apps/installed'
import { Bell, Blocks, Briefcase, Building2, Building, CreditCard, Keyboard, LayoutGrid, PanelsTopLeft, Palette, Plug, Printer, ScrollText, Settings2, Store, UsersRound } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Capability } from '@/domain/experience/capabilities'
import { PLANS } from '@/domain/billing/plans'
import { modulesSummary } from '@/domain/modules/explain'
import { EMPTY_APPEARANCE_STORE, companyLook, resolveLook, sanitizePolicy } from '@/domain/theme/policy'
import { sanitizeShell, SHELL_PRESETS } from '@/domain/theme/shell'
import type { ErpState } from '@/mocks/types'
import type { useExperience } from '@/screens/suite/experience'
import { PAYMENT_METHOD } from '@matriz/product-ui/seumei-erp'
import { findTheme } from '@matriz/themes'

type Api = ReturnType<typeof useExperience>

export interface SettingsArea {
  id: string
  href: string
  label: string
  description: string
  icon: ReactNode
  keywords: string
  /** Short live status for the hub card. */
  status: (s: ErpState, x: Api) => string
  requires?: Capability
  /** Opens another hub (e.g. Loja): shown in the hub, not in the settings rail. */
  external?: boolean
}

export interface SettingsGroup {
  id: string
  label: string
  description: string
  areas: SettingsArea[]
}

/** The effective look of this member, not only the company default: what they actually see. */
const themeLabel = (s: ErpState, x: Api) => {
  const company = companyLook(x.snapshot.setup.appearance)
  const store = s.appearance ?? EMPTY_APPEARANCE_STORE
  const { look, source } = resolveLook({ company, policy: sanitizePolicy(store.policy, company), personal: store.personal[s.currentMemberId] })
  const name = (id: string) => findTheme('seumei', id)?.label ?? id
  return source.theme === 'personal' ? `Você usa ${name(look.theme)} · empresa ${name(company.theme)}` : name(look.theme)
}

const shellLabel = (s: ErpState) => {
  const look = sanitizeShell(s.ui.shell?.[s.currentMemberId])
  const preset = SHELL_PRESETS.find((p) => (Object.keys(p.look) as (keyof typeof p.look)[]).every((k) => p.look[k] === look[k]))
  return preset ? `Estilo ${preset.label}` : 'Estilo personalizado'
}

/**
 * Where something lives is decided by one question: is it changed once and then left alone
 * (configuration), or used every day (operation)? Team, themes, devices, integrations and
 * audit are configuration; Loja is a product of its own and keeps a dedicated hub.
 */
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    id: 'company',
    label: 'Empresa',
    description: 'Quem é a empresa e como ela trabalha.',
    areas: [
      { id: 'general', href: '/erp/settings/general', label: 'Dados da empresa', description: 'Razão social, CNPJ, cidade, idioma e moeda.', keywords: 'cnpj razão social fiscal endereço', icon: <Building2 aria-hidden="true" />, status: (s) => (s.settings.fiscal.document ? 'Dados fiscais preenchidos' : 'Falta CNPJ') },
      { id: 'business', href: '/erp/settings/business', label: 'Negócio', description: 'Tipo, nicho, canais e o que isso liga no ERP.', keywords: 'nicho segmento canais tipo', icon: <Briefcase aria-hidden="true" />, status: (_, x) => `${x.experience.capabilities.size} funções ativas` },
      { id: 'companies', href: '/erp/settings/companies', label: 'Empresas e unidades', description: 'Trocar de empresa, adicionar filiais e novos negócios.', keywords: 'multiempresa filial unidade trocar empresa', icon: <Building aria-hidden="true" />, status: () => '1 empresa nesta conta' },
      { id: 'billing', href: '/erp/settings/billing', label: 'Plano', description: 'Plano atual, limites e uso.', keywords: 'assinatura cobrança limites', icon: <CreditCard aria-hidden="true" />, status: (_, x) => PLANS[x.snapshot.activation.effectivePlanId].name },
    ],
  },
  {
    id: 'people',
    label: 'Pessoas e acesso',
    description: 'Quem entra e o que cada um pode fazer.',
    areas: [
      { id: 'team', href: '/erp/settings/team', label: 'Equipe e permissões', description: 'Pessoas, papéis, convites e acessos extras.', keywords: 'membros usuários papéis convites permissões', icon: <UsersRound aria-hidden="true" />, status: (s) => `${s.members.filter((m) => m.status === 'active').length} ativas · ${s.members.filter((m) => m.status === 'invited').length} convites` },
      { id: 'audit', href: '/erp/settings/audit', label: 'Auditoria', description: 'Quem fez o quê e quando, em toda a empresa.', keywords: 'registro histórico log segurança', icon: <ScrollText aria-hidden="true" />, status: (s) => `${s.audit.length} registros` },
    ],
  },
  {
    id: 'look',
    label: 'Aparência e uso',
    description: 'Como o ERP se parece e responde para você.',
    areas: [
      { id: 'appearance', href: '/erp/settings/appearance', label: 'Temas do sistema', description: 'Tema, claro/escuro, densidade e regras da empresa.', keywords: 'tema cores claro escuro densidade design', icon: <Palette aria-hidden="true" />, status: themeLabel },
      { id: 'interface', href: '/erp/settings/interface', label: 'Interface', description: 'Barra superior, menu lateral, cards, fundo e efeitos.', keywords: 'topbar menu lateral cards animação efeitos fundo', icon: <PanelsTopLeft aria-hidden="true" />, status: (s) => shellLabel(s) },
      { id: 'shortcuts', href: '/erp/settings/shortcuts', label: 'Atalhos de teclado', description: 'Navegue com G + letra, busque com ⌘K.', keywords: 'teclado hotkeys atalhos produtividade', icon: <Keyboard aria-hidden="true" />, status: (s) => (sanitizeShell(s.ui.shell?.[s.currentMemberId]).sequences ? 'Sequências ligadas' : 'Sequências desligadas') },
      { id: 'notifications', href: '/erp/notifications/preferences', label: 'Notificações', description: 'O que avisar, por onde e quando silenciar.', keywords: 'avisos alertas silêncio', icon: <Bell aria-hidden="true" />, status: (s) => (s.notificationPrefs.quietHours.enabled ? `Silêncio ${s.notificationPrefs.quietHours.from}–${s.notificationPrefs.quietHours.to}` : 'Sem horário de silêncio') },
    ],
  },
  {
    id: 'operation',
    label: 'Operação',
    description: 'Padrões do dia a dia, equipamentos e conexões.',
    areas: [
      { id: 'modules', href: '/erp/settings/modules', label: 'Módulos', description: 'Adicionar, ligar e desligar áreas sem perder dados.', keywords: 'ativar desativar adicionar áreas', icon: <Blocks aria-hidden="true" />, status: (_, x) => modulesSummary(x.experience) },
      { id: 'apps', href: '/erp/settings/apps', label: 'Aplicativos', description: 'ERP, CRM e MatrizLib: o que aparece no menu de apps.', keywords: 'apps crm matrizlib instalar remover aplicativos', icon: <LayoutGrid aria-hidden="true" />, status: (_, x) => `${installedApps(x.snapshot.setup).length} de ${APP_ORDER.length} instalados` },
      { id: 'operations', href: '/erp/settings/operations', label: 'Padrões de operação', description: 'Venda, cozinha, agenda, salão e delivery.', keywords: 'padrão pagamento cozinha agenda', icon: <Settings2 aria-hidden="true" />, status: (s) => `Pagamento padrão: ${PAYMENT_METHOD[s.settings.defaults.paymentMethod]}` },
      { id: 'devices', href: '/erp/settings/devices', label: 'Dispositivos', description: 'Impressoras, displays, leitores e balança.', keywords: 'impressora display balança maquininha', icon: <Printer aria-hidden="true" />, status: (s) => { const off = s.devices.filter((d) => d.status === 'offline').length; return off ? `${off} sem resposta` : 'Tudo respondendo' } },
      { id: 'integrations', href: '/erp/integrations', label: 'Integrações', description: 'WhatsApp, fiscal, marketplace e outros.', keywords: 'whatsapp nota fiscal marketplace', icon: <Plug aria-hidden="true" />, status: (s) => `${sanitizeConnectedApps(s.connectedApps).length} conectada(s) · demonstração` },
      { id: 'store', href: '/erp/store', label: 'Loja online', description: 'Tem um hub próprio: editor, modelos, menu e pedidos.', keywords: 'vitrine loja catálogo', icon: <Store aria-hidden="true" />, status: (s) => (s.store.acceptingOrders ? 'Aceitando pedidos' : 'Pedidos pausados'), requires: 'storefront.online', external: true },
    ],
  },
]

export const SETTINGS_AREAS: SettingsArea[] = SETTINGS_GROUPS.flatMap((g) => g.areas)
