'use client'

import { Blocks } from 'lucide-react'
import { useMemo } from 'react'
import { APP_ORDER, installedApps } from '@/domain/apps/installed'
import { resolveApps } from '@/domain/apps/registry'
import { capabilitiesOf } from '@/domain/erp/permissions'
import type { ResolvedExperience } from '@/domain/experience/capabilities'
import { ACTIVITY, type CompositionSummary, type Ratio, appComposition, connectorComposition, describeOverall, describeProfile, moduleComposition } from '@/domain/usage/composition'
import { useErp } from '@/mocks/store'
import { Popover } from '@matriz/blocks'
import { MzLink, cn } from '@matriz/react-utils'
import { useExperience } from './experience'
import { useConnectors } from './use-connectors'

/** One summary for the whole Shell. Reads only the single resolvers; `draft` lets Settings preview unsaved changes. */
export function useComposition(draft?: ResolvedExperience): CompositionSummary {
  const state = useErp()
  const { snapshot, experience } = useExperience()
  const connectors = useConnectors()
  const me = state.members.find((m) => m.id === state.currentMemberId)
  return useMemo(() => {
    const apps = resolveApps({
      companyId: snapshot.company.id,
      current: 'erp',
      installed: installedApps(snapshot.setup),
      crmUrl: process.env.NEXT_PUBLIC_SEUMEI_CRM_URL ?? null,
      canUseCrm: me ? capabilitiesOf(me).has('customers.manage') : false,
    })
    return {
      modules: moduleComposition(draft ?? experience, snapshot.setup.recommendedModules),
      connectors: connectorComposition(connectors),
      apps: appComposition(apps, APP_ORDER.length),
      activity: ACTIVITY,
    }
  }, [draft, experience, snapshot, connectors, me])
}

export function Ring({ value, size = 20, stroke = 2.5, label }: { value: Ratio; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = value.percent ?? 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={stroke} />
      {value.percent !== null && (
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-[stroke-dashoffset] duration-500" />
      )}
    </svg>
  )
}

function Row({ title, value, scope, detail }: { title: string; value: Ratio; scope: string; detail?: string }) {
  return (
    <li className="flex items-start gap-3">
      <Ring value={value} size={28} stroke={3} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">{title}</span>
          <span className="tabular text-sm">{value.percent === null ? '—' : `${value.numerator}/${value.denominator}`}</span>
        </span>
        <span className="text-xs text-muted-foreground">{scope}</span>
        {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
      </span>
    </li>
  )
}

/** The three indicators, separate units. Used in the popover and in Configurações → Módulos. */
export function CompositionList({ summary }: { summary: CompositionSummary }) {
  const { modules, connectors, apps } = summary
  return (
    <ul className="flex flex-col gap-3">
      <Row title="Módulos" value={modules.overall} scope="Ativos / disponíveis para a sua empresa" detail={modules.excluded.length ? `${modules.excluded.length} fora da conta: em preparação, não se aplicam ou dependem do plano.` : undefined} />
      <Row title="Do seu perfil" value={modules.profile} scope={describeProfile(modules.profile)} />
      <Row title="Integrações" value={connectors.connected} scope="Instaladas / oferecidas nesta versão" detail={connectors.paused ? `${connectors.paused} pausada${connectors.paused > 1 ? 's' : ''} por módulo desligado.` : undefined} />
      <Row title="Aplicativos" value={apps.accessible} scope="Instalados com acesso / disponíveis para você" />
    </ul>
  )
}

/**
 * Persistent, quiet indicator in the topbar (desktop and mobile). It counts structure switched on,
 * never usage, and links to where the company decides.
 */
export function CompositionIndicator({ className }: { className?: string }) {
  const summary = useComposition()
  const { overall } = summary.modules
  return (
    <Popover
      label="Composição do sistema"
      align="end"
      panelClassName="w-80 max-w-[calc(100vw-2rem)]"
      trigger={({ toggle, ...aria }) => (
        <button
          type="button"
          onClick={toggle}
          {...aria}
          aria-label={`Composição do sistema: ${describeOverall(overall)}`}
          className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
        >
          <Ring value={overall} />
          <span className="tabular hidden sm:inline">{overall.percent === null ? '—' : `${overall.percent}%`}</span>
        </button>
      )}
    >
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-2">
          <Blocks className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Composição do sistema</h2>
        </div>
        <CompositionList summary={summary} />
        <p className="text-xs leading-relaxed text-muted-foreground">Mostra o que está ligado, não o quanto é usado. Módulos opcionais são possibilidades, não tarefas.</p>
        <div className="flex gap-3 text-sm font-medium">
          <MzLink href="/erp/settings/modules" className="underline-offset-4 hover:underline">
            Módulos
          </MzLink>
          <MzLink href="/erp/integrations" className="underline-offset-4 hover:underline">
            Integrações
          </MzLink>
          <MzLink href="/erp/settings/apps" className="underline-offset-4 hover:underline">
            Apps
          </MzLink>
        </div>
      </div>
    </Popover>
  )
}
