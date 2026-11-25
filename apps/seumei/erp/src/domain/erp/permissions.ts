import type { Capability as AreaCapability, ResolvedExperience } from '@/domain/experience/capabilities'
import type { Capability, Member, RoleId } from '@/mocks/types'

/**
 * Member permissions. A permission says what a PERSON may do; it never turns an area on.
 * Each permission declares the area (experience capability) it acts on, so the team matrix
 * only shows rows for areas the company actually uses. `requires: null` = always relevant.
 */
export const CAPABILITIES: { id: Capability; label: string; group: string; requires: AreaCapability | null }[] = [
  { id: 'workspace.read', label: 'Ver o ERP', group: 'Base', requires: null },
  { id: 'orders.manage', label: 'Vender e gerir pedidos', group: 'Vender', requires: 'sales.orders' },
  { id: 'agenda.manage', label: 'Marcar e gerir atendimentos', group: 'Atender', requires: 'services.appointments' },
  { id: 'delivery.manage', label: 'Despachar entregas', group: 'Vender', requires: 'fulfillment.delivery' },
  { id: 'dining.manage', label: 'Mesas, reservas e fila', group: 'Vender', requires: 'dining.tables' },
  { id: 'catalog.manage', label: 'Editar produtos e preços', group: 'Produzir', requires: 'catalog.products' },
  { id: 'stock.manage', label: 'Movimentar estoque', group: 'Abastecer', requires: 'stock.inventory' },
  { id: 'purchases.manage', label: 'Criar e receber compras', group: 'Abastecer', requires: 'stock.purchasing' },
  { id: 'customers.manage', label: 'Clientes e CRM', group: 'Relacionar', requires: 'crm.relationships' },
  { id: 'finance.read', label: 'Ver financeiro', group: 'Gestão', requires: 'finance.entries' },
  { id: 'finance.manage', label: 'Lançar no financeiro', group: 'Gestão', requires: 'finance.entries' },
  { id: 'store.manage', label: 'Configurar a loja', group: 'Gestão', requires: 'storefront.online' },
  { id: 'devices.manage', label: 'Dispositivos e integrações', group: 'Gestão', requires: null },
  { id: 'team.manage', label: 'Convidar e gerir equipe', group: 'Gestão', requires: null },
  { id: 'settings.manage', label: 'Configurações da empresa', group: 'Gestão', requires: null },
]

export const ROLE_CAPABILITIES: Record<RoleId, Capability[]> = {
  owner: CAPABILITIES.map((c) => c.id),
  manager: ['workspace.read', 'orders.manage', 'agenda.manage', 'delivery.manage', 'dining.manage', 'catalog.manage', 'stock.manage', 'purchases.manage', 'customers.manage', 'finance.read', 'finance.manage', 'store.manage', 'devices.manage'],
  cashier: ['workspace.read', 'orders.manage', 'customers.manage', 'delivery.manage'],
  kitchen: ['workspace.read', 'orders.manage'],
  stock: ['workspace.read', 'stock.manage', 'purchases.manage'],
  attendant: ['workspace.read', 'orders.manage', 'customers.manage', 'agenda.manage', 'dining.manage'],
}

/** Roles that only make sense with a given area (e.g. Cozinha needs the KDS). */
export const ROLE_REQUIRES: Partial<Record<RoleId, AreaCapability>> = {
  kitchen: 'food.kitchen',
  stock: 'stock.inventory',
}

export function capabilitiesOf(m: Pick<Member, 'role' | 'extraCapabilities'>): Set<Capability> {
  return new Set([...ROLE_CAPABILITIES[m.role], ...m.extraCapabilities])
}

/** Permission rows relevant to the company's current configuration. */
export function visiblePermissions(x: Pick<ResolvedExperience, 'has'>) {
  return CAPABILITIES.filter((c) => c.requires === null || x.has(c.requires))
}

/** Roles that can be assigned now. A member already holding a hidden role keeps it (shown as such). */
export function assignableRoles(roles: RoleId[], x: Pick<ResolvedExperience, 'has'>) {
  return roles.filter((r) => {
    const req = ROLE_REQUIRES[r]
    return !req || x.has(req)
  })
}

/** The last active owner can never be demoted, suspended or removed. */
export function isLastOwner(members: Member[], id: string) {
  const owners = members.filter((m) => m.role === 'owner' && m.status === 'active')
  return owners.length === 1 && owners[0].id === id
}
