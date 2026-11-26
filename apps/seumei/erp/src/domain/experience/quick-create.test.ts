import { describe, expect, it } from 'vitest'
import { QUICK_CREATE, quickCreateEntries } from './quick-create'

const all = { has: () => true }
const none = { has: () => false }

describe('um "+ Criar" para os dois apps', () => {
  it('o mesmo registro serve ERP e CRM, cada entrada no app dono', () => {
    for (const e of QUICK_CREATE) expect(e.href.startsWith(`/${e.app}`)).toBe(true)
  })

  it('entradas do ERP seguem o resolver único', () => {
    expect(quickCreateEntries({ experience: none, crmInstalled: false, crmRole: 'gestor' })).toEqual([])
    expect(quickCreateEntries({ experience: all, crmInstalled: false, crmRole: 'gestor' }).every((e) => e.app === 'erp')).toBe(true)
  })

  it('entradas do CRM exigem o CRM instalado e respeitam o papel', () => {
    const gestor = quickCreateEntries({ experience: none, crmInstalled: true, crmRole: 'gestor' }).map((e) => e.id)
    const atendente = quickCreateEntries({ experience: none, crmInstalled: true, crmRole: 'atendente' }).map((e) => e.id)
    expect(gestor).toEqual(['crm.deal', 'crm.task'])
    expect(atendente).toEqual(['crm.task'])
  })
})
