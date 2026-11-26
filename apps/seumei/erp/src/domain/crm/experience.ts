import type { Member, RoleId } from '@/mocks/types'

/**
 * CRM experience = presentation over the SAME routes, data and functions (port of the CRM's
 * lib/experience.ts). `matriz` is management-first (dense menu, Painel as home); `whatsapp` is
 * conversation-first (compact rail, WhatsApp vocabulary, inbox as home). Only labels, order, the
 * rail and the brand ramp change. Never gate a feature on the experience — gate it on the role.
 *
 * The experience is a PERSONAL preference (per member), not a company setting: the attendant and
 * the manager of the same company can use different experiences at the same time.
 */
export type CrmExperience = 'matriz' | 'whatsapp'
export const CRM_EXPERIENCES: readonly CrmExperience[] = ['matriz', 'whatsapp']

export function isCrmExperience(v: unknown): v is CrmExperience {
  return v === 'matriz' || v === 'whatsapp'
}

/** CRM design system per experience: `wppcrm` is locked; `crmpadrao` inherits the ERP's look. */
export type CrmDesignSystem = 'crmpadrao' | 'wppcrm'

export interface CrmExperienceMeta {
  name: string
  tagline: string
  description: string
  designSystem: CrmDesignSystem
  /** Preferred home. Falls back to the Painel while the preferred route is not built yet. */
  home: string
}

export const CRM_EXPERIENCE_META: Record<CrmExperience, CrmExperienceMeta> = {
  matriz: { name: 'Padrão', tagline: 'Visão de gestão', description: 'Menu completo, painel como início e a aparência do seu ERP.', designSystem: 'crmpadrao', home: '/crm' },
  whatsapp: { name: 'WhatsApp', tagline: 'Conversas que geram negócios', description: 'Trilho compacto, vocabulário do WhatsApp e conversas como início.', designSystem: 'wppcrm', home: '/crm/inbox' },
}

/* ---------- Roles (from the Hub members; the CRM never manages users) ---------- */

export type CrmRole = 'atendente' | 'vendedor' | 'gestor'

export const CRM_ROLE_LABEL: Record<CrmRole, string> = { atendente: 'Atendente', vendedor: 'Vendedor', gestor: 'Gestor' }

const ROLE_MAP: Record<RoleId, CrmRole> = {
  owner: 'gestor',
  manager: 'gestor',
  attendant: 'atendente',
  cashier: 'atendente',
  kitchen: 'vendedor',
  stock: 'vendedor',
}

export function crmRoleOf(member: Pick<Member, 'role'> | null | undefined): CrmRole {
  return member ? ROLE_MAP[member.role] : 'gestor'
}

/** Decision 2 (approved): attendants start on WhatsApp; sellers and managers on Padrão. */
export function defaultExperienceFor(role: CrmRole): CrmExperience {
  return role === 'atendente' ? 'whatsapp' : 'matriz'
}

export interface EffectiveExperience {
  experience: CrmExperience
  /** `papel` = default of the role; `escolha` = the person picked it. */
  source: 'papel' | 'escolha'
}

export function effectiveExperience(stored: unknown, role: CrmRole): EffectiveExperience {
  return isCrmExperience(stored) ? { experience: stored, source: 'escolha' } : { experience: defaultExperienceFor(role), source: 'papel' }
}

/** Theme applied while the person is in the CRM. `wppcrm` never reaches company/personal looks. */
export function crmThemeFor(experience: CrmExperience, erpTheme: string): string {
  return CRM_EXPERIENCE_META[experience].designSystem === 'wppcrm' ? 'wppcrm' : erpTheme
}

/* ---------- Navigation catalog (one list, two presentations) ---------- */

export type CrmNavSection = 'operacao' | 'crescimento' | 'plataforma'
export type CrmNavBadge = 'inbox' | 'tasks' | 'tickets'
/** Icon keys keep the domain free of React; screens map them to components. */
export type CrmNavIcon = 'home' | 'today' | 'inbox' | 'leads' | 'customers' | 'pipeline' | 'tasks' | 'support' | 'knowledge' | 'ai' | 'automations' | 'analytics' | 'campaigns' | 'segments' | 'templates' | 'channels' | 'settings'

export interface CrmNavItem {
  id: string
  href: string
  label: string
  /** Label in the WhatsApp experience (falls back to `label`). */
  waLabel?: string
  icon: CrmNavIcon
  section: CrmNavSection
  badge?: CrmNavBadge
  /** On the WhatsApp compact rail; the rest live under "Mais". */
  waPrimary?: boolean
  /** `erp` = owned by the ERP (one-to-many); the CRM only links to it. */
  owner: 'crm' | 'erp'
  /** Built in the current stage. Unbuilt CRM routes are not listed (no dead links). */
  ready: boolean
  /** Roles that see the item. Missing = every role. */
  roles?: readonly CrmRole[]
  keywords?: string
  exact?: boolean
}

const SALES: readonly CrmRole[] = ['vendedor', 'gestor']
const MANAGERS: readonly CrmRole[] = ['gestor']

export const CRM_NAV: readonly CrmNavItem[] = [
  { id: 'crm-home', href: '/crm', label: 'Painel', waLabel: 'Visão geral', icon: 'home', section: 'operacao', owner: 'crm', ready: true, waPrimary: true, exact: true, keywords: 'dashboard visão geral' },
  { id: 'crm-today', href: '/crm/today', label: 'Fila do dia', icon: 'today', section: 'operacao', owner: 'crm', ready: false, waPrimary: true, keywords: 'próxima ação hoje' },
  { id: 'crm-inbox', href: '/crm/inbox', label: 'Caixa de entrada', waLabel: 'Conversas', icon: 'inbox', section: 'operacao', badge: 'inbox', owner: 'crm', ready: false, waPrimary: true, keywords: 'whatsapp mensagens atendimento' },
  { id: 'crm-leads', href: '/crm/leads', label: 'Leads', icon: 'leads', section: 'operacao', owner: 'crm', ready: false, roles: SALES, keywords: 'pré-venda interessados' },
  { id: 'crm-customers', href: '/crm/customers', label: 'Contatos', waLabel: 'Clientes', icon: 'customers', section: 'operacao', owner: 'crm', ready: true, waPrimary: true, keywords: 'clientes contatos histórico empresas' },
  { id: 'crm-pipeline', href: '/crm/pipeline', label: 'Funil', waLabel: 'Negócios', icon: 'pipeline', section: 'operacao', owner: 'crm', ready: true, waPrimary: true, roles: SALES, keywords: 'oportunidades negócios vendas' },
  { id: 'crm-tasks', href: '/crm/tasks', label: 'Tarefas', icon: 'tasks', section: 'operacao', badge: 'tasks', owner: 'crm', ready: true, waPrimary: true, keywords: 'lembretes follow-up agenda' },
  { id: 'crm-support', href: '/crm/support', label: 'Suporte', waLabel: 'Atendimentos', icon: 'support', section: 'operacao', badge: 'tickets', owner: 'crm', ready: false, keywords: 'tickets chamados sla' },

  { id: 'crm-knowledge', href: '/crm/knowledge', label: 'Conhecimento', waLabel: 'Base de conhecimento', icon: 'knowledge', section: 'crescimento', owner: 'crm', ready: false, keywords: 'artigos respostas prontas' },
  { id: 'crm-ai', href: '/crm/ai', label: 'IA', waLabel: 'Atendimento IA', icon: 'ai', section: 'crescimento', owner: 'crm', ready: false, waPrimary: true, roles: MANAGERS, keywords: 'inteligência assistente' },
  { id: 'crm-automations', href: '/crm/automations', label: 'Automações de vendas', waLabel: 'Automações', icon: 'automations', section: 'crescimento', owner: 'crm', ready: false, roles: MANAGERS, keywords: 'fluxos sla regras' },
  { id: 'crm-analytics', href: '/crm/analytics', label: 'Analytics', waLabel: 'Relatórios', icon: 'analytics', section: 'crescimento', owner: 'crm', ready: false, roles: MANAGERS, keywords: 'métricas relatórios desempenho' },

  // One-to-many lives in the ERP: the CRM links, never re-implements (no mass send in screens/crm).
  { id: 'erp-campaigns', href: '/erp/crm', label: 'Campanhas e momentos', waLabel: 'Campanhas', icon: 'campaigns', section: 'plataforma', owner: 'erp', ready: true, roles: MANAGERS, keywords: 'erp disparos reativação' },
  { id: 'erp-customers', href: '/erp/customers', label: 'Cadastro de clientes', icon: 'segments', section: 'plataforma', owner: 'erp', ready: true, keywords: 'erp cadastro mestre' },
  { id: 'erp-channels', href: '/erp/apps', label: 'Canais e integrações', icon: 'channels', section: 'plataforma', owner: 'erp', ready: true, roles: MANAGERS, keywords: 'whatsapp instagram conectar' },
  { id: 'crm-settings', href: '/crm/settings', label: 'Preferências do CRM', waLabel: 'Configurações', icon: 'settings', section: 'plataforma', owner: 'crm', ready: true, keywords: 'experiência whatsapp padrão notificações' },
]

export const CRM_SECTION_TITLE: Record<CrmNavSection, { matriz: string; whatsapp: string }> = {
  operacao: { matriz: 'Relacionamento', whatsapp: 'Atendimento' },
  crescimento: { matriz: 'Crescimento', whatsapp: 'Crescimento' },
  plataforma: { matriz: 'No ERP e conta', whatsapp: 'Mais' },
}

export function crmNavLabel(item: Pick<CrmNavItem, 'label' | 'waLabel'>, experience: CrmExperience): string {
  return experience === 'whatsapp' && item.waLabel ? item.waLabel : item.label
}

export function canSeeNavItem(item: CrmNavItem, role: CrmRole): boolean {
  return item.ready && (!item.roles || item.roles.includes(role))
}

/** Items the person sees, in catalog order. Identical set in both experiences. */
export function visibleNav(role: CrmRole): CrmNavItem[] {
  return CRM_NAV.filter((i) => canSeeNavItem(i, role))
}

/** WhatsApp rail: primary items first, the rest under "Mais". Matriz uses the full grouped menu. */
export function railSplit(role: CrmRole): { primary: CrmNavItem[]; more: CrmNavItem[] } {
  const items = visibleNav(role)
  return { primary: items.filter((i) => i.waPrimary && i.owner === 'crm'), more: items.filter((i) => !(i.waPrimary && i.owner === 'crm')) }
}

/** Mobile bottom nav: up to 4 destinations (+ Menu). WhatsApp leads with conversation items. */
export function bottomNavItems(role: CrmRole, experience: CrmExperience): CrmNavItem[] {
  const items = visibleNav(role).filter((i) => i.owner === 'crm' && i.id !== 'crm-settings')
  const ordered = experience === 'whatsapp' ? [...items.filter((i) => i.waPrimary), ...items.filter((i) => !i.waPrimary)] : items
  return ordered.slice(0, 4)
}

/** Home of the experience, only if built and visible for the role; otherwise the Painel. */
export function crmHome(experience: CrmExperience, role: CrmRole): string {
  const preferred = CRM_EXPERIENCE_META[experience].home
  const item = CRM_NAV.find((i) => i.href === preferred)
  return item && canSeeNavItem(item, role) ? preferred : '/crm'
}

export function isCrmNavActive(item: Pick<CrmNavItem, 'href' | 'exact'>, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
}
