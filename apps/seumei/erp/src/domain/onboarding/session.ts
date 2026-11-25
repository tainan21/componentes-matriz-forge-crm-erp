import 'server-only'
import { cookies } from 'next/headers'
import type { CompanyContext } from './service'
import { restoreSnapshot } from './snapshot-cookie'

const COOKIE = 'seumei_company'

/**
 * Company scoping comes ONLY from the server session, never from client input.
 * Prototype: an httpOnly cookie identifies a sandbox company. In SeuMei this is
 * replaced by the authenticated User → Company membership lookup.
 */
export async function getCompanyContext(): Promise<CompanyContext> {
  const jar = await cookies()
  const companyId = jar.get(COOKIE)?.value
  if (!companyId || !/^cmp_[a-z0-9-]{8,}$/.test(companyId)) {
    throw new Error('Sessão de empresa ausente.')
  }
  await restoreSnapshot(companyId)
  return { tenantId: `tnt_${companyId.slice(4)}`, companyId }
}

export async function clearCompanySession() {
  const jar = await cookies()
  jar.delete(COOKIE)
}
