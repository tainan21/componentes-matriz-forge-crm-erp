import { AlertCircle, Check, CheckCheck, Clock } from 'lucide-react'
import { cn } from '@matriz/react-utils'

export type ReceiptStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

const RECEIPT_LABEL: Record<ReceiptStatus, string> = { pending: 'Enviando', sent: 'Enviada', delivered: 'Entregue', read: 'Lida', failed: 'Não enviada' }

/** WhatsApp-style ticks. Always announced in words (the icon alone is not enough). */
export function ReadReceipt({ status, className }: { status: ReceiptStatus; className?: string }) {
  const label = RECEIPT_LABEL[status]
  const Icon = status === 'failed' ? AlertCircle : status === 'pending' ? Clock : status === 'sent' ? Check : CheckCheck
  return (
    <span className={cn('inline-flex shrink-0 items-center', className)} role="img" aria-label={label} title={label}>
      <Icon className={cn('size-3.5', status === 'failed' ? 'text-destructive' : status === 'read' ? 'text-info' : 'text-muted-foreground')} aria-hidden="true" />
    </span>
  )
}

export type Presence = 'online' | 'away' | 'offline'

const PRESENCE_LABEL: Record<Presence, string> = { online: 'Disponível', away: 'Ausente', offline: 'Offline' }

export function PresenceDot({ presence, className }: { presence: Presence; className?: string }) {
  return (
    <span
      role="img"
      aria-label={PRESENCE_LABEL[presence]}
      className={cn('inline-block size-2.5 shrink-0 rounded-full ring-2 ring-background', presence === 'online' ? 'bg-success' : presence === 'away' ? 'bg-warning' : 'bg-muted-foreground/50', className)}
    />
  )
}
