import { describe, expect, it } from 'vitest'
import { type BusinessProfile, resolveExperience } from '@/domain/experience/capabilities'
import { recommendModules } from '@/domain/onboarding/domain'
import { INTEGRATIONS } from '@/domain/onboarding/integrations'
import { createSeed } from '@/mocks/seed'
import { upgradeErpState } from '@/mocks/upgrade'
import type { ConnectedApp } from './connected'
import { type LegacyIntegration, connectorStatus, connectorsPausedBy, manifestFor, resolveConnectors, unifyLegacyIntegrations } from './connectors'

const restaurant = (modulesOff: string[] = []): BusinessProfile => ({
  businessType: 'FOOD',
  niche: 'RESTAURANT',
  operationModes: ['PHYSICAL', 'ONLINE'],
  modules: recommendModules('FOOD', ['PHYSICAL', 'ONLINE'], 'RESTAURANT'),
  modulesOff,
})

const app = (id: string, extra: Partial<ConnectedApp> = {}): ConnectedApp => ({ id, account: 'Conta demo', connectedAt: '2026-11-01T10:00:00.000Z', sync: {}, logs: [], ...extra })

describe('Connector manifest', () => {
  it('every catalog integration has a manifest with a data contract', () => {
    for (const i of INTEGRATIONS) {
      const m = manifestFor(i.id)
      expect(m, i.id).not.toBeNull()
      expect(m!.contract.length).toBeGreaterThan(10)
      // Whatever enters the ERP has the ERP as owner of record (provider-only data stays at the provider).
      for (const r of m!.writes) if (m!.owner[r] !== undefined && r !== 'campaigns' && r !== 'messages') expect(m!.owner[r], `${i.id} → ${r}`).toBe('erp')
    }
  })

  it('iFood needs Pedidos and lights up the Kitchen when present', () => {
    const m = manifestFor('ifood')!
    expect(m.requires).toEqual(['sales.orders'])
    expect(m.enhances).toContain('food.kitchen')
    expect(m.surface).toBe('workspace')
  })

  it('unknown ids have no manifest', () => {
    expect(manifestFor('nope')).toBeNull()
  })
})

describe('Connector lifecycle', () => {
  const on = resolveExperience(restaurant())

  it('available → selected → operating', () => {
    expect(connectorStatus('ifood', { experience: on, installations: [], selected: [] }).state).toBe('available')
    expect(connectorStatus('ifood', { experience: on, installations: [], selected: ['ifood'] }).state).toBe('selected')
    expect(connectorStatus('ifood', { experience: on, installations: [app('ifood')], selected: [] }).state).toBe('operating')
  })

  it('switching Vendas off pauses iFood with the reason, and switching it back resumes without losing the installation', () => {
    const installations = [app('ifood', { sync: { orders: true, menu: false } })]
    const off = resolveExperience(restaurant(['orders']))
    const paused = connectorStatus('ifood', { experience: off, installations, selected: [] })
    expect(paused.state).toBe('paused')
    expect(paused.missing).toBe('sales.orders')
    expect(paused.reason).toEqual({ kind: 'module-off', module: 'orders' })
    const back = connectorStatus('ifood', { experience: on, installations, selected: [] })
    expect(back.state).toBe('operating')
    expect(back.activeSync).toBe(2)
  })

  it('impact preview lists exactly the connectors that would pause', () => {
    const installations = [app('ifood'), app('google-business'), app('whatsapp')]
    const off = resolveExperience(restaurant(['orders']))
    expect(connectorsPausedBy(on, off, installations)).toEqual(['ifood'])
  })

  it('error and needs-setup are distinct states', () => {
    expect(connectorStatus('ifood', { experience: on, installations: [app('ifood', { lastError: { at: 'x', message: 'falhou' } })], selected: [] }).state).toBe('error')
    expect(connectorStatus('ifood', { experience: on, installations: [app('ifood', { sync: { orders: false, menu: false, pause: false } })], selected: [] }).state).toBe('needs-setup')
  })

  it('a paused requirement wins over an error (fix the cause first)', () => {
    const off = resolveExperience(restaurant(['orders']))
    expect(connectorStatus('ifood', { experience: off, installations: [app('ifood', { lastError: { at: 'x', message: 'falhou' } })], selected: [] }).state).toBe('paused')
  })

  it('resolveConnectors covers the whole catalog and lists only installed ones', () => {
    const r = resolveConnectors({ experience: on, installations: [app('whatsapp')], selected: [] })
    expect(r.all).toHaveLength(INTEGRATIONS.length)
    expect(r.installed.map((s) => s.id)).toEqual(['whatsapp'])
    expect(r.of('whatsapp').installed).toBe(true)
  })
})

describe('Legacy registry unification', () => {
  const legacy: LegacyIntegration[] = [
    { id: 'whatsapp', status: 'demo', connectedAt: '2026-10-01T00:00:00.000Z', logs: [{ at: '2026-10-01T00:00:00.000Z', text: 'ok', tone: 'danger' }] },
    { id: 'payments', status: 'coming_soon', connectedAt: null, logs: [] },
    { id: 'accounting', status: 'demo', connectedAt: null, logs: [] },
    { id: 'crm_app', status: 'demo', connectedAt: null, logs: [] },
  ]

  it('folds demo records into the installation registry, skipping crm_app and non-demo', () => {
    const out = unifyLegacyIntegrations(legacy, [])
    expect(out.map((a) => a.id)).toEqual(['whatsapp', 'accounting'])
    expect(out[0].logs[0].tone).toBe('warning')
  })

  it('is idempotent and never overrides an existing installation', () => {
    const existing = [app('whatsapp', { account: 'Minha conta' })]
    const once = unifyLegacyIntegrations(legacy, existing)
    const twice = unifyLegacyIntegrations(legacy, once)
    expect(twice).toEqual(once)
    expect(once.find((a) => a.id === 'whatsapp')?.account).toBe('Minha conta')
  })

  it('WhatsApp ends up with a single status: the seed upgrade leaves one registry', () => {
    const state = upgradeErpState(createSeed(Date.parse('2026-11-20T12:00:00.000Z')), '2026-11-20T12:00:00.000Z')
    expect(state.integrationsUnifiedAt).toBeTruthy()
    const ids = (state.connectedApps ?? []).map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    // Upgrading again (another tab, reload) changes nothing, and a later disconnect is not undone.
    const disconnected = { ...state, connectedApps: [] }
    expect(upgradeErpState(disconnected, 'later').connectedApps).toEqual([])
  })
})
