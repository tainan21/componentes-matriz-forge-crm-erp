/**
 * SeuMei applications as seen from the ERP. ERP and CRM are separate products; the ERP's
 * internal relationship area (/erp/crm) is NOT the CRM application.
 *
 * The CRM destination only comes from configuration (NEXT_PUBLIC_SEUMEI_CRM_URL) and must be
 * a valid https URL (or localhost in development). Without it, the app is "not connected" —
 * we never guess a domain. No session is shared: opening the CRM asks it to authenticate.
 */

export type AppId = 'erp' | 'crm' | 'hub' | 'matrizlib'
export type AppStatus = 'current' | 'available' | 'not_enabled' | 'no_permission' | 'not_connected'

export interface AppEntry {
  appId: AppId
  label: string
  description: string
  status: AppStatus
  statusHint?: string
  destination: string | null
}

export function validateAppUrl(raw: string | undefined | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null
    return u.toString()
  } catch {
    return null
  }
}

export interface AppContext {
  /** Company id passed along so the CRM can pick the same tenant after its own login. */
  companyId: string
  crmUrl: string | null
  crmConnected: boolean
  canUseCrm: boolean
}

export function resolveApps(ctx: AppContext): AppEntry[] {
  const url = validateAppUrl(ctx.crmUrl)
  let crm: AppEntry
  if (!ctx.canUseCrm) crm = { appId: 'crm', label: 'SeuMei CRM', description: 'Relacionamento e vendas consultivas', status: 'no_permission', statusHint: 'Seu papel não inclui clientes.', destination: null }
  else if (!ctx.crmConnected) crm = { appId: 'crm', label: 'SeuMei CRM', description: 'Relacionamento e vendas consultivas', status: 'not_connected', statusHint: 'Conecte em Configurações → Integrações.', destination: null }
  else if (!url) crm = { appId: 'crm', label: 'SeuMei CRM', description: 'Relacionamento e vendas consultivas', status: 'not_connected', statusHint: 'Endereço do CRM ainda não configurado.', destination: null }
  else {
    const dest = new URL(url)
    dest.searchParams.set('company', ctx.companyId)
    crm = { appId: 'crm', label: 'SeuMei CRM', description: 'Abre em nova aba e pede login próprio', status: 'available', destination: dest.toString() }
  }
  return [
    { appId: 'erp', label: 'SeuMei ERP', description: 'Operação, estoque e financeiro', status: 'current', destination: null },
    crm,
    { appId: 'hub', label: 'Hub SeuMei', description: 'Conta, plano e cobrança', status: 'not_enabled', statusHint: 'Disponível quando a conta SeuMei for integrada.', destination: null },
    { appId: 'matrizlib', label: 'MatrizLib', description: 'Componentes, temas e blocos do ecossistema', status: 'available', destination: '/matrizlib' },
  ]
}
