import type { OnboardingSnapshot } from './contracts'
import { MODULE_ORDER, createInitialSnapshot } from './domain'

/**
 * Fictitious, fully onboarded company used by the visual lab ("Explorar com empresa demo").
 * Name, people and transactions are invented. SeuMei is the product; this is a demo customer.
 * It goes through the same aggregate shape as a real onboarding, so the ERP never special-cases it.
 */
export const DEMO_COMPANY = {
  name: 'Fornalha Café & Rotisseria',
  slug: 'fornalha',
  city: 'São Paulo',
} as const

export function createDemoCompanySnapshot(ids: { tenantId: string; companyId: string }, now: string, version: number): OnboardingSnapshot {
  const s = createInitialSnapshot(ids, now)
  s.company = { ...s.company, name: DEMO_COMPANY.name, slug: DEMO_COMPANY.slug, status: 'ACTIVE', registrationDocument: '12.345.678/0001-90' }
  s.setup = {
    ...s.setup,
    businessType: 'FOOD',
    businessNiche: 'CAFE',
    operationModes: ['PHYSICAL', 'ONLINE'],
    operationType: 'HYBRID',
    localization: { city: DEMO_COMPANY.city, country: 'BR', currency: 'BRL', language: 'pt-BR', timezone: 'America/Sao_Paulo' },
    modules: [...MODULE_ORDER],
    recommendedModules: [...MODULE_ORDER],
    modulesSource: 'RECOMMENDED',
    // The demo shows the whole ecosystem: ERP + CRM + MatrizLib, with a few integrations chosen.
    apps: ['erp', 'crm', 'matrizlib'],
    integrations: ['whatsapp', 'ifood', 'pix'],
    appearance: { themeSystem: 'seumei', theme: 'balcao', layout: 'standard', colorMode: 'light' },
  }
  s.store = {
    ...s.store,
    storeSlug: DEMO_COMPANY.slug,
    displayName: 'Fornalha',
    displayNameInherited: false,
    draftPreset: 'SOFT_STUDIO',
    draftHeadline: 'Pão quente, café passado e frango assado de domingo',
    draftDescription: 'Café de bairro com fornada às 7h e às 16h. Peça pelo site e retire no balcão sem fila.',
    draftAnnouncement: 'Fornada nova às 16h',
    draftVersion: 1,
    setupLevel: 'CONFIGURED',
  }
  s.activation = { ...s.activation, selectedPlanId: 'FREE', effectivePlanId: 'FREE', status: 'ACTIVE', activatedAt: now }
  s.onboarding = {
    ...s.onboarding,
    mode: 'ADVANCED',
    version,
    currentStep: 'COMPLETED',
    completedSteps: ['IDENTITY', 'BUSINESS', 'OPERATION', 'LOCALIZATION', 'MODULES', 'INTEGRATIONS', 'APPS', 'APPEARANCE', 'STORE', 'STORE_LOOK', 'PLAN', 'REVIEW'],
    completedAt: now,
    updatedAt: now,
  }
  return s
}
