'use client'

import { Check, Paintbrush, Undo2 } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useExperience } from '@/screens/erp/shell/experience'
import { useToast } from '@matriz/blocks'
import { EASE } from '@matriz/tokens'
import { StoreStudioScreen } from './store-studio-screen'
import { useStoreStudio } from './use-store-studio'

/** `?loja=editar` on any ERP route opens the panel (used by "Editar loja" at the end of the onboarding). */
export const STUDIO_PARAM = 'loja'

/**
 * The existing Store Studio, as a full-screen panel over the system. Not a second editor:
 * it renders the same screen, snapshots the draft on open and offers Save / Discard.
 */
export function StoreStudioOverlay() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const { phase, snapshot } = useExperience()
  const open = params.get(STUDIO_PARAM) === 'editar' && snapshot.setup.modules.includes('store') && phase !== 'assembling'

  const close = () => {
    const q = new URLSearchParams(window.location.search)
    q.delete(STUDIO_PARAM)
    q.delete('painel')
    const qs = q.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return <AnimatePresence>{open && <StudioPanel key="studio" onClose={close} />}</AnimatePresence>
}

const sameDraft = (a: unknown, b: unknown) => JSON.stringify({ ...(a as object), updatedAt: null }) === JSON.stringify({ ...(b as object), updatedAt: null })

function StudioPanel({ onClose }: { onClose: () => void }) {
  const reduce = useReducedMotion()
  const studio = useStoreStudio()
  const { toast } = useToast()
  const [initial] = useState(() => studio.draft)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const dirty = !sameDraft(studio.draft, initial)

  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    titleRef.current?.focus({ preventScroll: true })
    return () => {
      root.style.overflow = prev
    }
  }, [])

  const save = () => {
    toast({ title: dirty ? 'Loja salva.' : 'Nada para salvar.', tone: 'success' })
    onClose()
  }
  const discard = () => {
    if (dirty) {
      studio.replaceDraft(initial)
      toast({ title: 'Alterações descartadas.', tone: 'success' })
    }
    onClose()
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-panel-title"
      initial={reduce ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
      animate={{ y: 0, opacity: 1 }}
      exit={reduce ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
      transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 32 }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !dirty) onClose()
      }}
      className="fixed inset-0 z-[80] flex flex-col bg-background"
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-background px-4 py-3 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden size-10 shrink-0 place-items-center rounded-xl border-2 border-foreground bg-primary text-primary-foreground sm:grid">
            <Paintbrush className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 id="studio-panel-title" ref={titleRef} tabIndex={-1} className="truncate font-display text-lg font-bold leading-tight focus:outline-none">
              Editar loja
            </h2>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={dirty ? 'dirty' : 'clean'}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="text-xs text-muted-foreground"
              >
                {dirty ? 'Alterações não salvas' : 'Sem alterações'}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={discard}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-card px-3.5 py-2 text-sm font-semibold sm:px-4"
          >
            <Undo2 className="size-4" aria-hidden="true" />
            Descartar
          </button>
          <motion.button
            type="button"
            onClick={save}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-hard"
          >
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            Salvar
          </motion.button>
        </div>
      </header>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.45, ease: EASE }}
        className="flex-1 overflow-y-auto"
      >
        <StoreStudioScreen embedded />
      </motion.div>
    </motion.div>
  )
}
