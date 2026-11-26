'use client'

import { ArrowLeftRight, Handshake, MessageCircle, Moon, Palette, Settings, User } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { CRM_EXPERIENCE_META, canSeeNavItem, CRM_NAV } from '@/domain/crm/experience'
import { STAGE_META } from '@/domain/crm/contracts'
import { money } from '@/formatters'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useErp } from '@/mocks/store'
import { useAppearance } from '@/screens/suite/appearance'
import { useSuiteCommands } from '@/screens/suite/command-sources'
import { useCrmIdentity } from '@/screens/suite/crm-identity'
import { CommandPalette, type CommandItem } from '@matriz/blocks'

/** ⌘K inside the CRM: the same palette block and the same suite provider as the ERP's. */
export function CrmCommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const state = useErp()
  const crm = useCrmMaybe()
  const identity = useCrmIdentity()
  const { quickMode } = useAppearance()
  const suite = useSuiteCommands('crm')
  const go = (href: string) => () => router.push(href)

  if (!open) return <CommandPalette open={false} onOpenChange={onOpenChange} items={[]} />

  const other = identity.experience === 'whatsapp' ? 'matriz' : 'whatsapp'
  const pipelineVisible = canSeeNavItem(CRM_NAV.find((i) => i.id === 'crm-pipeline')!, identity.role)

  const actions: CommandItem[] = [
    { id: 'crm-switch', label: `Usar a experiência ${CRM_EXPERIENCE_META[other].name}`, group: 'Ações', hint: 'Só para você', icon: other === 'whatsapp' ? <MessageCircle aria-hidden="true" /> : <Handshake aria-hidden="true" />, keywords: 'experiência whatsapp padrão matriz trocar', onRun: () => identity.setExperience(other) },
    { id: 'crm-prefs', label: 'Preferências do CRM', group: 'Ações', icon: <Settings aria-hidden="true" />, onRun: go('/crm/settings') },
    ...(quickMode.target ? [{ id: 'crm-mode', label: quickMode.next === 'dark' ? 'Usar modo escuro' : quickMode.next === 'light' ? 'Usar modo claro' : 'Seguir o modo do sistema', group: 'Ações', icon: <Moon aria-hidden="true" />, keywords: 'dark light modo tema', onRun: quickMode.run }] : []),
    { id: 'crm-appearance', label: 'Aparência (no ERP)', group: 'Ações', icon: <Palette aria-hidden="true" />, keywords: 'tema cores design system', onRun: go('/erp/settings/appearance') },
    { id: 'crm-erp', label: 'Ir para o ERP', group: 'Ações', icon: <ArrowLeftRight aria-hidden="true" />, onRun: go('/erp') },
  ]

  const customers: CommandItem[] = state.customers.map((c) => ({ id: `crm-cus-${c.id}`, label: c.name, group: 'Clientes', hint: c.phone ?? c.email ?? '', keywords: `${c.phone ?? ''} ${c.email ?? ''}`, icon: <User aria-hidden="true" />, onRun: go(`/crm/customers/${c.id}`) }))

  const deals: CommandItem[] =
    !crm || !pipelineVisible
      ? []
      : crm.deals.slice(0, 40).map((d) => ({
          id: `crm-deal-${d.id}`,
          label: d.title,
          group: 'Oportunidades',
          hint: `${STAGE_META[d.stage].label} · ${money(d.valueCents)}`,
          icon: <Handshake aria-hidden="true" />,
          onRun: go(d.customerId ? `/crm/customers/${d.customerId}` : '/crm/pipeline'),
        }))

  return <CommandPalette open={open} onOpenChange={onOpenChange} items={[...actions, ...suite, ...customers, ...deals]} />
}
