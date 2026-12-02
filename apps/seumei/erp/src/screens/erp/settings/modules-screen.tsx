'use client'

import { useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { sanitizeConnectedApps } from '@/domain/apps/connected'
import { connectorsPausedBy, resolveConnectors } from '@/domain/apps/connectors'
import type { OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { integrationById } from '@/domain/onboarding/integrations'
import { groupModules } from '@/domain/onboarding/module-groups'
import {
  CAPABILITY_RULES,
  type ModuleStatus,
  type ResolvedExperience,
  capabilityLabel,
  capabilityProfileHint,
  impactOfDisablingModule,
  profileFromSnapshot,
  resolveExperience,
} from '@/domain/experience/capabilities'
import { MODULE_STATE_LABEL } from '@/domain/modules/explain'
import { type DeliveryStatus, MODULE_REGISTRY, type ModuleDefinition, type ModuleId, getModule, modulesByCore, ownerOfCapability } from '@/domain/modules/registry'
import { useErp, useErpActions } from '@/mocks/store'
import { useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/suite/experience'
import { CompositionList, useComposition } from '@/screens/suite/composition-indicator'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { Callout, ConfirmDialog, Panel, SaveBar } from '@matriz/blocks'
import { Badge, Button, Switch } from '@matriz/primitives'
import type { Tone } from '@matriz/tokens'
import { MzLink, useUnsavedChangesGuard } from '@matriz/react-utils'

const STATE_TONE: Record<ModuleStatus['state'], Tone> = {
  active: 'success',
  off: 'neutral',
  'not-selected': 'neutral',
  'not-applicable': 'neutral',
  dependency: 'warning',
  'not-entitled': 'info',
  planned: 'simulation',
}

const DELIVERY_LABEL: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  available: { label: 'Disponível', tone: 'success' },
  demo: { label: 'Demonstrativo', tone: 'simulation' },
  planned: { label: 'Em preparação', tone: 'neutral' },
}

/** Toggle is offered only when the company can actually decide: never for base, planned, non-contracted, not-chosen or not-applicable modules. */
function canToggle(def: ModuleDefinition, status: ModuleStatus): boolean {
  if (def.kind === 'base' || !def.toggleKey) return false
  return status.state === 'active' || status.state === 'off' || status.state === 'dependency'
}

/** Capabilities owned by other modules that also need this module's legacy key (e.g. Pedidos → Cozinha). */
function alsoAffects(def: ModuleDefinition): string[] {
  if (def.legacyModules.length === 0 || def.toggleKey !== def.legacyModules[0]) return []
  return CAPABILITY_RULES.filter((r) => r.modules.some((m) => def.legacyModules.includes(m)) && ownerOfCapability(r.capability)?.id !== def.id).map((r) => r.label)
}

function stateHint(def: ModuleDefinition, status: ModuleStatus): string | null {
  switch (status.state) {
    case 'off':
      return def.optIn ? 'Opcional, começa desligado. Ligue para usar.' : 'Desligado. Os registros continuam guardados.'
    case 'not-selected':
      return 'Ainda não faz parte da sua empresa. Adicione quando quiser: o menu, a busca e o tour se ajustam na hora.'
    case 'not-applicable':
      return (def.capabilities[0] && capabilityProfileHint(def.capabilities[0])) ?? 'Não se aplica ao perfil do negócio.'
    case 'dependency':
      return status.blockedBy ? `Precisa de ${getModule(status.blockedBy).name} ativo para funcionar.` : null
    case 'not-entitled':
      return 'Adicional contratado à parte. Nesta demonstração você pode simular a contratação.'
    case 'planned':
      return 'Declarado na arquitetura, ainda sem telas.'
    default:
      return null
  }
}

export function SettingsModules() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { snapshot, experience, compose } = useExperience()
  const searchParams = useSearchParams()
  const focusSuggested = searchParams.get('sugeridos') === '1'
  const [adding, setAdding] = useState<ModuleId | null>(null)
  const addModule = async (def: ModuleDefinition) => {
    const keys = def.legacyModules.filter((k) => !snapshot.setup.modules.includes(k))
    if (!keys.length) return
    setAdding(def.id)
    await compose({ addModules: keys }, { title: `${def.name} adicionado`, description: 'Já aparece no menu. Desligue em Módulos quando quiser.' })
    setAdding(null)
  }
  const savedOn = state.settings.modulesOn ?? []
  const [modulesOff, setModulesOff] = useState(state.settings.modulesOff)
  const [modulesOn, setModulesOn] = useState(savedOn)
  const [pendingOff, setPendingOff] = useState<ModuleId | null>(null)
  const dirty = JSON.stringify(modulesOff) !== JSON.stringify(state.settings.modulesOff) || JSON.stringify(modulesOn) !== JSON.stringify(savedOn)
  useUnsavedChangesGuard(dirty)

  const entitlements = experience.profile.entitlements
  const draftProfile = useMemo(() => profileFromSnapshot(snapshot, modulesOff, entitlements, modulesOn), [snapshot, modulesOff, entitlements, modulesOn])
  const addons = state.settings.addons ?? []
  const toggleAddon = (def: ModuleDefinition) => {
    if (!def.entitlement) return
    const has = addons.includes(def.entitlement)
    actions.updateSettings({ addons: has ? addons.filter((a) => a !== def.entitlement) : [...addons, def.entitlement] }, has ? 'Encerrou simulação de adicional' : 'Simulou contratação de adicional')
    undoToast(has ? `${def.name}: simulação encerrada` : `${def.name}: contratação simulada`, 'Demonstração. Nenhuma cobrança acontece.')
  }
  const draft = useMemo(() => resolveExperience(draftProfile), [draftProfile])
  const impact = pendingOff ? impactOfDisablingModule(draftProfile, pendingOff) : null
  const installations = useMemo(() => sanitizeConnectedApps(state.connectedApps), [state.connectedApps])
  // Connectors are the third dimension of the same resolver: switching an area off pauses the ones that need it.
  const pausingConnectors = useMemo(() => {
    const key = pendingOff ? getModule(pendingOff).toggleKey : null
    if (!key) return []
    const after = resolveExperience({ ...draftProfile, modulesOff: [...draftProfile.modulesOff, key] })
    return connectorsPausedBy(draft, after, installations).map((id) => integrationById(id)?.name ?? id)
  }, [pendingOff, draftProfile, draft, installations])
  const pausedInDraft = useMemo(
    () => resolveConnectors({ experience: draft, installations, selected: [] }).installed.filter((c) => c.state === 'paused'),
    [draft, installations],
  )
  const recommended = new Set<string>(snapshot.setup.recommendedModules)
  const groups = modulesByCore()
  const suggestions = suggestedModules(draft, snapshot)

  const setOn = (def: ModuleDefinition, on: boolean) => {
    const key = def.toggleKey
    if (!key) return
    if (on) {
      setModulesOff((d) => d.filter((x) => x !== key))
      if (def.optIn) setModulesOn((d) => (d.includes(key) ? d : [...d, key]))
    } else setPendingOff(def.id)
  }

  return (
    <SettingsFrame active="modules" title="Módulos" description="O que a sua empresa usa, organizado por área. Desligar um módulo esconde as telas dele; os registros continuam guardados.">
      <Callout tone="info" title="Como funciona">
        Módulos valem para a empresa inteira. Menu, busca, atalhos, dashboard e tour seguem esta mesma configuração. O que cada pessoa pode fazer continua em Equipe.
      </Callout>

      <CompositionOverview draft={draft} dirty={dirty} />
      <CompositionHealth draft={draft} />
      {pausedInDraft.length > 0 && (
        <Callout tone="warning" title="Integrações pausadas">
          <ul className="flex flex-col gap-1">
            {pausedInDraft.map((c) => (
              <li key={c.id}>
                <MzLink href={`/erp/apps/${c.id}`} className="font-semibold underline-offset-4 hover:underline">
                  {integrationById(c.id)?.name ?? c.id}
                </MzLink>
                {c.missing ? ` precisa de ${capabilityLabel(c.missing)}. Reative a área para ela voltar a sincronizar.` : ''}
              </li>
            ))}
          </ul>
        </Callout>
      )}

      {suggestions.length > 0 && (
        <Panel title="Sugeridos para você" description="Áreas que combinam com o seu negócio e ainda não estão na sua empresa." className={focusSuggested ? 'ring-2 ring-primary/40' : undefined}>
          <ul className="grid gap-3 md:grid-cols-2">
            {suggestions.map((def) => (
              <ModuleCard key={def.id} def={def} draft={draft} recommended onToggle={(on) => setOn(def, on)} addonSimulated={false} onAdd={() => addModule(def)} adding={adding === def.id} />
            ))}
          </ul>
        </Panel>
      )}

      {groups.map((g) => (
        <Panel key={g.core} title={g.label} description={g.description}>
          <ul className="grid gap-3 md:grid-cols-2">
            {g.modules.map((def) => (
              <ModuleCard key={def.id} def={def} draft={draft} recommended={def.kind === 'optional' && def.toggleKey !== null && recommended.has(def.toggleKey)} onToggle={(on) => setOn(def, on)} addonSimulated={def.entitlement ? addons.includes(def.entitlement) : false} onToggleAddon={def.kind === 'addon' ? () => toggleAddon(def) : undefined} onAdd={() => addModule(def)} adding={adding === def.id} />
            ))}
          </ul>
        </Panel>
      ))}

      <SaveBar
        dirty={dirty}
        onDiscard={() => {
          setModulesOff(state.settings.modulesOff)
          setModulesOn(savedOn)
        }}
        onSave={() => {
          actions.updateSettings({ modulesOff, modulesOn }, 'Alterou módulos da empresa')
          undoToast('Módulos atualizados')
        }}
      />
      <ConfirmDialog
        open={pendingOff !== null}
        onOpenChange={(o) => !o && setPendingOff(null)}
        title={pendingOff ? `Desativar ${getModule(pendingOff).name}?` : ''}
        consequences={[
          impact && impact.capabilities.length ? `Saem do menu, da busca, do dashboard e do tour: ${impact.capabilities.map(capabilityLabel).join(', ')}.` : 'Nenhuma tela deixa de aparecer.',
          ...(impact && impact.modules.length ? [`Também param de funcionar, por dependerem dele: ${impact.modules.map((m) => getModule(m).name).join(', ')}.`] : []),
          ...(pausingConnectors.length ? [`Integrações pausadas até você reativar: ${pausingConnectors.join(', ')}. Nada do que já entrou é apagado.`] : []),
          'Nenhum registro é apagado. Ao reativar, tudo volta como estava.',
          'Links antigos mostram uma tela explicando como reativar.',
        ]}
        confirmLabel="Desativar"
        onConfirm={() => {
          const def = pendingOff ? getModule(pendingOff) : null
          const key = def?.toggleKey ?? null
          // Opt-in modules go back to their default (off) by leaving modulesOn; others are listed in modulesOff.
          if (key && def?.optIn) setModulesOn((d) => d.filter((x) => x !== key))
          else if (key) setModulesOff((d) => (d.includes(key) ? d : [...d, key]))
          setPendingOff(null)
        }}
      />
    </SettingsFrame>
  )
}

/**
 * Modules not in the company yet that would turn on something applicable to this profile.
 * Same rule as the onboarding "Você pode precisar" group. Suggestions never switch anything on.
 */
function suggestedModules(draft: ResolvedExperience, snapshot: OnboardingSnapshot): ModuleDefinition[] {
  const seed = { businessType: snapshot.setup.businessType, niche: snapshot.setup.businessNiche, operationModes: snapshot.setup.operationModes, priorities: snapshot.setup.priorities ?? [] }
  const { recommended, maybe } = groupModules(seed, snapshot.setup.recommendedModules)
  const wanted = new Set([...recommended, ...maybe].filter((k) => !snapshot.setup.modules.includes(k)))
  return MODULE_REGISTRY.filter((m) => draft.moduleStatus(m.id).state === 'not-selected' && m.legacyModules.some((k) => wanted.has(k)))
}

/** Separate indicators (modules, profile, connectors, apps). Reflects unsaved drafts so the impact shows before saving. */
function CompositionOverview({ draft, dirty }: { draft: ResolvedExperience; dirty: boolean }) {
  const summary = useComposition(draft)
  const excluded = summary.modules.excluded
  return (
    <Panel title="Composição" description={dirty ? 'Prévia com as mudanças ainda não salvas.' : 'O que está ligado, não o quanto é usado.'}>
      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <CompositionList summary={summary} />
        {excluded.length > 0 && (
          <details className="text-sm md:max-w-64">
            <summary className="cursor-pointer font-medium text-foreground/80">{`Fora da conta (${excluded.length})`}</summary>
            <ul className="mt-2 flex flex-col gap-1 text-muted-foreground">
              {excluded.map((e) => (
                <li key={e.def.id}>{`${e.def.name} · ${MODULE_STATE_LABEL[e.state]}`}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Panel>
  )
}

/** "Saúde da composição": what is paused and why, in one place (reads the same resolver). */
function CompositionHealth({ draft }: { draft: ResolvedExperience }) {
  const blocked = MODULE_REGISTRY.map((m) => ({ def: m, st: draft.moduleStatus(m.id) })).filter(({ st }) => st.state === 'dependency')
  if (!blocked.length) return null
  return (
    <Callout tone="warning" title="Saúde da composição">
      <ul className="flex flex-col gap-1">
        {blocked.map(({ def, st }) => (
          <li key={def.id}>{`${def.name} está pausado: precisa de ${st.blockedBy ? getModule(st.blockedBy).name : 'outro módulo'} ativo. Nada foi apagado.`}</li>
        ))}
      </ul>
    </Callout>
  )
}

function ModuleCard({ def, draft, recommended, onToggle, addonSimulated, onToggleAddon, onAdd, adding }: { def: ModuleDefinition; draft: ResolvedExperience; recommended: boolean; onToggle: (on: boolean) => void; addonSimulated: boolean; onToggleAddon?: () => void; onAdd?: () => void; adding?: boolean }) {
  const status = draft.moduleStatus(def.id)
  const toggle = canToggle(def, status)
  const hint = stateHint(def, status)
  const affects = alsoAffects(def)
  const titleId = `module-${def.id}`
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border p-4" aria-labelledby={titleId}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={titleId} className="font-semibold leading-tight">
            {def.name}
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{def.description}</p>
        </div>
        {toggle ? (
          <Switch checked={status.state !== 'off'} onCheckedChange={onToggle} label={<span className="sr-only">{`${def.name}: ${status.state === 'off' ? 'desligado' : 'ligado'}`}</span>} />
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge tone={STATE_TONE[status.state]}>{MODULE_STATE_LABEL[status.state]}</Badge>
        {def.kind === 'base' && <Badge>Base do sistema</Badge>}
        {def.kind === 'addon' && <Badge tone="info">Adicional</Badge>}
        {recommended && <Badge tone="brand">Recomendado</Badge>}
      </div>

      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}

      {status.state === 'not-selected' && onAdd && (
        <Button size="sm" variant="primary" className="self-start" loading={adding} onClick={onAdd}>
          Adicionar à empresa
        </Button>
      )}

      {onToggleAddon && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-sunken/60 p-2.5">
          <Button size="sm" variant={addonSimulated ? 'ghost' : 'secondary'} onClick={onToggleAddon}>
            {addonSimulated ? 'Encerrar simulação' : 'Simular contratação'}
          </Button>
          <span className="text-xs text-muted-foreground">Demonstração: libera o adicional neste navegador, sem cobrança.</span>
        </div>
      )}

      {(def.dependsOn.length > 0 || affects.length > 0) && (
        <dl className="flex flex-col gap-1 text-xs text-muted-foreground">
          {def.dependsOn.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <dt className="font-medium text-foreground/80">Precisa de:</dt>
              <dd>{def.dependsOn.map((d) => getModule(d).name).join(', ')}</dd>
            </div>
          )}
          {affects.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <dt className="font-medium text-foreground/80">Também alimenta:</dt>
              <dd>{affects.join(', ')}</dd>
            </div>
          )}
        </dl>
      )}

      {def.features.length > 0 && (
        <details className="group border-t border-border pt-2.5">
          <summary className="cursor-pointer list-none text-xs font-medium text-foreground/80 outline-none focus-visible:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">{`Ver recursos (${def.features.length})`}</span>
            <span className="hidden group-open:inline">Ocultar recursos</span>
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {def.features.map((ft) => (
              <li key={ft.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{ft.label}</span>
                <Badge tone={DELIVERY_LABEL[ft.status].tone}>{DELIVERY_LABEL[ft.status].label}</Badge>
              </li>
            ))}
          </ul>
        </details>
      )}

      {def.settingsHref && status.state === 'active' && (
        <MzLink href={def.settingsHref} className="text-sm font-medium underline-offset-4 hover:underline">
          Ajustar {def.name.toLowerCase()}
        </MzLink>
      )}
    </li>
  )
}
