import { type ModuleState, type ResolvedExperience, type UnavailableReason, capabilityProfileHint } from '@/domain/experience/capabilities'
import { MODULES } from '@/domain/onboarding/copy'
import { ENTITLEMENT_LABELS } from './entitlements'
import { MODULE_REGISTRY, getModule } from './registry'

export interface UnavailableCopy {
  /** One line for lists ("Depende de Pedidos"). */
  short: string
  title: string
  description: string
  href: string
  cta: string
}

/** Plain-Portuguese explanation of why an area is unavailable. Every surface uses this, so the wording never diverges. */
export function explainUnavailable(reason: UnavailableReason, area: string): UnavailableCopy {
  switch (reason.kind) {
    case 'module-off':
      return {
        short: `Módulo ${MODULES[reason.module].label} desligado`,
        title: `${area} está desativado`,
        description: `O módulo ${MODULES[reason.module].label} foi desligado em Configurações. Os registros continuam guardados e voltam quando você reativar.`,
        href: '/erp/settings/modules',
        cta: 'Reativar em Configurações → Módulos',
      }
    case 'module-not-selected':
      return {
        short: `Depende de ${MODULES[reason.module].label}`,
        title: `${area} não faz parte da sua configuração`,
        description: `Esta área depende do módulo ${MODULES[reason.module].label}, que não foi escolhido no onboarding. Nada foi apagado.`,
        href: '/erp/settings/modules',
        cta: 'Ver módulos da empresa',
      }
    case 'module-disabled': {
      const def = getModule(reason.moduleId)
      const name = def.name
      if (def.optIn)
        return {
          short: `Módulo ${name} desligado`,
          title: `${area} é opcional`,
          description: `${def.description} Ele começa desligado: ligue em Configurações → Módulos quando quiser usar.`,
          href: '/erp/settings/modules',
          cta: 'Ligar em Configurações → Módulos',
        }
      return {
        short: `Módulo ${name} desligado`,
        title: `${area} está desativado`,
        description: `O módulo ${name} foi desligado em Configurações. Os registros continuam guardados e voltam quando você reativar.`,
        href: '/erp/settings/modules',
        cta: 'Reativar em Configurações → Módulos',
      }
    }
    case 'dependency': {
      const name = getModule(reason.moduleId).name
      const dep = getModule(reason.dependsOn).name
      return {
        short: `${name} precisa de ${dep}`,
        title: `${area} precisa de ${dep}`,
        description: `O módulo ${name} usa ${dep}, que não está ativo agora. Ative ${dep} para voltar a usar esta área. Nada foi apagado.`,
        href: '/erp/settings/modules',
        cta: 'Ver módulos da empresa',
      }
    }
    case 'not-entitled': {
      const def = getModule(reason.moduleId)
      const label = def.entitlement ? ENTITLEMENT_LABELS[def.entitlement] : def.name
      return {
        short: `Não incluído no plano: ${label}`,
        title: `${area} não está incluído no seu plano`,
        description: `${label} é contratado à parte. Seus dados continuam guardados e voltam quando o recurso for contratado.`,
        href: '/erp/settings/billing',
        cta: 'Ver plano e adicionais',
      }
    }
    case 'profile':
      return {
        short: capabilityProfileHint(reason.capability) ?? 'Não se aplica ao perfil',
        title: `${area} não se aplica ao seu negócio`,
        description: capabilityProfileHint(reason.capability) ?? 'O jeito de atender escolhido no onboarding não usa esta área.',
        href: '/erp/settings/modules',
        cta: 'Revisar configuração do negócio',
      }
  }
}

/** "5 de 6 ligados": optional modules the company can decide on (chosen, applicable, not planned). */
export function modulesSummary(x: ResolvedExperience): string {
  const decidable = MODULE_REGISTRY.filter((m) => m.kind !== 'base').map((m) => x.moduleStatus(m.id).state).filter((s) => s === 'active' || s === 'off' || s === 'dependency')
  return `${decidable.filter((s) => s === 'active').length} de ${decidable.length} ligados`
}

export const MODULE_STATE_LABEL: Record<ModuleState, string> = {
  active: 'Ativo',
  off: 'Desligado',
  'not-selected': 'Não escolhido',
  'not-applicable': 'Não se aplica',
  dependency: 'Aguardando dependência',
  'not-entitled': 'Não contratado',
  planned: 'Em preparação',
}
