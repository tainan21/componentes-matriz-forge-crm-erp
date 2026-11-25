import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from './color'
import { DEFAULT_THEME, THEME_COLLECTIONS, findTheme, isRegisteredTheme, normalizeAppearance, swatchFor, themesByCollection, visibleThemes } from '@matriz/themes'

const css = readFileSync(fileURLToPath(new URL('../../../../../../packages/matrizlib/tokens/css/seumei.css', import.meta.url)), 'utf8')

const contrast = contrastRatio

describe('biblioteca de temas v3', () => {
  it('preserva os IDs antigos (inclusive o legado oculto)', () => {
    for (const id of ['balcao', 'feira', 'contraste', 'madrugada']) expect(isRegisteredTheme('seumei', id)).toBe(true)
    expect(visibleThemes().some((t) => t.id === 'madrugada')).toBe(false)
  })
  it('oferece uma coleção ampla, organizada em estantes', () => {
    expect(visibleThemes().length).toBeGreaterThanOrEqual(13)
    const groups = themesByCollection()
    expect(groups.map((g) => g.collection.id)).toEqual(THEME_COLLECTIONS.map((c) => c.id))
    expect(groups.reduce((a, g) => a + g.themes.length, 0)).toBe(visibleThemes().length)
  })
  it('todo tema visível tem bloco CSS próprio (data-theme e data-theme-scope)', () => {
    for (const t of visibleThemes()) {
      if (t.id === DEFAULT_THEME.theme || t.recipe) continue
      expect(css).toContain(`:root[data-theme='${t.id}']`)
      expect(css).toContain(`[data-theme-scope='${t.id}']`)
    }
  })
  it('texto e botão principal atingem WCAG AA no claro e no escuro', () => {
    for (const t of visibleThemes()) {
      for (const scheme of ['light', 'dark'] as const) {
        const sw = swatchFor(t.id, scheme)
        expect(contrast(sw.foreground, sw.background), `${t.id}/${scheme} texto`).toBeGreaterThanOrEqual(7)
        expect(contrast(sw.foreground, sw.surface), `${t.id}/${scheme} card`).toBeGreaterThanOrEqual(7)
        expect(sw.accentForeground, `${t.id}/${scheme} accentForeground`).toBeTruthy()
        expect(contrast(sw.accentForeground!, sw.accent), `${t.id}/${scheme} botão`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('alto contraste é uma opção real de acessibilidade (AAA)', () => {
    const t = findTheme('seumei', 'contraste')!
    expect(t.accessibility).toBe(true)
    expect(contrast(t.swatch.foreground, t.swatch.background)).toBeGreaterThanOrEqual(20)
  })
})

/**
 * Theme persistence: the appearance saved in the onboarding snapshot is read on the server
 * (domain/theme/preferences.ts) and rendered as data-theme/data-mode on <html>, so the first
 * paint already has the right palette. These checks guard the normalization that runs there.
 */
describe('temas', () => {
  it('tema legado Madrugada vira Balcão escuro (sem perder a escolha de modo escuro)', () => {
    expect(normalizeAppearance('madrugada', 'light')).toEqual({ theme: 'balcao', colorMode: 'dark' })
  })
  it('modo sistema é preservado', () => {
    expect(normalizeAppearance(DEFAULT_THEME.theme, 'system').colorMode).toBe('system')
  })
  it('todo tema visível tem paleta clara e escura completas', () => {
    for (const t of visibleThemes()) {
      expect(findTheme(DEFAULT_THEME.themeSystem, t.id)).toBeTruthy()
      for (const scheme of ['light', 'dark'] as const) {
        const sw = swatchFor(t.id, scheme)
        expect(sw.background).toMatch(/\S/)
        expect(sw.foreground).toMatch(/\S/)
        expect(sw.background).not.toBe(sw.foreground)
      }
    }
  })
})
