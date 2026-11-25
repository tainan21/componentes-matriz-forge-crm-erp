'use client'

import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { type Capability, type UnavailableReason, capabilityLabel, whyModuleUnavailable } from '@/domain/experience/capabilities'
import { explainUnavailable } from '@/domain/modules/explain'
import { type ModuleId, getModule } from '@/domain/modules/registry'
import type { ModuleKey } from '@/domain/onboarding/contracts'
import { MODULES } from '@/domain/onboarding/copy'
import { useErpActions } from '@/mocks/store'
import { useExperience } from '@/screens/erp/shell/experience'
import { PageLayout, useToast } from '@matriz/blocks'
import { type ButtonSize, type ButtonVariant, buttonVariants } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { EmptyState, FeatureGate, SystemState } from '@matriz/ui'

/** Toast after a mutation with a one-click "Desfazer" (repository keeps the previous tree). */
export function useUndoToast() {
  const { toast } = useToast()
  const actions = useErpActions()
  return (title: string, description?: string) => {
    // Captured right after the mutation: a later change invalidates this toast's undo instead of reverting the wrong thing.
    const token = actions.undoToken()
    toast({
      title,
      description,
      tone: 'success',
      action: {
        label: 'Desfazer',
        onClick: () => {
          if (actions.undo(token)) toast({ title: 'Desfeito', tone: 'info', durationMs: 2500 })
          else toast({ title: 'Não dá mais para desfazer', description: 'Outra alteração foi feita depois desta.', tone: 'warning', durationMs: 3500 })
        },
      },
    })
  }
}

/**
 * Route guard backed by the Business Experience Layer. Pass `requires` for a specific capability
 * (e.g. Cozinha needs `food.kitchen`); `module` alone keeps the legacy behaviour.
 * Explains why the area is unavailable and how to turn it on. Never an error, never a blank page.
 */
export function ModuleGate({ module, moduleId, requires, children }: { module?: ModuleKey; moduleId?: ModuleId; requires?: Capability; children: ReactNode }) {
  const { experience } = useExperience()
  const reason: UnavailableReason | null = requires
    ? experience.whyUnavailable(requires)
    : moduleId
      ? whyModuleUnavailable(experience, moduleId)
      : module && !experience.hasModule(module)
      ? { kind: experience.profile.modules.includes(module) ? 'module-off' : 'module-not-selected', module }
      : null
  return (
    <FeatureGate allowed={reason === null} fallback={reason ? <UnavailableArea reason={reason} requires={requires} /> : null}>
      {children}
    </FeatureGate>
  )
}

function UnavailableArea({ reason, requires }: { reason: UnavailableReason; requires?: Capability }) {
  const area = requires
    ? capabilityLabel(requires)
    : reason.kind === 'module-off' || reason.kind === 'module-not-selected'
      ? MODULES[reason.module].label
      : reason.kind === 'profile'
        ? capabilityLabel(reason.capability)
        : getModule(reason.moduleId).name
  const copy = explainUnavailable(reason, area)
  return (
    <PageLayout width="narrow">
      <SystemState
        kind="not-installed"
        title={copy.title}
        description={copy.description}
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <MzLink href={copy.href} className={buttonVariants({ variant: 'primary', size: 'md' })}>
              {copy.cta}
            </MzLink>
            <MzLink href="/erp" className={buttonVariants({ variant: 'ghost', size: 'md' })}>
              Voltar ao início
            </MzLink>
          </div>
        }
      />
    </PageLayout>
  )
}

export function RecordNotFound({ entity, backHref, backLabel }: { entity: string; backHref: string; backLabel: string }) {
  return (
    <PageLayout width="narrow">
      <EmptyState
        variant="no-results"
        title={`${entity} não encontrado`}
        description="Pode ter sido removido, mesclado ou o link está incompleto. Nada foi alterado."
        action={
          <MzLink href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
            <ArrowLeft className="size-4" aria-hidden="true" />
            {backLabel}
          </MzLink>
        }
      />
    </PageLayout>
  )
}

/** Header action rendered as a router link with button styling. */
export function LinkButton({
  href,
  children,
  variant = 'secondary',
  icon,
  size = 'md',
  className,
}: {
  href: string
  children: ReactNode
  variant?: ButtonVariant
  icon?: ReactNode
  size?: ButtonSize
  className?: string
}) {
  return (
    <MzLink href={href} className={cn(buttonVariants({ variant, size }), className)}>
      {icon}
      {children}
    </MzLink>
  )
}
