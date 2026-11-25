/**
 * Multi-company is not live yet: one account, one company. The switcher already ships so the
 * UX is settled; entries flagged `preview` illustrate units and other businesses and never
 * change the session. When Caju exposes memberships, `listWorkspaces` becomes that query.
 */

export type WorkspaceKind = 'company' | 'unit'

export interface Workspace {
  id: string
  name: string
  kind: WorkspaceKind
  /** Short context line: plan for companies, address for units. */
  detail: string
  role: string
  initials: string
  logoUrl: string | null
  current: boolean
  preview: boolean
  /** Unread items waiting there — gives a reason to switch. */
  pending: number
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

export function listWorkspaces(current: { id: string; name: string; logoUrl: string | null; plan: string; role: string; city: string | null }): Workspace[] {
  const short = current.name.split(/\s+[&e-]\s+|\s+—\s+/)[0] ?? current.name
  return [
    { id: current.id, name: current.name, kind: 'company', detail: `Plano ${current.plan}`, role: current.role, initials: initialsOf(current.name), logoUrl: current.logoUrl, current: true, preview: false, pending: 0 },
    { id: 'preview-unit-2', name: `${short} — Unidade 2`, kind: 'unit', detail: current.city ? `Filial · ${current.city}` : 'Filial', role: current.role, initials: `${initialsOf(short).slice(0, 1)}2`, logoUrl: current.logoUrl, current: false, preview: true, pending: 4 },
    { id: 'preview-other', name: 'Ateliê da Rua 7', kind: 'company', detail: 'Plano Grátis', role: 'Gerente', initials: 'AR', logoUrl: null, current: false, preview: true, pending: 1 },
  ]
}
