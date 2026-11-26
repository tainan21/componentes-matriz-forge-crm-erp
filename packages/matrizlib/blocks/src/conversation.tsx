'use client'

import { ArrowLeft, LayoutTemplate, Lock, MessageSquare, Pin, RotateCcw, Search, Send, StickyNote, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Avatar, Button, ReadReceipt, type ReceiptStatus } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'

/**
 * Conversation — one-to-one chat building blocks (list, thread, bubble, composer, context panel).
 * Presentational only: data, rules (24 h window, templates) and actions come from the app. The
 * composer can show the window guard, but the rule itself must also live in the app's domain.
 */

/* ---------- Virtual list math (pure, tested) ---------- */

export interface VirtualWindow {
  start: number
  end: number
  padTop: number
  padBottom: number
}

/** Rows to render for a fixed-height list. `end` is exclusive. */
export function virtualWindow({ scrollTop, viewportHeight, rowHeight, count, overscan = 6 }: { scrollTop: number; viewportHeight: number; rowHeight: number; count: number; overscan?: number }): VirtualWindow {
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0, padTop: 0, padBottom: 0 }
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight)
  const visible = Math.ceil(Math.max(viewportHeight, rowHeight) / rowHeight)
  const start = Math.max(0, first - overscan)
  const end = Math.min(count, first + visible + overscan)
  return { start, end, padTop: start * rowHeight, padBottom: (count - end) * rowHeight }
}

/* ---------- List ---------- */

export interface ConversationListItem {
  id: string
  href: string
  name: string
  preview: string
  /** Already formatted ("14:32", "Ontem"). */
  time: string
  timeISO: string
  unread: number
  pinned?: boolean
  /** Ticks of the last outbound message. */
  lastStatus?: ReceiptStatus | null
  /** Small line under the preview (assignee, window, tags). */
  meta?: ReactNode
}

export interface ConversationFilter {
  id: string
  label: string
  count?: number
}

export interface ConversationListProps {
  items: readonly ConversationListItem[]
  selectedId?: string | null
  label?: string
  search?: { value: string; onChange: (v: string) => void; placeholder?: string }
  filters?: readonly ConversationFilter[]
  activeFilter?: string
  onFilter?: (id: string) => void
  empty?: ReactNode
  /** Above this many rows only the visible ones are rendered. */
  virtualizeAbove?: number
  rowHeight?: number
  className?: string
}

const ROW_H = 76

export function ConversationList({ items, selectedId, label = 'Conversas', search, filters, activeFilter, onFilter, empty, virtualizeAbove = 40, rowHeight = ROW_H, className }: ConversationListProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ top: 0, height: 640 })
  const virtual = items.length > virtualizeAbove

  useEffect(() => {
    const el = scroller.current
    if (!el || !virtual) return
    const measure = () => setView({ top: el.scrollTop, height: el.clientHeight })
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', measure)
      ro.disconnect()
    }
  }, [virtual])

  const win = virtual ? virtualWindow({ scrollTop: view.top, viewportHeight: view.height, rowHeight, count: items.length }) : { start: 0, end: items.length, padTop: 0, padBottom: 0 }
  const rows = items.slice(win.start, win.end)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const links = [...(scroller.current?.querySelectorAll<HTMLElement>('[data-conv-item]') ?? [])]
    const i = links.indexOf(document.activeElement as HTMLElement)
    if (i < 0) return
    e.preventDefault()
    const next = links[e.key === 'ArrowDown' ? Math.min(links.length - 1, i + 1) : Math.max(0, i - 1)]
    next?.focus()
  }

  return (
    <div className={cn('flex h-full min-h-0 flex-col', className)}>
      {(search || filters) && (
        <div className="flex flex-col gap-3 border-b border-border p-3">
          {search && (
            <label className="relative block">
              <span className="sr-only">{search.placeholder ?? 'Buscar conversa'}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={search.value}
                onChange={(e) => search.onChange(e.target.value)}
                placeholder={search.placeholder ?? 'Buscar conversa'}
                className="h-9 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          )}
          {filters && (
            <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]" role="group" aria-label="Filtros">
              {filters.map((f) => {
                const on = f.id === activeFilter
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onFilter?.(f.id)}
                    className={cn(
                      'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {f.label}
                    {f.count !== undefined && <span className={cn('tabular-nums', on ? 'opacity-90' : 'opacity-70')}>{f.count}</span>}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onKeyDown={onKeyDown}>
        {items.length === 0 ? (
          (empty ?? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <MessageSquare className="size-8 text-muted-foreground/60" aria-hidden="true" />
              <p className="text-sm font-medium">Nenhuma conversa aqui</p>
            </div>
          ))
        ) : (
          <ul aria-label={label} style={virtual ? { paddingTop: win.padTop, paddingBottom: win.padBottom } : undefined}>
            {rows.map((c, i) => (
              <ConversationRow key={c.id} item={c} active={c.id === selectedId} height={virtual ? rowHeight : undefined} setSize={items.length} position={win.start + i + 1} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function ConversationRow({ item: c, active, height, setSize, position }: { item: ConversationListItem; active: boolean; height?: number; setSize: number; position: number }) {
  const unread = c.unread > 0
  return (
    <li aria-setsize={setSize} aria-posinset={position} style={height ? { height } : undefined}>
      <MzLink
        href={c.href}
        data-conv-item=""
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-full items-start gap-3 border-b border-border/60 px-3 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          active ? 'bg-accent' : 'hover:bg-muted/60',
        )}
      >
        <Avatar name={c.name} size="md" className="mt-0.5" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn('truncate text-sm', unread ? 'font-semibold' : 'font-medium')}>{c.name}</span>
            <time dateTime={c.timeISO} className={cn('shrink-0 text-[11px] tabular-nums', unread ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
              {c.time}
            </time>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className={cn('flex min-w-0 items-center gap-1 text-xs', unread ? 'text-foreground' : 'text-muted-foreground')}>
              {c.lastStatus && !unread && <ReadReceipt status={c.lastStatus} />}
              <span className="truncate">{c.preview}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {c.pinned && <Pin className="size-3 text-muted-foreground" aria-label="Fixada" />}
              {unread && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold tabular-nums text-primary-foreground">
                  <span aria-hidden="true">{c.unread}</span>
                  <span className="sr-only">{`${c.unread} ${c.unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}`}</span>
                </span>
              )}
            </span>
          </span>
          {c.meta && <span className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-[11px] text-muted-foreground">{c.meta}</span>}
        </span>
      </MzLink>
    </li>
  )
}

/* ---------- Thread ---------- */

export interface ThreadProps {
  header: ReactNode
  /** Shown between the header and the messages (window state, channel errors). */
  banner?: ReactNode
  children: ReactNode
  composer: ReactNode
  /** Changes when a message is added: the thread scrolls to the newest one. */
  scrollKey?: string | number
  className?: string
}

export function ChatThread({ header, banner, children, composer, scrollKey, className }: ThreadProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [scrollKey])
  return (
    <section className={cn('flex h-full min-h-0 flex-col', className)} aria-label="Conversa">
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 py-2 md:px-4">{header}</header>
      {banner}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-chat-bg px-3 py-4 md:px-8" role="log" aria-live="polite" aria-relevant="additions" aria-label="Mensagens">
        <ol className="mx-auto flex max-w-3xl flex-col gap-2">{children}</ol>
      </div>
      <div className="shrink-0 pb-[env(safe-area-inset-bottom)]">{composer}</div>
    </section>
  )
}

export function ThreadBackLink({ href, label = 'Voltar para as conversas' }: { href: string; label?: string }) {
  return (
    <MzLink href={href} aria-label={label} className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:hidden">
      <ArrowLeft className="size-5" aria-hidden="true" />
    </MzLink>
  )
}

export function DaySeparator({ label }: { label: string }) {
  return (
    <li className="flex justify-center py-1" aria-hidden="false">
      <span className="rounded-full bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-elev-1">{label}</span>
    </li>
  )
}

/* ---------- Bubble ---------- */

export interface MessageBubbleProps {
  direction: 'in' | 'out' | 'note'
  text: string
  time: string
  timeISO: string
  status?: ReceiptStatus | null
  authorName?: string | null
  templateName?: string | null
  failureReason?: string | null
  onRetry?: () => void
}

export function MessageBubble({ direction, text, time, timeISO, status, authorName, templateName, failureReason, onRetry }: MessageBubbleProps) {
  const out = direction === 'out'
  const note = direction === 'note'
  return (
    <li className={cn('flex', out || note ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-3 py-2 text-foreground shadow-elev-1 md:max-w-[70%]',
          note ? 'border border-dashed border-warning/60 bg-bubble-note' : out ? 'rounded-br-md bg-bubble-out' : 'rounded-bl-md bg-bubble-in',
        )}
      >
        {note && (
          <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
            <StickyNote className="size-3" aria-hidden="true" />
            {`Nota interna${authorName ? ` · ${authorName}` : ''}`}
          </p>
        )}
        {out && authorName && <p className="mb-0.5 text-[11px] font-semibold text-muted-foreground">{authorName}</p>}
        {templateName && (
          <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <LayoutTemplate className="size-3" aria-hidden="true" />
            {`Modelo · ${templateName}`}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{text}</p>
        <p className="mt-1 flex items-center justify-end gap-1">
          <time dateTime={timeISO} className="text-[11px] tabular-nums text-muted-foreground">
            {time}
          </time>
          {out && status && <ReadReceipt status={status} />}
        </p>
        {status === 'failed' && (
          <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2 border-t border-destructive/25 pt-1.5">
            <span className="text-xs text-destructive">{failureReason ?? 'A mensagem não saiu.'}</span>
            {onRetry && (
              <Button size="xs" variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={onRetry}>
                Tentar de novo
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

/* ---------- Composer ---------- */

export interface ComposerTemplate {
  id: string
  name: string
  preview: string
  category: string
  /** Why it cannot be sent to this person (not approved, no marketing consent). */
  disabledReason?: string | null
}

export interface ComposerProps {
  value: string
  onChange: (v: string) => void
  onSend: () => void
  mode: 'reply' | 'note'
  onModeChange: (m: 'reply' | 'note') => void
  /** 24 h service window. Closed = only templates or internal notes. */
  windowOpen: boolean
  templates: readonly ComposerTemplate[]
  onPickTemplate: (id: string) => void
  sending?: boolean
  maxLength?: number
  error?: string | null
  disabled?: boolean
}

export function Composer({ value, onChange, onSend, mode, onModeChange, windowOpen, templates, onPickTemplate, sending, maxLength = 4096, error, disabled }: ComposerProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const note = mode === 'note'
  const replyBlocked = !windowOpen && !note
  const canSend = !disabled && !sending && !replyBlocked && value.trim().length > 0 && value.length <= maxLength
  const near = value.length > maxLength * 0.8

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    if (canSend) onSend()
  }

  return (
    <div className={cn('border-t border-border p-2 md:p-3', note ? 'bg-bubble-note' : 'bg-card')}>
      {pickerOpen && (
        <div
          className="mb-2 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-elev-2"
          role="dialog"
          aria-label="Modelos aprovados"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPickerOpen(false)
          }}
        >
          <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-1">
            <p className="text-xs font-semibold text-muted-foreground">Modelos do ERP</p>
            <Button variant="ghost" size="icon-xs" onClick={() => setPickerOpen(false)} aria-label="Fechar modelos">
              <X aria-hidden="true" />
            </Button>
          </div>
          {templates.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Nenhum modelo aprovado. Crie e aprove modelos no ERP.</p>
          ) : (
            <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
              {templates.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    disabled={Boolean(t.disabledReason)}
                    onClick={() => {
                      setPickerOpen(false)
                      onPickTemplate(t.id)
                    }}
                    className="flex w-full flex-col gap-0.5 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                  >
                    <span className="flex items-center justify-between gap-2 text-sm font-medium">
                      {t.name}
                      <span className="text-[11px] font-normal text-muted-foreground">{t.category}</span>
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{t.preview}</span>
                    {t.disabledReason && <span className="text-xs text-destructive">{t.disabledReason}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {replyBlocked && (
        <p className="mb-2 flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-foreground" role="status">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            A janela de 24 horas fechou. Para responder, envie um <strong>modelo aprovado</strong> ou escreva uma nota interna para a equipe.
          </span>
        </p>
      )}
      {note && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <StickyNote className="size-3.5" aria-hidden="true" />
          Nota interna: só a equipe vê. O cliente não recebe.
        </p>
      )}

      <div className="flex items-end gap-1.5">
        <div className="flex shrink-0 items-center">
          <Button variant={replyBlocked ? 'primary' : 'ghost'} size="icon" aria-label="Enviar modelo aprovado" aria-expanded={pickerOpen} onClick={() => setPickerOpen((o) => !o)} disabled={disabled || note}>
            <LayoutTemplate aria-hidden="true" />
          </Button>
          <Button variant={note ? 'secondary' : 'ghost'} size="icon" aria-label={note ? 'Voltar para resposta ao cliente' : 'Escrever nota interna'} aria-pressed={note} onClick={() => onModeChange(note ? 'reply' : 'note')} disabled={disabled}>
            <StickyNote aria-hidden="true" />
          </Button>
        </div>
        <label className="min-w-0 flex-1">
          <span className="sr-only">{note ? 'Nota interna' : 'Mensagem'}</span>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            disabled={disabled || replyBlocked}
            aria-invalid={error ? true : undefined}
            placeholder={replyBlocked ? 'Janela fechada: use um modelo' : note ? 'Escreva uma nota para a equipe…' : 'Escreva uma mensagem…'}
            className="field-sizing-content max-h-36 min-h-10 w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <Button variant="primary" size="icon" onClick={onSend} disabled={!canSend} loading={sending} aria-label={note ? 'Salvar nota' : 'Enviar'} className="shrink-0">
          <Send aria-hidden="true" />
        </Button>
      </div>
      {(error || near) && (
        <p className={cn('mt-1.5 flex justify-between gap-2 px-1 text-xs', error ? 'text-destructive' : 'text-muted-foreground')} role={error ? 'alert' : undefined}>
          <span>{error}</span>
          {near && <span className="tabular-nums">{`${value.length}/${maxLength}`}</span>}
        </p>
      )}
    </div>
  )
}

/* ---------- Context panel ---------- */

export function ContextPanel({ title, onClose, children, className }: { title: string; onClose?: () => void; children: ReactNode; className?: string }) {
  return (
    <aside className={cn('flex h-full min-h-0 flex-col bg-card', className)} aria-label={title}>
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        {onClose && (
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Fechar painel">
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">{children}</div>
    </aside>
  )
}
