import { describe, expect, it } from 'vitest'
import { ImportManifestSchema, catalogMatch, classifyComponent, findBusinessTerms, mapToken } from './contract'

const known = new Set(['--primary', '--primary-foreground', '--background', '--foreground', '--border', '--card', '--radius'])

describe('intake contract', () => {
  it('matches catalog by exact name and suffix, longest key first', () => {
    expect(catalogMatch('Button')?.target).toContain('Button')
    expect(catalogMatch('PlanDialog')?.key).toBe('dialog')
    expect(catalogMatch('MembersDataTable')?.key).toBe('datatable')
    expect(catalogMatch('Agenda')).toBeNull()
  })

  it('classifies screens, reusable pieces and business components', () => {
    expect(classifyComponent({ name: 'AlunosPage', path: 'src/pages/alunos.tsx', businessTerms: ['aluno'] })).toMatchObject({ layer: 'app', decision: 'keep-local' })
    expect(classifyComponent({ name: 'Button', path: 'src/ui/button.tsx', businessTerms: [] })).toMatchObject({ decision: 'reuse', layer: 'primitives' })
    expect(classifyComponent({ name: 'AlunoCard', path: 'src/components/aluno-card.tsx', businessTerms: ['aluno'] })).toMatchObject({ decision: 'adapt', layer: 'product-ui' })
    expect(classifyComponent({ name: 'WeekStrip', path: 'src/components/week-strip.tsx', businessTerms: [] })).toMatchObject({ decision: 'promote', layer: 'blocks' })
  })

  it('maps tokens: exact name, then role (for review), else new', () => {
    expect(mapToken('--primary', known)).toEqual({ target: '--primary', status: 'mapped' })
    expect(mapToken('--brand-500', known)).toEqual({ target: '--primary', status: 'review' })
    expect(mapToken('--color-text', known)).toEqual({ target: '--foreground', status: 'review' })
    expect(mapToken('--gym-energy', known)).toEqual({ target: null, status: 'new' })
  })

  it('finds business words with word boundaries', () => {
    expect(findBusinessTerms('const aluno = 1; // treino de força')).toEqual(['aluno', 'treino'])
    expect(findBusinessTerms('const planoDeFundo = 1')).toEqual([])
  })

  it('rejects promoting business components into generic layers', () => {
    const base = { version: 1 as const, source: { name: 'academia', framework: 'next', styling: [], scannedAt: '2026-11-12' }, product: 'academia', tokens: [], themes: [] }
    const bad = ImportManifestSchema.safeParse({ ...base, components: [{ name: 'TreinoTimer', path: 'a.tsx', layer: 'blocks', decision: 'promote', matrizTarget: null, businessTerms: ['treino'], uiDeps: [] }] })
    expect(bad.success).toBe(false)
    const ok = ImportManifestSchema.safeParse({ ...base, components: [{ name: 'Timer', path: 'a.tsx', layer: 'blocks', decision: 'promote', matrizTarget: null, businessTerms: [], uiDeps: [] }] })
    expect(ok.success).toBe(true)
  })
})
