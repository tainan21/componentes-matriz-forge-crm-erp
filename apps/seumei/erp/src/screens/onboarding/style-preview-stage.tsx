'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Boxes, Contact, LayoutDashboard, ShoppingCart, Store, Wallet } from 'lucide-react'
import { cn } from '@matriz/react-utils'
import { DESIGN_SYSTEMS, designSystemForTheme, swatchFor } from '@matriz/themes'
import type { Draft } from './draft'
import { StorefrontFacade } from './storefront-facade'
import { CrmScene, DashboardScene, FinanceScene, SalesScene, StockScene } from './preview-scenes'

type View = 'dashboard' | 'crm' | 'sales' | 'stock' | 'finance' | 'store'

const VIEWS: { value: View; label: string; icon: typeof Store }[] = [
  { value: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { value: 'crm', label: 'CRM', icon: Contact },
  { value: 'sales', label: 'Vendas', icon: ShoppingCart },
  { value: 'stock', label: 'Estoque', icon: Boxes },
  { value: 'finance', label: 'Financeiro', icon: Wallet },
  { value: 'store', label: 'Loja', icon: Store },
]

/**
 * Style step stage: sample screens of the final ERP to compare design systems. When maximized it
 * also shows a quick design-system strip so the user can keep choosing without restoring the form.
 */
export function StylePreviewStage({
  draft,
  compact,
  maximized,
  onPickTheme,
}: {
  draft: Draft
  compact: boolean
  maximized?: boolean
  onPickTheme?: (theme: string) => void
}) {
  const [view, setView] = useState<View>('dashboard')
  const reduce = useReducedMotion()

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div
        role="radiogroup"
        aria-label="Tela de exemplo"
        className="mz-glow relative flex max-w-full gap-1 overflow-x-auto rounded-full border border-transparent bg-card p-1 [scrollbar-width:none]"
        data-glow="trace"
      >
        {VIEWS.map(({ value, label, icon: Icon }) => {
          const on = view === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setView(value)}
              className={cn(
                'relative flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {on && <motion.span layoutId="style-stage-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ duration: reduce ? 0 : 0.3 }} />}
              <Icon className="relative size-3.5" aria-hidden="true" />
              <span className="relative">{label}</span>
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.3 }}
          className="w-full"
        >
          {view === 'dashboard' && <DashboardScene name={draft.name} />}
          {view === 'crm' && <CrmScene />}
          {view === 'sales' && <SalesScene />}
          {view === 'stock' && <StockScene />}
          {view === 'finance' && <FinanceScene />}
          {view === 'store' && <StorefrontFacade draft={draft} compact={compact} />}
        </motion.div>
      </AnimatePresence>

      {maximized && onPickTheme && <QuickSystemStrip theme={draft.theme} onPick={onPickTheme} />}
    </div>
  )
}

function QuickSystemStrip({ theme, onPick }: { theme: string; onPick: (theme: string) => void }) {
  const current = designSystemForTheme(theme)?.id
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      role="radiogroup"
      aria-label="Design system"
      className="flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-border bg-card/90 p-2 shadow-lg backdrop-blur [scrollbar-width:thin]"
    >
      {DESIGN_SYSTEMS.map((ds) => {
        const on = current === ds.id
        const sw = swatchFor(ds.theme, 'light')
        return (
          <button
            key={ds.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(ds.theme)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'mz-glow border-transparent' : 'border-border hover:border-primary/50',
            )}
            data-glow={on ? 'aurora' : undefined}
          >
            <span className="flex h-4 overflow-hidden rounded-full border border-border" aria-hidden="true">
              <span className="w-2.5" style={{ background: sw.background }} />
              <span className="w-2.5" style={{ background: sw.accent }} />
              <span className="w-2.5" style={{ background: sw.foreground }} />
            </span>
            <span data-grammar-scope={ds.grammar} className="font-display">{ds.label}</span>
          </button>
        )
      })}
    </motion.div>
  )
}
