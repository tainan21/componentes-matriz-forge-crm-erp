import {
  type CompanySetup,
  type InstallableAppId,
  InstallableAppIdSchema,
  LEGACY_DEFAULT_APPS,
  LOCKED_APPS,
  type ModuleKey,
} from '@/domain/onboarding/contracts'

/**
 * Installed SeuMei applications (composition layer, not the menu).
 *
 *  - Selected in the onboarding APPS step, editable later in Configurações → Aplicativos.
 *  - `erp` is locked: every company has it and it cannot be removed.
 *  - The apps menu (shell/apps.tsx) only lists what is installed here. Nothing is guessed.
 *  - Removing an app hides it; its data is kept (the CRM keeps its own repository).
 */

export interface InstallableAppDefinition {
  id: InstallableAppId
  name: string
  /** One line, plain Portuguese, shown on the onboarding card and in Configurações. */
  tagline: string
  /** What the person gains, as short bullets (max 3). */
  gains: string[]
  locked: boolean
  /** In-app route (same deployment). Never an external guess. */
  href: string
  /**
   * ERP modules the app reads from. Installing the app adds them (explicitly announced in the UI):
   * the CRM reads customers from the ERP master record, so it cannot exist without `customers`.
   */
  requiresModules: ModuleKey[]
  /** Who owns what, in one sentence (shown to set expectations). */
  ownership: string
}

export const APP_CATALOG: Record<InstallableAppId, InstallableAppDefinition> = {
  erp: {
    id: 'erp',
    name: 'SeuMei ERP',
    tagline: 'Operação, estoque, vendas e financeiro. A base do seu sistema.',
    gains: ['Vendas, caixa e pedidos', 'Cadastro único de clientes', 'Financeiro e relatórios'],
    locked: true,
    href: '/erp',
    requiresModules: [],
    ownership: 'Dono do cadastro de clientes, produtos, pedidos e financeiro.',
  },
  crm: {
    id: 'crm',
    name: 'SeuMei CRM',
    tagline: 'Funil de oportunidades, tarefas e histórico de conversas com cada cliente.',
    gains: ['Funil por etapas', 'Tarefas e lembretes da equipe', 'Histórico de contato por cliente'],
    locked: false,
    href: '/crm',
    requiresModules: ['customers'],
    ownership: 'Dono do funil, das tarefas e das interações. Lê os clientes do ERP.',
  },
  matrizlib: {
    id: 'matrizlib',
    name: 'MatrizLib',
    tagline: 'Componentes, temas e blocos do ecossistema. Para quem personaliza o sistema.',
    gains: ['Catálogo de componentes', 'Temas e tokens', 'Blocos prontos'],
    locked: false,
    href: '/matrizlib',
    requiresModules: [],
    ownership: 'Biblioteca visual. Não guarda dados da empresa.',
  },
}

export const APP_ORDER: readonly InstallableAppId[] = InstallableAppIdSchema.options

export function isInstallableAppId(v: unknown): v is InstallableAppId {
  return InstallableAppIdSchema.safeParse(v).success
}

/** Canonical list: locked apps always in, duplicates and unknown ids out, catalog order. */
export function normalizeApps(input: readonly string[]): InstallableAppId[] {
  const set = new Set<string>([...LOCKED_APPS, ...input])
  return APP_ORDER.filter((id) => set.has(id))
}

/** Apps installed for this company. Older snapshots (no `apps`) keep the legacy menu. */
export function installedApps(setup: Pick<CompanySetup, 'apps'>): InstallableAppId[] {
  return normalizeApps(setup.apps ?? LEGACY_DEFAULT_APPS)
}

export function hasApp(setup: Pick<CompanySetup, 'apps'>, id: InstallableAppId): boolean {
  return installedApps(setup).includes(id)
}

/** Modules an app needs that the company does not have yet. */
export function missingModulesFor(id: InstallableAppId, modules: readonly ModuleKey[]): ModuleKey[] {
  return APP_CATALOG[id].requiresModules.filter((m) => !modules.includes(m))
}

/** Every ERP module the given apps need (union, catalog order irrelevant). */
export function modulesRequiredByApps(apps: readonly InstallableAppId[]): ModuleKey[] {
  return [...new Set(apps.flatMap((a) => APP_CATALOG[a].requiresModules))]
}
