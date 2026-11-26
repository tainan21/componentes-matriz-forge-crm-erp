'use client'

import { AlertTriangle, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { useVoice } from '@matriz/themes'

/**
 * Overlays are built on native <dialog>.showModal(): top layer, inert background,
 * focus trap, Escape and focus return to the trigger come from the platform.
 * Enter/exit motion uses @starting-style and degrades to instant where unsupported.
 */

interface BaseOverlayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  /** Prevent closing via Escape/backdrop (e.g. while saving). */
  dismissable?: boolean
  className?: string
}

function useNativeDialog(open: boolean, onOpenChange: (o: boolean) => void, dismissable: boolean) {
  const ref = useRef<HTMLDialogElement>(null)
  const restore = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      restore.current = document.activeElement as HTMLElement | null
      el.showModal()
    } else if (!open && el.open) {
      el.close()
      restore.current?.focus?.()
    }
  }, [open])
  const handlers = {
    onCancel: (e: React.SyntheticEvent) => {
      e.preventDefault()
      if (dismissable) onOpenChange(false)
    },
    onClick: (e: React.MouseEvent<HTMLDialogElement>) => {
      if (dismissable && e.target === e.currentTarget) onOpenChange(false)
    },
  }
  return { ref, handlers }
}

const dialogMotion =
  'opacity-0 transition-[opacity,transform,overlay,display] duration-(--motion-base) ease-out transition-discrete open:opacity-100 starting:open:opacity-0 backdrop:bg-foreground/35 backdrop:backdrop-blur-[2px] backdrop:transition-opacity backdrop:duration-(--motion-base)'

export function Dialog({ open, onOpenChange, title, description, children, footer, dismissable = true, className, size = 'md' }: BaseOverlayProps & { size?: 'sm' | 'md' | 'lg' }) {
  const { ref, handlers } = useNativeDialog(open, onOpenChange, dismissable)
  const titleId = useId()
  const descId = useId()
  return (
    <dialog
      ref={ref}
      data-slot="dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      {...handlers}
      className={cn(
        dialogMotion,
        'm-auto max-h-[min(90dvh,48rem)] w-[min(94vw,var(--w))] translate-y-2 overflow-hidden rounded-(--overlay-radius) border border-border bg-popover p-0 text-popover-foreground shadow-elev-3 open:translate-y-0 starting:open:translate-y-2',
        className,
      )}
      style={{ ['--w' as string]: size === 'sm' ? '26rem' : size === 'md' ? '34rem' : '48rem' }}
    >
      {open && (
        <div className="flex max-h-[min(90dvh,48rem)] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight">
                {title}
              </h2>
              {description && (
                <p id={descId} className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            {dismissable && (
              <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)} aria-label="Fechar">
                <X aria-hidden="true" />
              </Button>
            )}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-thin">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-sunken/50 px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}

/** Side panel for detail/edit flows. Bottom sheet below `sm`. */
export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  dismissable = true,
  className,
  width = 'md',
  eyebrow,
  bodyClassName,
}: BaseOverlayProps & { width?: 'sm' | 'md' | 'lg'; eyebrow?: ReactNode; /** Replaces the padded scroll body (e.g. a chat with its own scroller). */ bodyClassName?: string }) {
  const { ref, handlers } = useNativeDialog(open, onOpenChange, dismissable)
  const titleId = useId()
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      {...handlers}
      className={cn(
        dialogMotion,
        'm-0 mt-auto h-[88dvh] max-h-none w-full max-w-none translate-y-6 rounded-t-2xl border border-border bg-popover p-0 text-popover-foreground shadow-elev-3 open:translate-y-0 starting:open:translate-y-6',
        'sm:ml-auto sm:mt-0 sm:h-dvh sm:w-[min(100vw,var(--w))] sm:translate-x-6 sm:translate-y-0 sm:rounded-none sm:rounded-l-2xl sm:open:translate-x-0 sm:starting:open:translate-x-6',
        className,
      )}
      style={{ ['--w' as string]: width === 'sm' ? '24rem' : width === 'md' ? '30rem' : '42rem' }}
    >
      {open && (
        <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)]">
          <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="flex min-w-0 flex-col gap-1">
              {eyebrow && <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{eyebrow}</span>}
              <h2 id={titleId} className="font-display text-xl font-semibold tracking-tight">
                {title}
              </h2>
              {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
            </div>
            {dismissable && (
              <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)} aria-label="Fechar painel">
                <X aria-hidden="true" />
              </Button>
            )}
          </header>
          <div className={bodyClassName ?? 'min-h-0 flex-1 overflow-y-auto px-5 py-5 scrollbar-thin'}>{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-sunken/50 px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** What will happen, listed explicitly (scope + consequence). */
  consequences?: ReactNode[]
  /** Omitted = the confirmation line of the active grammar. */
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  loading?: boolean
  onConfirm: () => void
  children?: ReactNode
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  consequences,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  loading,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const voice = useVoice()
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2">
          {tone === 'danger' && <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />}
          {title}
        </span>
      }
      description={description}
      size="sm"
      dismissable={!loading}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel ?? voice.cancel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'ink'} onClick={onConfirm} loading={loading} autoFocus>
            {confirmLabel ?? voice.confirm}
          </Button>
        </>
      }
    >
      {consequences && consequences.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {consequences.map((c, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/50" aria-hidden="true" />
              <span className="leading-relaxed">{c}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </Dialog>
  )
}
