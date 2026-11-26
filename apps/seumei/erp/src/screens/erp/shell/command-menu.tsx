'use client'

import { Boxes, Compass, FileText, Keyboard, Moon, Package, Palette, Plus, Receipt, SlidersHorizontal, Sparkles, Truck, User, Wallet } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'
import { money } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import { CommandPalette, type CommandItem } from '@matriz/blocks'
import { useAssistant } from '@/screens/erp/ai/assistant-context'
import { useAppearance } from '@/screens/suite/appearance'
import { useSuiteCommands } from '@/screens/suite/command-sources'
import { useExperience } from '@/screens/suite/experience'
import { ALL_NAV_ENTRIES, isEntryAvailable } from './nav'

/** ⌘K: pages, actions and records (orders, products, customers, ingredients, suppliers). */
export function CommandMenu({ open, onOpenChange, onShortcuts }: { open: boolean; onOpenChange: (o: boolean) => void; onShortcuts: () => void }) {
  const router = useRouter()
  const state = useErp()
  const { snapshot, experience, home, startTour } = useExperience()
  const { quickMode } = useAppearance()
  const assistant = useAssistant()
  const go = (href: string) => () => router.push(href)
  // The CRM provider (its pages and "+ Criar" entries). ERP creates already live in "Ações".
  const suite = useSuiteCommands('erp').filter((c) => !c.id.startsWith('create-erp.'))

  const items = useMemo<CommandItem[]>(() => {
    if (!open) return []
    const d = derive(state)
    const pages: CommandItem[] = ALL_NAV_ENTRIES.filter((e) => isEntryAvailable(e, experience) && !(e.id === 'start' && home.retired)).map((e) => ({
      id: `page-${e.id}`,
      label: e.label,
      group: 'Ir para',
      hint: e.group,
      keywords: e.keywords,
      icon: e.icon,
      onRun: go(e.href),
    }))
    const actions: CommandItem[] = [
      ...(experience.has('sales.pos') ? [{ id: 'a-sale', label: 'Nova venda no balcão', group: 'Ações', icon: <Plus aria-hidden="true" />, keywords: 'pdv pos vender', shortcut: 'N', onRun: go('/erp/orders/new') }] : []),
      ...(experience.has('catalog.products') ? [{ id: 'a-product', label: `Cadastrar ${experience.vocabulary.item}`, group: 'Ações', icon: <Package aria-hidden="true" />, onRun: go('/erp/products/new') }] : []),
      ...(experience.has('stock.purchasing') ? [{ id: 'a-purchase', label: 'Planejar compra', group: 'Ações', icon: <Truck aria-hidden="true" />, onRun: go('/erp/purchases?nova=1') }] : []),
      ...(experience.has('finance.entries') ? [{ id: 'a-expense', label: 'Lançar despesa', group: 'Ações', icon: <Wallet aria-hidden="true" />, onRun: go('/erp/finance?novo=despesa') }] : []),
      { id: 'a-ai', label: 'Perguntar ao assistente', group: 'Ações', icon: <Sparkles aria-hidden="true" />, keywords: 'ia ai inteligência assistente pergunta chat', shortcut: '⌘J', onRun: () => assistant.open() },
      { id: 'a-dash', label: 'Personalizar dashboard', group: 'Ações', icon: <SlidersHorizontal aria-hidden="true" />, onRun: go('/erp/dashboard?personalizar=1') },
      ...(quickMode.target ? [{ id: 'a-theme', label: quickMode.next === 'dark' ? 'Usar modo escuro' : quickMode.next === 'light' ? 'Usar modo claro' : 'Seguir o modo do sistema', group: 'Ações', icon: <Moon aria-hidden="true" />, keywords: 'dark light modo tema', onRun: quickMode.run }] : []),
      { id: 'a-appearance', label: 'Aparência e temas do ERP', group: 'Ações', icon: <Palette aria-hidden="true" />, keywords: 'tema cores design system', onRun: go('/erp/settings/appearance') },
      { id: 'a-tour', label: 'Rever o tour', group: 'Ações', icon: <Compass aria-hidden="true" />, onRun: startTour },
      { id: 'a-keys', label: 'Atalhos de teclado', group: 'Ações', icon: <Keyboard aria-hidden="true" />, shortcut: '?', onRun: onShortcuts },
    ]
    const orders: CommandItem[] = !experience.has('sales.orders') ? [] : state.orders.slice(0, 40).map((o) => ({
      id: o.id,
      label: `Pedido #${o.number}`,
      group: 'Pedidos',
      hint: `${o.customerName ?? d.customerById.get(o.customerId ?? '')?.name ?? 'Balcão'} · ${money(d.orderTotal.get(o.id) ?? 0)}`,
      keywords: `${o.number}`,
      icon: <Receipt aria-hidden="true" />,
      onRun: go(`/erp/orders/${o.id}`),
    }))
    const products: CommandItem[] = !experience.has('catalog.products') ? [] : state.products.map((p) => ({ id: p.id, label: p.name, group: 'Catálogo', hint: p.variants.map((v) => v.sku).join(' '), keywords: p.tags.join(' '), icon: <Package aria-hidden="true" />, onRun: go(`/erp/products/${p.id}`) }))
    const customers: CommandItem[] = !experience.has('crm.relationships') ? [] : d.customers.map((c) => ({ id: c.id, label: c.name, group: 'Clientes', hint: c.phone ?? c.email ?? '', keywords: `${c.phone ?? ''} ${c.email ?? ''}`, icon: <User aria-hidden="true" />, onRun: go(`/erp/customers/${c.id}`) }))
    const ingredients: CommandItem[] = !experience.has('stock.inventory') ? [] : d.ingredients.map((i) => ({ id: i.id, label: i.name, group: experience.has('stock.ingredients') ? 'Ingredientes' : 'Itens de estoque', hint: i.code ?? '', icon: <Boxes aria-hidden="true" />, onRun: go(`/erp/stock/${i.id}`) }))
    const suppliers: CommandItem[] = !experience.has('stock.purchasing') ? [] : state.suppliers.map((s) => ({ id: s.id, label: s.name, group: 'Fornecedores', hint: s.contactName, icon: <Truck aria-hidden="true" />, onRun: go(`/erp/suppliers/${s.id}`) }))
    const finance: CommandItem[] = !experience.has('finance.entries') ? [] : state.finance.slice(0, 20).map((f) => ({ id: f.id, label: f.description, group: 'Financeiro', hint: money(f.amountCents), icon: <FileText aria-hidden="true" />, onRun: go(`/erp/finance/${f.id}`) }))
    return [...actions, ...pages, ...orders, ...products, ...customers, ...ingredients, ...suppliers, ...finance]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, state, snapshot, experience, home.retired, quickMode.next, quickMode.target, assistant])

  return <CommandPalette open={open} onOpenChange={onOpenChange} items={open ? [...items, ...suite] : items} />
}
