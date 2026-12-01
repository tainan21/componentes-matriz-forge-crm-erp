'use client'

import { CRM_NAV } from '@/domain/crm/experience'
import type { RouteCandidate } from '@/domain/navigation/not-found'
import { ALL_NAV_ENTRIES } from '@/screens/erp/shell/nav'
import { SmartNotFound } from './smart-not-found'

const EXTRA_ERP: RouteCandidate[] = [
  { href: '/erp/apps', label: 'Aplicativos', group: 'Sistema', keywords: 'apps launcher' },
  { href: '/erp/links', label: 'Links da bio', group: 'Aplicativos', keywords: 'encurtador bitly bio instagram' },
  { href: '/erp/telemetry', label: 'Telemetria', group: 'Gerir', keywords: 'acessos visitas origem utm' },
  { href: '/erp/work-orders', label: 'Ordens de serviço', group: 'Atender', keywords: 'os conserto assistência' },
  { href: '/erp/finance/dre', label: 'DRE simplificado', group: 'Gerir', keywords: 'resultado lucro demonstrativo' },
  { href: '/erp/markup', label: 'Markup', group: 'Produzir', keywords: 'preço de venda margem multiplicador' },
  { href: '/erp/members', label: 'Membros', group: 'Sistema', keywords: 'equipe convidar papéis permissões' },
  { href: '/erp/settings/billing', label: 'Plano e cobrança', group: 'Sistema', keywords: 'stripe assinatura pagamento' },
]

const ERP_CANDIDATES: RouteCandidate[] = [
  ...ALL_NAV_ENTRIES.map((e) => ({ href: e.href, label: e.label, group: e.group, keywords: e.keywords })),
  ...EXTRA_ERP,
]

const CRM_CANDIDATES: RouteCandidate[] = [
  ...CRM_NAV.filter((n) => n.ready).map((n) => ({ href: n.href, label: n.label, group: 'CRM', keywords: n.keywords })),
  { href: '/crm/telemetry', label: 'Telemetria', group: 'CRM', keywords: 'acessos chat origem utm' },
]

const SITE_CANDIDATES: RouteCandidate[] = [
  { href: '/erp', label: 'ERP', group: 'SeuMei', keywords: 'sistema gestão' },
  { href: '/crm', label: 'CRM', group: 'SeuMei', keywords: 'clientes funil' },
  { href: '/entrar', label: 'Entrar', group: 'Conta', keywords: 'login acesso código' },
  { href: '/onboarding', label: 'Começar', group: 'Conta', keywords: 'cadastro onboarding' },
  ...ERP_CANDIDATES.slice(0, 24),
]

export const ErpNotFound = () => <SmartNotFound app="ERP" home="/erp" candidates={ERP_CANDIDATES} />
export const CrmNotFound = () => <SmartNotFound app="CRM" home="/crm" candidates={CRM_CANDIDATES} />
export const SiteNotFound = () => <SmartNotFound app="SeuMei" home="/" candidates={SITE_CANDIDATES} />
