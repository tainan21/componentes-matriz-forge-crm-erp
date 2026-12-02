'use client'

import { ArrowRight, Check, Clock, ExternalLink, Loader2, Paintbrush, Rocket, Store } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PLANS } from '@/domain/billing/plans'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { EASE } from '@matriz/tokens'
import { storePublicUrl } from '@/domain/store/presets'
import { cn } from '@matriz/react-utils'

/** Full Store Studio over the ERP (see StoreStudioOverlay), for edits beyond the essentials. */
export const EDIT_STORE_HREF = '/erp?loja=editar'

export function CompletedScene({
  snapshot,
  publishing,
  publishError,
  onPublish,
  editingStore,
  onEditStore,
  storeEditor,
}: {
  snapshot: OnboardingSnapshot
  publishing: boolean
  publishError: string | null
  onPublish: () => void
  /** The store editor opens right here, under the card, instead of leaving the page. */
  editingStore: boolean
  onEditStore: () => void
  storeEditor: ReactNode
}) {
  const reduce = useReducedMotion()
  const hasStore = snapshot.setup.modules.includes('store')
  const { store, activation } = snapshot
  const url = storePublicUrl(store.storeSlug, store.addressSettings.subdomainEnabled)
  const selected = activation.selectedPlanId ? PLANS[activation.selectedPlanId] : PLANS.FREE

  const checklist = [
    { label: 'Empresa pronta', done: true },
    { label: `${snapshot.setup.modules.length} módulos ligados`, done: true },
    activation.status === 'PENDING_PAYMENT'
      ? { label: `${selected.name} aguardando pagamento`, done: false }
      : { label: `Plano ${PLANS[activation.effectivePlanId].name}`, done: true },
  ]

  return (
    <div className="flex flex-col gap-8">
      <ul className="flex flex-wrap gap-2" aria-label="Status da configuração">
        {checklist.map((item, i) => (
          <motion.li
            key={item.label}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.1 * i + 0.15, type: 'spring', stiffness: 420, damping: 26 }}
            className="flex items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-3.5 text-sm font-semibold"
          >
            <span
              className={cn('grid size-6 shrink-0 place-items-center rounded-full border border-border', item.done ? 'bg-success text-card' : 'bg-card')}
              aria-hidden="true"
            >
              {item.done ? <Check className="size-3.5" strokeWidth={3} /> : <Clock className="size-3.5" />}
            </span>
            {item.label}
          </motion.li>
        ))}
      </ul>

      {hasStore && (
        <motion.section
          aria-labelledby="store-ready-title"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.5, ease: EASE }}
          className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-transparent bg-primary text-primary-foreground">
              <Store className="size-6" aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-col">
              <h2 id="store-ready-title" className="font-display text-xl font-bold">
                {store.isPublished ? 'Sua loja está no ar' : 'Sua loja está pronta'}
              </h2>
              <span className="truncate font-mono text-sm text-muted-foreground">{url}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <AnimatePresence mode="wait" initial={false}>
              {store.isPublished ? (
                <motion.span
                  key="live"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-transparent bg-success px-5 py-3 font-display font-semibold text-card"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Publicada
                </motion.span>
              ) : (
                <motion.button
                  key="publish"
                  type="button"
                  onClick={onPublish}
                  disabled={publishing}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-transparent bg-primary px-5 py-3 font-display font-semibold text-primary-foreground shadow-sm transition-[transform,filter] hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
                >
                  {publishing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Rocket className="size-4" aria-hidden="true" />}
                  Publicar loja
                </motion.button>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={onEditStore}
              aria-expanded={editingStore}
              aria-controls="store-inline-editor"
              className={cn(
                'relative inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 font-display font-semibold transition-colors',
                editingStore ? 'mz-glow border-transparent bg-primary/10 text-foreground' : 'border-border bg-card hover:bg-muted',
              )}
              data-glow={editingStore ? 'comet' : undefined}
            >
              <Paintbrush className="size-4" aria-hidden="true" />
              {editingStore ? 'Editando loja' : 'Editar loja'}
            </button>
          </div>
          <AnimatePresence initial={false}>
            {editingStore && (
              <motion.div
                id="store-inline-editor"
                key="editor"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-6 border-t border-border pt-5">{storeEditor}</div>
              </motion.div>
            )}
          </AnimatePresence>
          {publishError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {publishError}
            </p>
          )}
        </motion.section>
      )}

      <Link
        href="/erp"
        className="inline-flex items-center justify-center gap-2 self-start rounded-full border border-transparent bg-foreground px-6 py-4 font-display text-lg font-semibold text-background transition-[transform,filter] hover:brightness-105 active:scale-[0.98]"
      >
        Entrar no sistema
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
    </div>
  )
}
