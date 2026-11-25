import { describe, expect, it } from 'vitest'
import { METRIC_REQUIRES, metricAvailable, recommendedKpis } from '@/domain/erp/dashboard'
import { recommendModules } from '@/domain/onboarding/domain'
import type { BusinessNiche, BusinessType, ModuleKey, OperationMode } from '@/domain/onboarding/contracts'
import { ERP_FIRST_RUN } from '@/domain/tutorial/erp-manifest'
import { resolveTutorial } from '@matriz/blocks'
import { type BusinessProfile, impactOfDisabling, resolveExperience } from './capabilities'
import { applicableTasks } from './home'

function profile(businessType: BusinessType, niche: BusinessNiche | null, operationModes: OperationMode[], modules?: ModuleKey[], modulesOff: string[] = []): BusinessProfile {
  return { businessType, niche, operationModes, modules: modules ?? recommendModules(businessType, operationModes, niche), modulesOff }
}

describe('Business Experience Layer — profiles', () => {
  it('Restaurante com salão + delivery: cozinha, produção, fichas e retirada', () => {
    const x = resolveExperience(profile('FOOD', 'RESTAURANT', ['PHYSICAL', 'ON_SITE', 'ONLINE']))
    for (const c of ['food.kitchen', 'food.production', 'food.recipes', 'stock.ingredients', 'sales.pos', 'fulfillment.pickup'] as const) expect(x.has(c)).toBe(true)
    expect(x.vocabulary.catalog).toBe('Cardápio')
  })

  it('Moda com loja online: sem Cozinha mesmo com Pedidos (bug original)', () => {
    const x = resolveExperience(profile('RETAIL', 'FASHION', ['PHYSICAL', 'ONLINE']))
    expect(x.hasModule('orders')).toBe(true)
    expect(x.has('food.kitchen')).toBe(false)
    expect(x.has('food.recipes')).toBe(false)
    expect(x.has('stock.ingredients')).toBe(false)
    expect(x.whyUnavailable('food.kitchen')).toEqual({ kind: 'module-not-selected', module: 'restaurant' })
    expect(x.has('stock.inventory')).toBe(true)
    expect(x.has('sales.returns')).toBe(true)
  })

  it('Beleza: relacionamento e atendimento, sem cozinha, produção, retirada nem devolução', () => {
    const x = resolveExperience(profile('SERVICES', 'BEAUTY', ['ON_SITE']))
    expect(x.has('crm.relationships')).toBe(true)
    expect(x.has('sales.orders')).toBe(true)
    for (const c of ['food.kitchen', 'food.production', 'fulfillment.pickup', 'sales.returns'] as const) expect(x.has(c)).toBe(false)
    expect(x.whyUnavailable('sales.returns')).toEqual({ kind: 'profile', capability: 'sales.returns' })
    expect(x.vocabulary.item).toBe('serviço')
  })

  it('OTHER: núcleo neutro, nenhum vertical inferido', () => {
    const x = resolveExperience(profile('OTHER', null, ['PHYSICAL']))
    for (const c of ['food.kitchen', 'food.recipes', 'food.production', 'stock.ingredients'] as const) expect(x.has(c)).toBe(false)
    expect(x.has('catalog.products')).toBe(true)
  })

  it('escolha explícita vence a recomendação: OTHER que escolheu Restaurante ganha cozinha', () => {
    const x = resolveExperience(profile('OTHER', null, ['PHYSICAL'], ['catalog', 'orders', 'restaurant']))
    expect(x.has('food.kitchen')).toBe(true)
  })
})

describe('Business Experience Layer — desativação segura', () => {
  it('módulo desligado some e explica o motivo, sem confundir com não escolhido', () => {
    const p = profile('FOOD', 'RESTAURANT', ['PHYSICAL'], undefined, ['restaurant'])
    const x = resolveExperience(p)
    expect(x.has('food.kitchen')).toBe(false)
    expect(x.whyUnavailable('food.kitchen')).toEqual({ kind: 'module-off', module: 'restaurant' })
    expect(resolveExperience({ ...p, modulesOff: [] }).has('food.kitchen')).toBe(true)
  })

  it('prévia de impacto lista as capacidades dependentes', () => {
    const impact = impactOfDisabling(profile('FOOD', 'BAKERY', ['PHYSICAL']), 'restaurant')
    expect(impact).toEqual(expect.arrayContaining(['food.kitchen', 'food.recipes', 'food.production', 'stock.ingredients']))
    expect(impact).not.toContain('sales.orders')
  })
})

describe('surfaces consume the same resolver', () => {
  it('Início não conta ficha técnica para Moda', () => {
    const ids = applicableTasks(profile('RETAIL', 'FASHION', ['PHYSICAL', 'ONLINE'])).map((t) => t.id)
    expect(ids).not.toContain('restaurant.first-recipe')
    expect(ids).toContain('catalog.first-product')
  })

  it('tour de Moda não fala de cozinha; de Restaurante fala', () => {
    const fashion = resolveExperience(profile('RETAIL', 'FASHION', ['PHYSICAL', 'ONLINE']))
    const ids = resolveTutorial(ERP_FIRST_RUN, { modules: [...fashion.modules], businessType: 'RETAIL', homeRetired: false, capabilities: [...fashion.capabilities] }).map((s) => s.id)
    expect(ids).toContain('sell-counter')
    expect(ids).not.toContain('sell')
    expect(ids).toContain('catalog-plain')
    const food = resolveExperience(profile('FOOD', 'RESTAURANT', ['ON_SITE']))
    const foodIds = resolveTutorial(ERP_FIRST_RUN, { modules: [...food.modules], businessType: 'FOOD', homeRetired: false, capabilities: [...food.capabilities] }).map((s) => s.id)
    expect(foodIds).toContain('sell')
    expect(foodIds).not.toContain('sell-counter')
  })

  it('dashboard: métricas de cozinha indisponíveis fora de alimentação e sugestão só com disponíveis', () => {
    const x = resolveExperience(profile('RETAIL', 'GENERAL_STORE', ['PHYSICAL']))
    expect(metricAvailable('in_kitchen', x)).toBe(false)
    const kpis = recommendedKpis(x)
    expect(kpis.length).toBeLessThanOrEqual(4)
    expect(kpis.every((k) => metricAvailable(k, x))).toBe(true)
    expect(Object.keys(METRIC_REQUIRES)).toHaveLength(12)
  })
})
