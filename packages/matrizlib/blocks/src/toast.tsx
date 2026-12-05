'use client'

import { AlertCircle, CheckCircle2, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { useVoice } from '@matriz/themes'

export type ToastTone = 'success' | 'error' | 'info' | 'warning' | 'loading'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
  /** Primary inline action, e.g. "Desfazer" or "Tentar novamente". */
  action?: ToastAction
  /** Secondary action, e.g. "Ver pedido". */
  secondaryAction?: ToastAction
  /** 0 keeps the toast until dismissed. */
  durationMs?: number
}

interface ToastItem extends ToastInput {
  id: number
  duration: number
}

export interface ToastPromiseMessages<T> {
  loading: string | Omit<ToastInput, 'tone'>
  success: string | ((value: T) => Omit<ToastInput, 'tone'> | string)
  error: string | ((error: unknown) => Omit<ToastInput, 'tone'> | string)
}

interface ToastApi {
  toast: (t: ToastInput) => number
  update: (id: number, t: ToastInput) => void
  dismiss: (id: number) => void
  /** Shows a processing toast that turns into success or error when the promise settles. */
  promise: <T>(work: Promise<T> | (() => Promise<T>), messages: ToastPromiseMessages<T>) => Promise<T>
}

const ToastContext = createContext<ToastApi | null>(null)
const MAX_VISIBLE = 4

function defaultDuration(t: ToastInput): number {
  if (t.durationMs !== undefined) return t.durationMs
  if (t.tone === 'loading' || t.tone === 'error') return 0
  if (t.action || t.secondaryAction) return 6500
  return t.tone === 'warning' ? 5500 : 4000
}

function asInput(value: string | Omit<ToastInput, 'tone'>): Omit<ToastInput, 'tone'> {
  return typeof value === 'string' ? { title: value } : value
}

/**
 * OperationToast: every action answers. Processing → success/error transitions in place,
 * errors and processing stay until resolved, timers pause on hover/focus. Announced via aria-live.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((t: ToastInput) => {
    const id = ++seq.current
    setItems((list) => [...list.slice(-(MAX_VISIBLE - 1)), { ...t, id, duration: defaultDuration(t) }])
    return id
  }, [])

  const update = useCallback((id: number, t: ToastInput) => {
    setItems((list) => {
      if (!list.some((item) => item.id === id)) return [...list.slice(-(MAX_VISIBLE - 1)), { ...t, id, duration: defaultDuration(t) }]
      return list.map((item) => (item.id === id ? { ...t, id, duration: defaultDuration(t) } : item))
    })
  }, [])

  const promise = useCallback(
    async <T,>(work: Promise<T> | (() => Promise<T>), messages: ToastPromiseMessages<T>): Promise<T> => {
      const id = toast({ ...asInput(messages.loading), tone: 'loading' })
      try {
        const value = await (typeof work === 'function' ? work() : work)
        const next = typeof messages.success === 'function' ? messages.success(value) : messages.success
        update(id, { ...asInput(next), tone: 'success' })
        return value
      } catch (error) {
        const next = typeof messages.error === 'function' ? messages.error(error) : messages.error
        update(id, { ...asInput(next), tone: 'error' })
        throw error
      }
    },
    [toast, update],
  )

  const api = useMemo(() => ({ toast, update, dismiss, promise }), [toast, update, dismiss, promise])

  return (
    <ToastContext value={api}>
      {children}
      <section
        aria-label="Notificações"
        aria-live="polite"
        aria-relevant="additions text"
        className="pointer-events-none fixed inset-x-3 bottom-20 z-[80] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:items-end"
      >
        {items.map((t) => (
          <Toast key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </section>
    </ToastContext>
  )
}

const ICONS: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="size-5 text-success" aria-hidden="true" />,
  error: <AlertCircle className="size-5 text-destructive" aria-hidden="true" />,
  info: <Info className="size-5 text-info" aria-hidden="true" />,
  warning: <TriangleAlert className="size-5 text-warning" aria-hidden="true" />,
  loading: <LoaderCircle className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />,
}

const BAR: Record<ToastTone, string> = {
  success: 'bg-success',
  error: 'bg-destructive',
  info: 'bg-info',
  warning: 'bg-warning',
  loading: 'bg-muted-foreground',
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const tone = item.tone ?? 'success'
  const voice = useVoice()
  const [paused, setPaused] = useState(false)
  const remaining = useRef(item.duration)
  const startedAt = useRef(0)

  // Restart the countdown whenever the toast transitions (e.g. loading → success).
  useEffect(() => {
    remaining.current = item.duration
  }, [item.duration, item.tone, item.title])

  useEffect(() => {
    if (item.duration <= 0 || paused) return
    startedAt.current = Date.now()
    const timer = window.setTimeout(onDismiss, remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current))
    }
  }, [item.duration, item.tone, item.title, paused, onDismiss])

  const runAction = (action: ToastAction) => {
    action.onClick()
    onDismiss()
  }

  return (
    <div
      data-slot="toast"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-busy={tone === 'loading' || undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onDismiss()
      }}
      className={cn(
        'animate-fade-up motion-reduce:animate-none pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-(--overlay-radius) border bg-popover p-3.5 pr-2 text-popover-foreground shadow-elev-3',
        tone === 'error' ? 'border-destructive/40' : tone === 'warning' ? 'border-warning/40' : 'border-border',
      )}
    >
      <span className="mt-0.5">{ICONS[tone]}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-semibold text-pretty">{item.title}</p>
        {item.description && <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{item.description}</p>}
        {(item.action || item.secondaryAction) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {item.action && (
              <button
                type="button"
                onClick={() => runAction(item.action!)}
                className="rounded-lg bg-foreground px-2.5 py-1 text-xs font-semibold text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {item.action.label}
              </button>
            )}
            {item.secondaryAction && (
              <button
                type="button"
                onClick={() => runAction(item.secondaryAction!)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold underline-offset-4 hover:bg-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {item.secondaryAction.label}
              </button>
            )}
          </div>
        )}
      </div>
      {tone !== 'loading' && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={voice.dismiss}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
      {item.duration > 0 && (
        <span
          aria-hidden="true"
          key={`${item.tone}-${item.title}`}
          className={cn('toast-countdown absolute inset-x-0 bottom-0 h-0.5 origin-left opacity-60 motion-reduce:hidden', BAR[tone])}
          style={{ animationDuration: `${item.duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
        />
      )}
    </div>
  )
}

export function useToast(): ToastApi {
  const ctx = use(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
