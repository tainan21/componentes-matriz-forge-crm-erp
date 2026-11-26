'use client'

import { CalendarPlus, Handshake, Package, Plus, Receipt, Truck, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { type QuickCreateEntry, type QuickCreateIcon, quickCreateEntries } from '@/domain/experience/quick-create'
import { Popover } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { useCrmIdentity } from './crm-identity'
import { useExperience } from './experience'

export const QUICK_CREATE_ICON: Record<QuickCreateIcon, ReactNode> = {
  sale: <Receipt aria-hidden="true" />,
  product: <Package aria-hidden="true" />,
  purchase: <Truck aria-hidden="true" />,
  expense: <Wallet aria-hidden="true" />,
  deal: <Handshake aria-hidden="true" />,
  task: <CalendarPlus aria-hidden="true" />,
}

const APP_LABEL: Record<QuickCreateEntry['app'], string> = { erp: 'No ERP', crm: 'No CRM' }

/** Entries the current member can create, the same list for both apps. */
export function useQuickCreateEntries(): QuickCreateEntry[] {
  const { experience } = useExperience()
  const crm = useCrmIdentity()
  return quickCreateEntries({ experience, crmInstalled: crm.installed, crmRole: crm.role })
}

/** The single "+ Criar" of the suite. `current` puts the app you are in first. */
export function QuickCreateMenu({ current, variant = 'primary', className }: { current: 'erp' | 'crm'; variant?: 'primary' | 'outline'; className?: string }) {
  const entries = useQuickCreateEntries()
  if (entries.length === 0) return null
  const order: QuickCreateEntry['app'][] = current === 'crm' ? ['crm', 'erp'] : ['erp', 'crm']
  const groups = order.map((app) => ({ app, items: entries.filter((e) => e.app === app) })).filter((g) => g.items.length > 0)
  return (
    <Popover
      label="Criar"
      panelClassName="w-60 p-1.5"
      className={className}
      trigger={(p) => (
        <Button variant={variant} size="sm" icon={<Plus aria-hidden="true" />} onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-haspopup="menu">
          Criar
        </Button>
      )}
    >
      {(close) => (
        <div className="flex flex-col gap-1">
          {groups.map((g) => (
            <div key={g.app} className="flex flex-col">
              <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{APP_LABEL[g.app]}</p>
              {g.items.map((e) => (
                <MzLink
                  key={e.id}
                  href={e.href}
                  onClick={close}
                  className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
                >
                  {QUICK_CREATE_ICON[e.icon]}
                  {e.label}
                </MzLink>
              ))}
            </div>
          ))}
        </div>
      )}
    </Popover>
  )
}
