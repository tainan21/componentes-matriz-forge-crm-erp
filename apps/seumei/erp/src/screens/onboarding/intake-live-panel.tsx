'use client'

import { BookOpen, ChefHat, type LucideIcon, Package, Receipt, Sparkles, Store, Users, Wallet } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import type { Archetype } from '@/domain/archetype/archetype'
import type { ModuleKey } from '@/domain/onboarding/contracts'
import { BUSINESS_TYPES, MODULES, NICHES } from '@/domain/onboarding/copy'
import { MODULE_ORDER } from '@/domain/onboarding/domain'
import { integrationById } from '@/domain/onboarding/integrations'
import { cn } from '@matriz/react-utils'
import type { IntakeAnswers } from './intake'

export const MODULE_ICON: Record<ModuleKey, LucideIcon> = {
  catalog: BookOpen,
  orders: Receipt,
  stock: Package,
  restaurant: ChefHat,
  customers: Users,
  finance: Wallet,
  store: Store,
}

/**
 * Signature element of the intake: the system assembles itself as the person answers.
 * Priority modules float to the top; only active modules are listed so the card stays calm.
 */
export function IntakeLivePanel({ archetype, answers }: { archetype: Archetype; answers: IntakeAnswers }) {
  const on = new Set(archetype.modules)
  const featured = archetype.featuredModules
  const order = [...featured, ...MODULE_ORDER.filter((m) => !featured.includes(m) && on.has(m))]
  const ready = archetype.capabilities.filter((c) => c.on).length
  const segment = answers.niche ? NICHES[answers.niche] : answers.businessType ? BUSINESS_TYPES[answers.businessType].label : null
  const logos = answers.integrations.map(integrationById).filter((i) => i?.logo).slice(0, 5)

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold tracking-tight">Seu SeuMei</p>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={order.length} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className="inline-block tabular-nums">
              {order.length}
            </motion.span>
          </AnimatePresence>
          {order.length === 1 ? ' módulo' : ' módulos'}
        </span>
      </div>
      {segment && <span className="w-fit rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{segment}</span>}
      <LayoutGroup>
        <ul className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {order.map((m) => {
              const Icon = MODULE_ICON[m]
              const focus = featured.includes(m)
              return (
                <motion.li
                  key={m}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium',
                    focus ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-border bg-background',
                  )}
                >
                  <Icon className={cn('size-4 shrink-0', focus ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                  <span className="flex-1">{MODULES[m].label}</span>
                  {focus && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">Prioridade</span>}
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      </LayoutGroup>
      {logos.length > 0 && (
        <div className="flex items-center gap-2 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">Integrações</span>
          <span className="flex [&>*+*]:-ml-1.5">
            {logos.map((i) => (
              <span key={i!.id} className="grid size-6 place-items-center rounded-full border border-border bg-card p-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
                <img src={i!.logo} alt={i!.name} className="size-full object-contain" />
              </span>
            ))}
          </span>
        </div>
      )}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        <span className="font-semibold tabular-nums text-foreground">{ready}</span> recursos incluídos
      </p>
    </div>
  )
}
