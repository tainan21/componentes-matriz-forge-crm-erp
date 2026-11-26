import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { RoleId } from '@/mocks/types'
import {
  CRM_EXPERIENCES,
  CRM_NAV,
  type CrmRole,
  bottomNavItems,
  crmHome,
  crmNavLabel,
  crmRoleOf,
  crmThemeFor,
  defaultExperienceFor,
  effectiveExperience,
  railSplit,
  visibleNav,
} from './experience'

const APP = fileURLToPath(new URL('../../../app', import.meta.url))
const ROLES: CrmRole[] = ['atendente', 'vendedor', 'gestor']
const pageFor = (href: string) => `${APP}${href.split('?')[0]}/page.tsx`

describe('experiência do CRM por pessoa', () => {
  it('papéis do Hub viram papéis do CRM', () => {
    const map: Record<RoleId, CrmRole> = { owner: 'gestor', manager: 'gestor', attendant: 'atendente', cashier: 'atendente', kitchen: 'vendedor', stock: 'vendedor' }
    for (const [role, crm] of Object.entries(map)) expect(crmRoleOf({ role: role as RoleId })).toBe(crm)
  })

  it('decisão 2: atendente começa no WhatsApp; vendedor e gestor no Padrão', () => {
    expect(defaultExperienceFor('atendente')).toBe('whatsapp')
    expect(defaultExperienceFor('vendedor')).toBe('matriz')
    expect(defaultExperienceFor('gestor')).toBe('matriz')
  })

  it('a escolha da pessoa vence o padrão do papel; lixo salvo cai no padrão', () => {
    expect(effectiveExperience('whatsapp', 'gestor')).toEqual({ experience: 'whatsapp', source: 'escolha' })
    expect(effectiveExperience(undefined, 'atendente')).toEqual({ experience: 'whatsapp', source: 'papel' })
    expect(effectiveExperience('qualquer', 'gestor')).toEqual({ experience: 'matriz', source: 'papel' })
  })

  it('WhatsApp aplica o wppcrm travado; Padrão herda o tema do ERP', () => {
    expect(crmThemeFor('whatsapp', 'pitanga')).toBe('wppcrm')
    expect(crmThemeFor('matriz', 'pitanga')).toBe('pitanga')
  })
})

describe('mesmas rotas e funções nas duas experiências', () => {
  it('para cada papel, as duas experiências mostram exatamente os mesmos destinos', () => {
    for (const role of ROLES) {
      const all = visibleNav(role).map((i) => i.href)
      const { primary, more } = railSplit(role)
      expect([...primary, ...more].map((i) => i.href).sort()).toEqual([...all].sort())
    }
  })

  it('toda rota do CRM marcada como pronta existe como página (sem link morto)', () => {
    for (const item of CRM_NAV.filter((i) => i.ready)) expect(existsSync(pageFor(item.href)), item.href).toBe(true)
  })

  it('toda rota pronta tem rótulo nas duas experiências', () => {
    for (const item of CRM_NAV.filter((i) => i.ready))
      for (const x of CRM_EXPERIENCES) expect(crmNavLabel(item, x).trim().length, `${item.id}/${x}`).toBeGreaterThan(0)
  })

  it('vocabulário do WhatsApp só troca rótulos', () => {
    const customers = CRM_NAV.find((i) => i.id === 'crm-customers')!
    expect(crmNavLabel(customers, 'matriz')).toBe('Contatos')
    expect(crmNavLabel(customers, 'whatsapp')).toBe('Clientes')
  })

  it('a navegação inferior tem no máximo 4 destinos do próprio CRM', () => {
    for (const role of ROLES)
      for (const x of CRM_EXPERIENCES) {
        const items = bottomNavItems(role, x)
        expect(items.length).toBeLessThanOrEqual(4)
        expect(items.every((i) => i.owner === 'crm')).toBe(true)
      }
  })

  it('início cai no Painel enquanto a rota preferida não existe', () => {
    expect(crmHome('matriz', 'gestor')).toBe('/crm')
    const inbox = CRM_NAV.find((i) => i.id === 'crm-inbox')!
    expect(crmHome('whatsapp', 'atendente')).toBe(inbox.ready ? '/crm/inbox' : '/crm')
  })
})

describe('papéis', () => {
  it('atendente não vê o funil; vendedor e gestor veem', () => {
    expect(visibleNav('atendente').some((i) => i.id === 'crm-pipeline')).toBe(false)
    expect(visibleNav('vendedor').some((i) => i.id === 'crm-pipeline')).toBe(true)
    expect(visibleNav('gestor').some((i) => i.id === 'crm-pipeline')).toBe(true)
  })

  it('o gestor vê tudo o que está pronto', () => {
    expect(visibleNav('gestor').length).toBe(CRM_NAV.filter((i) => i.ready).length)
  })

  it('áreas um-para-muitos do CRM apontam para o ERP', () => {
    for (const item of CRM_NAV.filter((i) => i.owner === 'erp')) expect(item.href.startsWith('/erp')).toBe(true)
    for (const item of CRM_NAV.filter((i) => i.owner === 'crm')) expect(item.href.startsWith('/crm')).toBe(true)
  })
})
