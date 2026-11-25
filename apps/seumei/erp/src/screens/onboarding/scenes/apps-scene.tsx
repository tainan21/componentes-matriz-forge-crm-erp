'use client'

import { Boxes, Check, Component, Handshake, Lock, type LucideIcon, Plus } from 'lucide-react'
import { APP_CATALOG, APP_ORDER, missingModulesFor, normalizeApps } from '@/domain/apps/installed'
import type { InstallableAppId } from '@/domain/onboarding/contracts'
import { MODULES } from '@/domain/onboarding/copy'
import { cn } from '@matriz/react-utils'
import type { SceneProps } from './types'

const APP_ICON: Record<InstallableAppId, LucideIcon> = { erp: Boxes, crm: Handshake, matrizlib: Component }

/**
 * Onboarding "Apps": the ERP is the base (locked on), CRM and MatrizLib are opt-in.
 * Only installed apps reach the apps menu. Everything here can be changed later in
 * Configurações → Aplicativos, without losing data.
 */
export function AppsScene({ draft, onChange }: SceneProps) {
  const toggle = (id: InstallableAppId) => {
    if (APP_CATALOG[id].locked) return
    const next = draft.apps.includes(id) ? draft.apps.filter((a) => a !== id) : [...draft.apps, id]
    onChange({ apps: normalizeApps(next) })
  }

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 text-sm font-medium">
        Apps do seu SeuMei <span className="font-normal text-muted-foreground">· Pode marcar mais de um</span>
      </legend>
      <ul className="flex flex-col gap-3">
        {APP_ORDER.map((id) => {
          const app = APP_CATALOG[id]
          const Icon = APP_ICON[id]
          const on = draft.apps.includes(id)
          const missing = missingModulesFor(id, draft.modules)
          const inputId = `app-${id}`
          return (
            <li key={id}>
              <label
                htmlFor={inputId}
                className={cn(
                  'flex items-start gap-3.5 rounded-2xl border bg-card p-4 shadow-xs transition-[border-color,background-color] duration-200',
                  app.locked ? 'cursor-default' : 'cursor-pointer hover:border-primary/40',
                  on ? 'border-primary/60 bg-primary/[0.06]' : 'border-border',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                )}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  name="apps"
                  value={id}
                  checked={on}
                  disabled={app.locked}
                  aria-describedby={`${inputId}-hint`}
                  onChange={() => toggle(id)}
                  className="sr-only"
                />
                <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', on ? 'bg-primary/15 text-primary' : 'bg-muted text-foreground/80')} aria-hidden="true">
                  <Icon className="size-6" strokeWidth={1.75} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold leading-tight">{app.name}</span>
                    {app.locked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        <Lock className="size-3" aria-hidden="true" />
                        Incluído
                      </span>
                    ) : null}
                  </span>
                  <span id={`${inputId}-hint`} className="text-sm leading-snug text-muted-foreground">
                    {app.tagline}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {app.gains.map((g) => (
                      <span key={g} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Check className="size-3 text-primary" strokeWidth={2.5} aria-hidden="true" />
                        {g}
                      </span>
                    ))}
                  </span>
                  {on && missing.length > 0 && (
                    <span className="mt-1.5 text-xs font-medium text-foreground/80" role="status">
                      {`Inclui no ERP o módulo ${missing.map((m) => MODULES[m].label).join(', ')}: o cadastro de clientes é um só e fica no ERP.`}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background',
                    app.locked && 'opacity-70',
                  )}
                  aria-hidden="true"
                >
                  {on ? <Check className="size-3.5" strokeWidth={3} /> : <Plus className="size-3.5 text-muted-foreground" />}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted-foreground">
        Só os apps marcados aparecem no menu de apps. Dá para adicionar ou remover depois em Configurações → Aplicativos, sem perder dados.
      </p>
    </fieldset>
  )
}
