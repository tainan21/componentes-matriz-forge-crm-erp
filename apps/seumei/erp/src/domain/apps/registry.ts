import type { InstallableAppId } from '@/domain/onboarding/contracts'
import { APP_CATALOG, APP_ORDER } from './installed'

/**
 * SeuMei applications as seen from the apps menu. Reads the installed composition
 * (`setup.apps`): an app that is not installed never shows up, not even disabled.
 *
 *  - ERP is the current app and is always installed.
 *  - CRM lives in the same deployment at `/crm` (works in the v0 preview). When
 *    NEXT_PUBLIC_SEUMEI_CRM_URL is a valid https URL (or localhost in dev), the menu opens that
 *    external CRM instead, passing the company id. We never guess a domain.
 *  - MatrizLib is the visual library at `/matrizlib`.
 *  - The Hub (account/plan) is out of scope and is not listed.
 */

export type AppId = InstallableAppId
export type AppStatus = 'current' | 'available' | 'no_permission'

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
  companyId: string
  /** App rendering the menu (each SeuMei app shows itself as "Você está aqui"). Defaults to the ERP. */
  current?: AppId
  /** Installed apps (already normalized: contains `erp`). */
  installed: readonly InstallableAppId[]
  /** Optional external CRM deployment. Invalid or missing = the in-app `/crm`. */
  crmUrl: string | null
  canUseCrm: boolean
}

export const APP_SHORT_DESCRIPTION: Record<AppId, string> = {
  erp: 'Operação, estoque e financeiro',
  crm: 'Funil, tarefas e conversas',
  matrizlib: 'Componentes, temas e blocos',
}

export function crmDestination(ctx: Pick<AppContext, 'companyId' | 'crmUrl'>): string {
  const external = validateAppUrl(ctx.crmUrl)
  if (!external) return APP_CATALOG.crm.href
  const dest = new URL(external)
  dest.searchParams.set('company', ctx.companyId)
  return dest.toString()
}

export function resolveApps(ctx: AppContext): AppEntry[] {
  const current = ctx.current ?? 'erp'
  return APP_ORDER.filter((id) => ctx.installed.includes(id)).map<AppEntry>((id) => {
    const base = { appId: id, label: APP_CATALOG[id].name, description: APP_SHORT_DESCRIPTION[id] }
    if (id === current) return { ...base, status: 'current', destination: null }
    if (id === 'erp') return { ...base, status: 'available', destination: APP_CATALOG.erp.href }
    if (id === 'crm') {
      if (!ctx.canUseCrm) return { ...base, status: 'no_permission', statusHint: 'Seu papel não inclui clientes.', destination: null }
      return { ...base, status: 'available', destination: crmDestination(ctx) }
    }
    return { ...base, status: 'available', destination: APP_CATALOG[id].href }
  })
}
