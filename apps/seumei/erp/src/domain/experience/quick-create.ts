import type { CrmRole } from '@/domain/crm/experience'
import type { Capability, ResolvedExperience } from './capabilities'

/**
 * One "+ Criar" for the whole suite. Each entry belongs to the app that OWNS the entity (section 1
 * of the absorption doc); the other app only links to it. Pure data: both shells render the same
 * list, so creating a deal from the ERP or a product from the CRM goes through the same door.
 */
export type QuickCreateIcon = 'sale' | 'product' | 'expense' | 'purchase' | 'deal' | 'task'

export interface QuickCreateEntry {
  id: string
  label: string
  href: string
  app: 'erp' | 'crm'
  icon: QuickCreateIcon
  /** ERP capability needed (resolver). */
  requires?: Capability
  /** CRM roles allowed. Missing = every role. */
  roles?: readonly CrmRole[]
  keywords?: string
}

export const QUICK_CREATE: readonly QuickCreateEntry[] = [
  { id: 'erp.sale', label: 'Nova venda', href: '/erp/orders/new', app: 'erp', icon: 'sale', requires: 'sales.pos', keywords: 'pdv balcão vender' },
  { id: 'erp.product', label: 'Produto', href: '/erp/products/new', app: 'erp', icon: 'product', requires: 'catalog.products', keywords: 'catálogo item' },
  { id: 'erp.purchase', label: 'Compra', href: '/erp/purchases?nova=1', app: 'erp', icon: 'purchase', requires: 'stock.purchasing', keywords: 'fornecedor pedido de compra' },
  { id: 'erp.expense', label: 'Despesa', href: '/erp/finance?novo=despesa', app: 'erp', icon: 'expense', requires: 'finance.entries', keywords: 'financeiro conta pagar' },
  { id: 'crm.deal', label: 'Oportunidade', href: '/crm/pipeline?novo=1', app: 'crm', icon: 'deal', roles: ['vendedor', 'gestor'], keywords: 'negócio funil venda' },
  { id: 'crm.task', label: 'Tarefa', href: '/crm/tasks?nova=1', app: 'crm', icon: 'task', keywords: 'lembrete follow-up' },
]

export interface QuickCreateContext {
  experience: Pick<ResolvedExperience, 'has'>
  crmInstalled: boolean
  crmRole: CrmRole
}

export function quickCreateEntries({ experience, crmInstalled, crmRole }: QuickCreateContext): QuickCreateEntry[] {
  return QUICK_CREATE.filter((e) => {
    if (e.app === 'crm') return crmInstalled && (!e.roles || e.roles.includes(crmRole))
    return !e.requires || experience.has(e.requires)
  })
}
