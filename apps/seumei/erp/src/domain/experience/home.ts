import type { ModuleKey, OnboardingSnapshot } from '@/domain/onboarding/contracts'
import { type BusinessProfile, type Capability, profileFromSnapshot, resolveExperience } from './capabilities'

/**
 * ERP home ("Início") domain.
 *
 * Rule: Início exists only while the company is getting started. It is retired when
 *   (a) the first-run tour is COMPLETED and every applicable getting-started task is done  → retiredBy COMPLETION
 *   (b) the user explicitly ends it                                                         → retiredBy USER
 * Once retired, `/erp` resolves to the Dashboard and Início leaves the navigation.
 * Retirement is reversible (Settings → "Reativar Início"); tasks already done stay done.
 */

export type HomeTaskId =
  | 'catalog.first-product'
  | 'restaurant.first-recipe'
  | 'stock.first-entry'
  | 'orders.first-sale'
  | 'services.first-booking'
  | 'customers.first-contact'
  | 'finance.first-expense'
  | 'store.preview'
  | 'dashboard.customize'
  | 'team.invite'

/** Domain events emitted by the ERP mock repository that can complete a task. */
export type HomeEvent =
  | 'product.created'
  | 'recipe.saved'
  | 'stock.moved'
  | 'order.created'
  | 'appointment.created'
  | 'customer.updated'
  | 'finance.created'
  | 'store.previewed'
  | 'dashboard.customized'
  | 'member.invited'

export interface HomeTask {
  id: HomeTaskId
  title: string
  body: string
  href: string
  cta: string
  event: HomeEvent
  /** Capability required for the task to apply (Business Experience Layer). `null` = every company. */
  requires: Capability | null
  /** Rough effort shown to set expectations. */
  minutes: number
}

export const HOME_TASKS: HomeTask[] = [
  {
    id: 'catalog.first-product',
    title: 'Cadastre seu primeiro produto',
    body: 'Nome, preço e foto. Variantes e disponibilidade podem vir depois.',
    href: '/erp/products/new',
    cta: 'Cadastrar produto',
    event: 'product.created',
    requires: 'catalog.products',
    minutes: 2,
  },
  {
    id: 'restaurant.first-recipe',
    title: 'Monte uma ficha técnica',
    body: 'Ligue ingredientes a um produto e veja o custo estimado por porção.',
    href: '/erp/products/prd_cappuccino/recipe',
    cta: 'Abrir ficha técnica',
    event: 'recipe.saved',
    requires: 'food.recipes',
    minutes: 3,
  },
  {
    id: 'stock.first-entry',
    title: 'Registre uma entrada de estoque',
    body: 'Uma entrega chegou? Registre e veja o saldo atualizar com prévia.',
    href: '/erp/stock/ing_leite',
    cta: 'Registrar entrada',
    event: 'stock.moved',
    requires: 'stock.inventory',
    minutes: 1,
  },
  {
    id: 'orders.first-sale',
    title: 'Faça uma venda no balcão',
    body: 'Monte um carrinho, escolha o pagamento e acompanhe o pedido.',
    href: '/erp/orders/new',
    cta: 'Abrir o balcão',
    event: 'order.created',
    requires: 'sales.pos',
    minutes: 1,
  },
  {
    id: 'services.first-booking',
    title: 'Marque o primeiro atendimento',
    body: 'Escolha serviço, profissional e horário. Conflitos de agenda aparecem antes de salvar.',
    href: '/erp/agenda',
    cta: 'Abrir a agenda',
    event: 'appointment.created',
    requires: 'services.appointments',
    minutes: 1,
  },
  {
    id: 'customers.first-contact',
    title: 'Atualize um cliente',
    body: 'Defina estágio, próxima ação ou uma nota. Consentimento nunca é presumido.',
    href: '/erp/customers',
    cta: 'Ver clientes',
    event: 'customer.updated',
    requires: 'crm.relationships',
    minutes: 2,
  },
  {
    id: 'finance.first-expense',
    title: 'Lance uma despesa',
    body: 'Aluguel, energia ou um fornecedor. Fonte e competência ficam explícitas.',
    href: '/erp/finance?novo=despesa',
    cta: 'Lançar despesa',
    event: 'finance.created',
    requires: 'finance.entries',
    minutes: 1,
  },
  {
    id: 'store.preview',
    title: 'Confira a prévia da loja',
    body: 'Veja como o cliente encontra você antes de publicar qualquer coisa.',
    href: '/erp/store/preview',
    cta: 'Abrir prévia',
    event: 'store.previewed',
    requires: 'storefront.online',
    minutes: 1,
  },
  {
    id: 'dashboard.customize',
    title: 'Escolha as métricas do seu dashboard',
    body: 'Quatro números que importam para você, num select. Sem arrastar nada.',
    href: '/erp/dashboard?personalizar=1',
    cta: 'Personalizar',
    event: 'dashboard.customized',
    requires: null,
    minutes: 1,
  },
  {
    id: 'team.invite',
    title: 'Convide alguém da equipe',
    body: 'Cada pessoa com seu papel. Você revisa as permissões antes de enviar.',
    href: '/erp/settings/team?convidar=1',
    cta: 'Convidar',
    event: 'member.invited',
    requires: null,
    minutes: 1,
  },
]

export const TASK_BY_EVENT: Record<HomeEvent, HomeTaskId> = Object.fromEntries(HOME_TASKS.map((t) => [t.event, t.id])) as Record<
  HomeEvent,
  HomeTaskId
>

/**
 * Tasks that exist for this profile. Non-applicable tasks never enter the progress denominator.
 * Accepts a bare module list (legacy callers) or a full profile.
 */
export function applicableTasks(input: ModuleKey[] | BusinessProfile): HomeTask[] {
  const profile: BusinessProfile = Array.isArray(input)
    ? { businessType: null, niche: null, operationModes: [], modules: input, modulesOff: [] }
    : input
  const experience = resolveExperience(profile)
  return HOME_TASKS.filter((t) => t.requires === null || experience.has(t.requires))
}

/**
 * The one operation that makes the system "real" for each profile. It is shown first and
 * highlighted, so a bakery sells, a shop registers a product and a salon books.
 */
const FIRST_OPERATION_BY_TYPE: Record<string, HomeTaskId[]> = {
  FOOD: ['orders.first-sale', 'restaurant.first-recipe', 'catalog.first-product'],
  RETAIL: ['catalog.first-product', 'orders.first-sale', 'stock.first-entry'],
  SERVICES: ['services.first-booking', 'customers.first-contact', 'catalog.first-product'],
  OTHER: ['orders.first-sale', 'catalog.first-product', 'services.first-booking'],
}

export function firstOperationFor(profile: Pick<BusinessProfile, 'businessType'>, tasks: readonly Pick<HomeTask, 'id'>[]): HomeTaskId | null {
  const ids = new Set(tasks.map((t) => t.id))
  const prefs = FIRST_OPERATION_BY_TYPE[profile.businessType ?? 'OTHER'] ?? FIRST_OPERATION_BY_TYPE.OTHER
  return prefs.find((id) => ids.has(id)) ?? tasks[0]?.id ?? null
}

export interface HomeStatus {
  tasks: (HomeTask & { done: boolean })[]
  /** Getting-started tasks done (tour excluded). */
  done: number
  /** Getting-started tasks that apply (tour excluded). */
  total: number
  tourDone: boolean
  /** Steps shown to people: tasks + the tour. Ring and list always use these two numbers. */
  steps: number
  stepsDone: number
  /** Task the profile should do first (pinned on top of the list). */
  firstOperation: HomeTaskId | null
  /** 0–1, tour counts as one step. */
  progress: number
  retired: boolean
  retiredBy: 'COMPLETION' | 'USER' | null
  /** Everything finished but not yet retired (the moment to celebrate and retire). */
  readyToRetire: boolean
}

export function homeStatus(snapshot: OnboardingSnapshot): HomeStatus {
  const completed = new Set(snapshot.experience.checklist.completed)
  const profile = profileFromSnapshot(snapshot)
  const applicable = applicableTasks(profile)
  const firstOperation = firstOperationFor(profile, applicable)
  const tasks = [...applicable]
    .sort((a, b) => Number(b.id === firstOperation) - Number(a.id === firstOperation))
    .map((t) => ({ ...t, done: completed.has(t.id) }))
  const done = tasks.filter((t) => t.done).length
  const tourDone = snapshot.experience.training.status === 'COMPLETED'
  const retired = snapshot.experience.home.retiredAt !== null
  const steps = tasks.length + 1
  const stepsDone = done + (tourDone ? 1 : 0)
  return {
    tasks,
    done,
    total: tasks.length,
    tourDone,
    steps,
    stepsDone,
    firstOperation,
    progress: stepsDone / steps,
    retired,
    retiredBy: snapshot.experience.home.retiredBy,
    readyToRetire: !retired && tourDone && done === tasks.length,
  }
}

function retireIfComplete(s: OnboardingSnapshot, now: string) {
  const status = homeStatus(s)
  if (status.readyToRetire) s.experience.home = { retiredAt: now, retiredBy: 'COMPLETION' }
}

/** Pure reducer. Unknown or non-applicable task ids are ignored (idempotent). */
export function completeHomeTask(snapshot: OnboardingSnapshot, taskId: string, now: string): OnboardingSnapshot {
  const applicable = applicableTasks(profileFromSnapshot(snapshot)).some((t) => t.id === taskId)
  if (!applicable || snapshot.experience.checklist.completed.includes(taskId)) return snapshot
  const s = structuredClone(snapshot)
  s.experience.checklist = { completed: [...s.experience.checklist.completed, taskId], updatedAt: now }
  retireIfComplete(s, now)
  s.onboarding = { ...s.onboarding, version: s.onboarding.version + 1, updatedAt: now }
  return s
}

/** Called after training changes so finishing the tour last also retires Início. */
export function reconcileHome(snapshot: OnboardingSnapshot, now: string): OnboardingSnapshot {
  if (!homeStatus(snapshot).readyToRetire) return snapshot
  const s = structuredClone(snapshot)
  retireIfComplete(s, now)
  return s
}

export function retireHome(snapshot: OnboardingSnapshot, now: string): OnboardingSnapshot {
  if (snapshot.experience.home.retiredAt) return snapshot
  const s = structuredClone(snapshot)
  s.experience.home = { retiredAt: now, retiredBy: 'USER' }
  s.onboarding = { ...s.onboarding, version: s.onboarding.version + 1, updatedAt: now }
  return s
}

export function reactivateHome(snapshot: OnboardingSnapshot, now: string): OnboardingSnapshot {
  if (!snapshot.experience.home.retiredAt) return snapshot
  const s = structuredClone(snapshot)
  s.experience.home = { retiredAt: null, retiredBy: null }
  s.onboarding = { ...s.onboarding, version: s.onboarding.version + 1, updatedAt: now }
  return s
}

/**
 * First day after the system is assembled: counters from the demonstration seed (orders waiting,
 * low stock, unread notifications) would read as overdue work for a company that just arrived.
 * While this holds, the shell shows only the getting-started counter; the data stays one click away.
 */
export const SETTLING_IN_MS = 24 * 60 * 60 * 1000

export function isSettlingIn(snapshot: Pick<OnboardingSnapshot, 'experience'>, nowMs: number): boolean {
  if (snapshot.experience.home.retiredAt) return false
  const first = snapshot.experience.firstEntryAt
  if (!first) return true
  return nowMs - Date.parse(first) < SETTLING_IN_MS
}

/** Where `/erp` should land. */
export function homeRoute(snapshot: OnboardingSnapshot): '/erp' | '/erp/dashboard' {
  return snapshot.experience.home.retiredAt ? '/erp/dashboard' : '/erp'
}
