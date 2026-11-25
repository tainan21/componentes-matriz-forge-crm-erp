'use client'

import { ArrowUpRight, Boxes, Component, Handshake, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { APP_CATALOG, APP_ORDER, installedApps, missingModulesFor } from '@/domain/apps/installed'
import type { InstallableAppId } from '@/domain/onboarding/contracts'
import { MODULES } from '@/domain/onboarding/copy'
import { useExperience } from '@/screens/erp/shell/experience'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { Callout, ConfirmDialog, Panel } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'

const ICON: Record<InstallableAppId, LucideIcon> = { erp: Boxes, crm: Handshake, matrizlib: Component }

/** Configurações → Aplicativos: install or remove SeuMei apps after the onboarding. Data is never deleted. */
export function SettingsApps() {
  const { snapshot, compose, busy } = useExperience()
  const installed = installedApps(snapshot.setup)
  const [removing, setRemoving] = useState<InstallableAppId | null>(null)
  const [saving, setSaving] = useState<InstallableAppId | null>(null)

  async function setInstalled(id: InstallableAppId, on: boolean) {
    setSaving(id)
    const next = on ? [...installed, id] : installed.filter((a) => a !== id)
    const app = APP_CATALOG[id]
    await compose({ apps: next }, on ? { title: `${app.name} instalado`, description: 'Já aparece no menu de apps.' } : { title: `${app.name} removido do menu`, description: 'Os dados continuam guardados. Reinstale quando quiser.' })
    setSaving(null)
  }

  return (
    <SettingsFrame active="apps" title="Aplicativos" description="Os apps SeuMei da sua empresa. Só os instalados aparecem no menu de apps.">
      <Callout tone="info" title="Um sistema, vários apps">
        O ERP é a base e guarda o cadastro único de clientes, produtos e pedidos. Os outros apps leem do ERP e cuidam da parte deles. Remover um app esconde ele do menu; nada é apagado.
      </Callout>
      <Panel title="Apps SeuMei">
        <ul className="grid gap-3 md:grid-cols-2">
          {APP_ORDER.map((id) => {
            const app = APP_CATALOG[id]
            const Icon = ICON[id]
            const on = installed.includes(id)
            const missing = missingModulesFor(id, snapshot.setup.modules)
            return (
              <li key={id} className="flex flex-col gap-3 rounded-xl border border-border p-4" aria-labelledby={`app-${id}`}>
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted" aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h3 id={`app-${id}`} className="font-semibold leading-tight">
                      {app.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{app.tagline}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={on ? 'success' : 'neutral'}>{on ? 'Instalado' : 'Não instalado'}</Badge>
                  {app.locked && <Badge>Base do sistema</Badge>}
                  {id === 'crm' && <Badge tone="simulation">Demonstrativo</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{app.ownership}</p>
                {!on && missing.length > 0 && <p className="text-xs font-medium text-foreground/80">{`Ao instalar, o módulo ${missing.map((m) => MODULES[m].label).join(', ')} é adicionado ao ERP.`}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {app.locked ? null : on ? (
                    <>
                      {id !== 'erp' && (
                        <MzLink href={app.href} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
                          Abrir {app.name.replace('SeuMei ', '')} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </MzLink>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setRemoving(id)} disabled={busy || saving !== null}>
                        Remover do menu
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="primary" loading={saving === id} disabled={saving !== null} onClick={() => setInstalled(id, true)}>
                      Instalar
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </Panel>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing ? `Remover ${APP_CATALOG[removing].name} do menu?` : ''}
        consequences={['O app sai do menu de apps.', 'Os dados dele continuam guardados neste navegador.', 'Reinstale quando quiser: tudo volta como estava.']}
        confirmLabel="Remover"
        onConfirm={() => {
          const id = removing
          setRemoving(null)
          if (id) void setInstalled(id, false)
        }}
      />
    </SettingsFrame>
  )
}
