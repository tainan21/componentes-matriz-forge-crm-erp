'use client'

import { CheckCheck } from 'lucide-react'
import { cn } from '@matriz/react-utils'

export interface PhoneMessagePreviewProps {
  /** Who the message is rendered for (first name is enough). */
  recipient: string
  /** Business name shown on the phone header. */
  sender: string
  text: string
  chars: number
  limit: number
  /** Variables this customer does not have (shown as warnings). */
  missing?: readonly string[]
  className?: string
}

/** A WhatsApp-like phone frame showing exactly what one customer receives. Reads only tokens. */
export function PhoneMessagePreview({ recipient, sender, text, chars, limit, missing = [], className }: PhoneMessagePreviewProps) {
  const over = chars > limit
  return (
    <figure className={cn('flex w-full flex-col overflow-hidden rounded-3xl border border-border bg-chat-bg', className)} aria-label={`Prévia para ${recipient}`}>
      <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-whatsapp-soft text-xs font-semibold text-whatsapp-strong">
          {sender.slice(0, 1).toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-semibold">{sender}</span>
          <span className="truncate text-xs text-muted-foreground">para {recipient}</span>
        </span>
      </div>
      <div className="flex min-h-40 flex-col justify-end p-3">
        <p className="max-w-[92%] whitespace-pre-line rounded-2xl rounded-tl-sm bg-bubble-in px-3 py-2 text-sm leading-relaxed shadow-sm">
          {text}
          <span className="mt-1 flex items-center justify-end gap-1 text-xs text-muted-foreground">
            agora <CheckCheck className="size-3.5" aria-hidden="true" />
          </span>
        </p>
      </div>
      <figcaption className={cn('flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 py-1.5 text-xs', over ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
        <span className="tabular">
          {chars} / {limit} caracteres
        </span>
        {missing.length > 0 && <span className="text-warning">Sem: {missing.join(', ')}</span>}
      </figcaption>
    </figure>
  )
}
