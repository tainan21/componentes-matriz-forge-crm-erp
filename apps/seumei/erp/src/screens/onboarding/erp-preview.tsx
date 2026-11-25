'use client'

import { motion } from 'motion/react'
import { MODULES } from '@/domain/onboarding/copy'
import { findTheme } from '@matriz/themes'
import { cn } from '@matriz/react-utils'
import type { Draft } from './draft'

/**
 * Miniature of the real system shell. It reads the live system tokens, so it is
 * literally the same theme and density the whole app is using right now.
 * Structure only: no invented numbers.
 */
export function ErpPreview({ draft }: { draft: Draft }) {
  const theme = findTheme(draft.themeSystem, draft.theme)
  const compact = draft.layout === 'compact'
  const rows = compact ? 6 : 4

  return (
    <figure className="flex w-full flex-col gap-3" aria-label={`Prévia do sistema com tema ${theme?.label ?? ''}, densidade ${compact ? 'compacta' : 'confortável'}`}>
      <div className="flex min-h-[440px] overflow-hidden rounded-[22px] border border-border bg-background shadow-lg">
        <motion.aside layout className="flex w-40 shrink-0 flex-col gap-1 border-r border-border bg-card p-3">
          <span className="mb-3 flex items-center gap-2 truncate px-2 font-display text-sm font-bold">
            {draft.logo && <img src={draft.logo.url} alt="" className="size-5 rounded object-contain" />}
            {draft.name || 'Sua empresa'}
          </span>
          {['Início', ...draft.modules.map((m) => MODULES[m].label)].map((label, i) => (
            <motion.span
              key={label}
              layout
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className={cn(
                'truncate rounded-md px-2 py-2 text-xs font-medium',
                i === 0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {label}
            </motion.span>
          ))}
        </motion.aside>
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-base font-semibold">Início</span>
            <span className="rounded-full border border-transparent bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
              Novo
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {draft.modules.slice(0, 2).map((m) => (
              <div key={m} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{MODULES[m].label}</span>
                <span className="h-2 w-2/3 rounded-full bg-foreground/15" />
              </div>
            ))}
          </div>
          <motion.div layout className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex gap-3 border-b border-border bg-muted px-3 py-2">
              <span className="h-2 w-16 rounded-full bg-foreground/25" />
              <span className="ml-auto h-2 w-10 rounded-full bg-foreground/25" />
            </div>
            {Array.from({ length: rows }, (_, i) => (
              <motion.div layout key={i} className="flex items-center gap-3 border-b border-border px-3 py-3 last:border-b-0">
                <span className="size-3 rounded-full bg-foreground/20" />
                <span className="h-2 flex-1 rounded-full bg-foreground/15" style={{ maxWidth: `${70 - i * 6}%` }} />
                <span className="h-2 w-10 rounded-full bg-foreground/15" />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
      <figcaption className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>
          <span className="font-semibold uppercase tracking-widest text-foreground">Sistema · {theme?.label}</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          {compact ? 'Densidade compacta' : 'Densidade confortável'}
        </span>
        <span>Aplicado em todo o SeuMei</span>
      </figcaption>
    </figure>
  )
}
