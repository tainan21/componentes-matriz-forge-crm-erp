import { ArrowUpRight, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, MzLink } from '@matriz/react-utils'

/**
 * App switcher contract. The host app decides which applications exist, their status and
 * destination; this block only renders them. No auth, SSO or URL guessing happens here.
 *
 *  - current: the app the person is using now
 *  - available: can be opened (`destination` is a validated URL, or `onSelect` handles it)
 *  - not_enabled: the company does not have this app
 *  - no_permission: the company has it, this member cannot open it
 *  - not_connected: exists but is not linked to this company yet
 */
export type AppSwitcherStatus = 'current' | 'available' | 'not_enabled' | 'no_permission' | 'not_connected'

export interface AppSwitcherEntry {
  appId: string
  label: string
  /** Up to ~8 characters, shown under the icon in the AppRail (falls back to `label`). */
  shortLabel?: string
  description?: string
  icon: ReactNode
  status: AppSwitcherStatus
  /** Why it cannot be opened (shown for non-available states). */
  statusHint?: string
  destination?: string | null
  onSelect?: () => void
  /** Apps that live under this one (e.g. activated integrations under Integrações). Expandable. */
  children?: AppSwitcherEntry[]
}

const STATUS_LABEL: Record<AppSwitcherStatus, string> = {
  current: 'Você está aqui',
  available: 'Abrir',
  not_enabled: 'Não contratado',
  no_permission: 'Sem permissão',
  not_connected: 'Não conectado',
}

export function AppSwitcherPanel({ apps, title = 'Aplicativos', footer, onNavigate }: { apps: AppSwitcherEntry[]; title?: string; footer?: ReactNode; onNavigate?: () => void }) {
  return (
    <div className="flex flex-col">
      <p className="border-b border-border px-4 py-3 font-display text-sm font-semibold">{title}</p>
      <ul className="flex flex-col p-2">
        {apps.flatMap((app) => [app, ...(app.children ?? []).map((c) => ({ ...c, nested: true }))]).map((app) => {
          const nested = 'nested' in app
          const body = (
            <>
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl border border-border [&_svg]:size-4', app.status === 'current' ? 'bg-primary text-primary-foreground' : 'bg-sunken')}>{app.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {app.label}
                  {app.status === 'current' && <Check className="size-3.5" aria-hidden="true" />}
                </span>
                {app.description && <span className="truncate text-xs text-muted-foreground">{app.description}</span>}
                {app.status !== 'available' && app.status !== 'current' && app.statusHint && <span className="text-xs text-muted-foreground">{app.statusHint}</span>}
              </span>
              <span className={cn('shrink-0 text-[11px] font-medium', app.status === 'available' ? 'text-foreground' : 'text-muted-foreground')}>
                {app.status === 'available' && app.destination && !app.destination.startsWith('/') ? <ArrowUpRight className="size-4" aria-label="Abre em nova aba" /> : app.status === 'available' ? null : STATUS_LABEL[app.status]}
              </span>
            </>
          )
          const base = cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left', nested && 'pl-8')
          return (
            <li key={app.appId}>
              {app.status === 'available' && app.destination?.startsWith('/') ? (
                <MzLink href={app.destination} onClick={onNavigate} className={cn(base, 'hover:bg-accent')}>
                  {body}
                </MzLink>
              ) : app.status === 'available' && app.destination ? (
                <a href={app.destination} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={cn(base, 'hover:bg-accent')}>
                  {body}
                </a>
              ) : app.status === 'available' && app.onSelect ? (
                <button
                  type="button"
                  onClick={() => {
                    app.onSelect?.()
                    onNavigate?.()
                  }}
                  className={cn(base, 'hover:bg-accent')}
                >
                  {body}
                </button>
              ) : (
                <div className={cn(base, app.status !== 'current' && 'opacity-80')} aria-disabled={app.status !== 'current'}>
                  {body}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {footer && <div className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">{footer}</div>}
    </div>
  )
}
