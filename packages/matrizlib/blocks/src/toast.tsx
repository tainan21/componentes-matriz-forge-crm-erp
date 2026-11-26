'use client'

import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, type ReactNode, use, useCallback, useMemo, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { useVoice } from '@matriz/themes'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
  /** Inline action, e.g. "Desfazer" or "Ver pedido". */
  action?: { label: string; onClick: () => void }
  durationMs?: number
}

interface ToastItem extends ToastInput {
  id: number
}

interface ToastApi {
  toast: (t: ToastInput) => number
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastApi | null>(null)

/**
 * OperationToast: brief confirmation after the repository confirms a change.
 * Errors stay until dismissed; success auto-dismisses. Announced via aria-live.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const timers = useRef(new Map<number, number>())

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const toast = useCallback(
    (t: ToastInput) => {
      const id = ++seq.current
      setItems((list) => [...list.slice(-3), { ...t, id }])
      const duration = t.durationMs ?? (t.tone === 'error' ? 0 : t.action ? 6500 : 4000)
      if (duration > 0) timers.current.set(id, window.setTimeout(() => dismiss(id), duration))
      return id
    },
    [dismiss],
  )

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext value={api}>
      {children}
      <div aria-live="polite" aria-relevant="additions" className="pointer-events-none fixed inset-x-3 bottom-20 z-[80] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:items-end">
        {items.map((t) => (
          <Toast key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext>
  )
}

const ICONS: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="size-5 text-success" aria-hidden="true" />,
  error: <AlertCircle className="size-5 text-destructive" aria-hidden="true" />,
  info: <Info className="size-5 text-info" aria-hidden="true" />,
  warning: <TriangleAlert className="size-5 text-warning" aria-hidden="true" />,
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const tone = item.tone ?? 'success'
  const voice = useVoice()
  return (
    <div
      data-slot="toast"
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'animate-fade-up pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-(--overlay-radius) border bg-popover p-3.5 pr-2 text-popover-foreground shadow-elev-3',
        tone === 'error' ? 'border-destructive/40' : 'border-border',
      )}
    >
      <span className="mt-0.5">{ICONS[tone]}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold">{item.title}</p>
        {item.description && <p className="text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick()
            onDismiss()
          }}
          className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold underline-offset-4 hover:bg-accent hover:underline"
        >
          {item.action.label}
        </button>
      )}
      <button type="button" onClick={onDismiss} className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={voice.dismiss}>
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export function useToast(): ToastApi {
  const ctx = use(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
