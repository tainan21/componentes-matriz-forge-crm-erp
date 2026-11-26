'use client'

import { Bell, CheckCheck } from 'lucide-react'
import { isSettlingIn } from '@/domain/experience/home'
import { visibleNotifications } from '@/domain/experience/notifications'
import { relative } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import { Popover } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { SEVERITY_TONE } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink } from '@matriz/react-utils'
import { TONE_CLASSES } from '@matriz/tokens'
import { useExperience } from './experience'

/**
 * The one bell of the suite. ERP and CRM read the same notification list (filtered by the single
 * resolver), so marking as read in one app clears it in the other.
 */
export function NotificationsBell({ open, onOpenChange, dataTour }: { open: boolean; onOpenChange: (o: boolean) => void; dataTour?: string }) {
  const state = useErp()
  const actions = useErpActions()
  const { experience, snapshot } = useExperience()
  const now = useNow(60_000)
  const settling = isSettlingIn(snapshot, now)
  const visible = visibleNotifications(state.notifications, experience)
  const unread = visible.filter((n) => !n.read)
  const list = visible.slice(0, 7)
  return (
    <Popover
      label="Notificações"
      open={open}
      onOpenChange={onOpenChange}
      panelClassName="w-[min(94vw,24rem)] p-0"
      trigger={(p) => (
        <span data-tour={dataTour} className="inline-flex">
          <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} aria-label={`Notificações, ${unread.length} não lidas`} className="relative">
            <Bell aria-hidden="true" />
            {unread.length > 0 &&
              (settling ? (
                <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" aria-hidden="true" />
              ) : (
                <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-background">{unread.length}</span>
              ))}
          </Button>
        </span>
      )}
    >
      {(close) => (
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <p className="font-display text-sm font-semibold">Notificações</p>
            <Button variant="ghost" size="xs" icon={<CheckCheck aria-hidden="true" />} disabled={unread.length === 0} onClick={() => actions.markNotifications(unread.map((n) => n.id), true)}>
              Marcar todas como lidas
            </Button>
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm leading-relaxed text-muted-foreground">Nada novo por aqui. Avisos do ERP e do CRM aparecem neste mesmo sino.</p>
          ) : (
            <ul className="flex max-h-[60vh] flex-col overflow-y-auto scrollbar-thin">
              {list.map((n) => (
                <li key={n.id} className="border-b border-border last:border-0">
                  <MzLink
                    href={n.href ?? '/erp/notifications'}
                    onClick={() => {
                      if (!n.read) actions.markNotifications([n.id], true)
                      close()
                    }}
                    className={cn('flex gap-3 px-4 py-3 transition-colors hover:bg-accent', !n.read && 'bg-primary/[0.06]')}
                  >
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : TONE_CLASSES[SEVERITY_TONE[n.severity]].dot)} aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-medium leading-snug">{n.title}</span>
                      <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.body}</span>
                      <span className="text-[11px] text-muted-foreground">{relative(n.at)}</span>
                    </span>
                    {!n.read && <span className="sr-only">Não lida</span>}
                  </MzLink>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
            <MzLink href="/erp/notifications" onClick={close} className="text-sm font-semibold underline-offset-4 hover:underline">
              Ver todas
            </MzLink>
            <MzLink href="/erp/notifications/preferences" onClick={close} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              Preferências
            </MzLink>
          </div>
        </div>
      )}
    </Popover>
  )
}
