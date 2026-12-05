'use client'

import { ArrowUpRight, Boxes, Component, Handshake, History, type LucideIcon, Undo2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { APP_CATALOG, APP_ORDER, installedApps } from '@/domain/apps/installed'
import { compositionOf, describeDiff, diffComposition, undoableRevision } from '@/domain/onboarding/composition'
import type { CompositionRevision, InstallableAppId } from '@/domain/onboarding/contracts'
import { applyComposition } from '@/domain/onboarding/domain'
import { fmtDateTime } from '@/formatters'
import { useExperience } from '@/screens/suite/experience'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { Callout, ConfirmDialog, Panel } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'

const ICON: Record<InstallableAppId, LucideIcon> = { erp: Boxes, crm: Handshake, matrizlib: Component }

type PendingChange = { id: InstallableAppId; install: boolean }

/** Configurações → Aplicativos: install or remove SeuMei apps after the onboarding. Data is never deleted. */
export function SettingsApps() {
  const { snapshot, compose, undoComposition, busy } = useExperience()
  const installed = installedApps(snapshot.setup)
  const [pending, setPending] = useState<PendingChange | null>(null)
  const [saving, setSaving] = useState<InstallableAppId | null>(null)

  const nextApps = (change: PendingChange) => (change.install ? [...installed, change.id] : installed.filter((a) => a !== change.id))

  // Preview = the same pure function the server runs, applied locally (nothing is saved).
  const preview = useMemo(() => {
    if (!pending) return []
    const after = applyComposition(snapshot, { apps: nextApps(pending) }, new Date().toISOString())
    return describeDiff(diffComposition(compositionOf(snapshot.setup), compositionOf(after.setup)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, snapshot])

  async function apply(change: PendingChange) {
    setSaving(change.id)
    const app = APP_CATALOG[change.id]
    await compose(
      { apps: nextApps(change) },
      change.install ? { title: `${app.name} instalado`, description: 'Já aparece no menu de apps. Dá para desfazer no histórico.' } : { title: `${app.name} removido do menu`, description: 'Os dados continuam guardados. Reinstale quando quiser.' },
    )
    setSaving(null)
  }

  return (
    <SettingsFrame active="apps" title="Apps instalados" description="Os apps SeuMei da sua empresa. Só os instalados aparecem no menu de apps.">
      <Callout tone="info" title="Apps independentes, uma empresa">
        Cada app SeuMei é um produto próprio, com plano próprio. Eles compartilham a empresa, a equipe e a aparência. O ERP guarda o cadastro único de clientes, produtos e pedidos; os outros apps leem dele e cuidam da parte deles. Remover um app esconde ele do menu; nada é apagado.
      </Callout>
      <Panel title="Apps SeuMei">
        <ul className="grid gap-3 md:grid-cols-2">
          {APP_ORDER.map((id) => {
            const app = APP_CATALOG[id]
            const Icon = ICON[id]
            const on = installed.includes(id)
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
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {app.locked ? null : on ? (
                    <>
                      <MzLink href={app.href} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
                        Abrir {app.name.replace('SeuMei ', '')} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </MzLink>
                      <Button size="sm" variant="ghost" onClick={() => setPending({ id, install: false })} disabled={busy || saving !== null}>
                        Remover do menu
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="primary" loading={saving === id} disabled={saving !== null} onClick={() => setPending({ id, install: true })}>
                      Instalar
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </Panel>

      <CompositionHistory log={snapshot.compositionLog ?? []} undoable={undoableRevision(snapshot)} onUndo={undoComposition} />

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending ? (pending.install ? `Instalar ${APP_CATALOG[pending.id].name}?` : `Remover ${APP_CATALOG[pending.id].name} do menu?`) : ''}
        description="O que muda na composição da empresa:"
        consequences={[...(preview.length ? preview : ['Nada muda.']), pending?.install ? 'Fica no histórico: dá para desfazer depois.' : 'Os dados do app continuam guardados. Reinstale quando quiser: tudo volta como estava.']}
        confirmLabel={pending?.install ? 'Instalar' : 'Remover'}
        onConfirm={() => {
          const change = pending
          setPending(null)
          if (change) void apply(change)
        }}
      />
    </SettingsFrame>
  )
}

/** Versioned composition log: what changed, when, and the one change that can be undone now. */
function CompositionHistory({ log, undoable, onUndo }: { log: CompositionRevision[]; undoable: CompositionRevision | null; onUndo: () => Promise<boolean> }) {
  const [undoing, setUndoing] = useState(false)
  return (
    <Panel title="Histórico da composição" description="Cada mudança de apps e módulos depois do onboarding fica registrada. Desfazer cria um novo registro; nada é reescrito.">
      {log.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <History className="size-4" aria-hidden="true" />
          Nenhuma mudança desde a montagem.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-border">
          {log.map((r) => {
            const lines = describeDiff(diffComposition(r.before, r.after))
            return (
              <li key={r.version} className="flex flex-wrap items-start gap-3 py-3">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {r.kind === 'undo' ? 'Desfez uma mudança' : (lines[0] ?? 'Ajuste da composição')}
                    {r.undoneAt && <Badge tone="neutral">Desfeita</Badge>}
                  </span>
                  {(r.kind === 'undo' ? lines : lines.slice(1)).map((l) => (
                    <span key={l} className="text-xs text-muted-foreground">
                      {l}
                    </span>
                  ))}
                  <time dateTime={r.at} className="text-xs text-muted-foreground">
                    {`Versão ${r.version} · ${fmtDateTime(r.at)}`}
                  </time>
                </span>
                {undoable?.version === r.version && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Undo2 aria-hidden="true" />}
                    loading={undoing}
                    onClick={async () => {
                      setUndoing(true)
                      await onUndo()
                      setUndoing(false)
                    }}
                  >
                    Desfazer
                  </Button>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}
