import { describe, expect, it } from 'vitest'
import { brandThemeId, contrastRatio, findTheme, parseBrandThemeId, swatchFor, themeVars, visibleThemes } from '@matriz/themes'

const SEEDS = ['#ffeb3b', '#00e5ff', '#111111', '#f5f5f5', '#ff1744', '#7c4dff', '#2e7d32', '#ff9800', '#795548', '#9e9e9e']

describe('receitas de tema', () => {
  it('temas gerados existem por ofício e emitem variáveis completas', () => {
    const generated = visibleThemes().filter((t) => t.recipe)
    expect(generated.length).toBeGreaterThanOrEqual(12)
    for (const t of generated) {
      const vars = themeVars(t.id)
      for (const key of ['--paper', '--ink', '--primary', '--primary-foreground', '--radius', '--hard-shadow', '--type-display']) {
        expect(vars[key], `${t.id} ${key}`).toBeTruthy()
      }
    }
  })

  it('a cor da marca vira um tema com contraste garantido, qualquer que seja a cor', () => {
    for (const seed of SEEDS) {
      for (const neutral of ['neutro', 'quente', 'frio'] as const) {
        const id = brandThemeId(seed, neutral)
        expect(parseBrandThemeId(id)).toEqual({ seed, neutral })
        expect(findTheme('seumei', id)?.recipe).toBeTruthy()
        for (const scheme of ['light', 'dark'] as const) {
          const sw = swatchFor(id, scheme)
          expect(contrastRatio(sw.foreground, sw.background), `${id}/${scheme} texto`).toBeGreaterThanOrEqual(7)
          expect(contrastRatio(sw.accentForeground!, sw.accent), `${id}/${scheme} botão`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('ids inválidos não viram tema', () => {
    expect(parseBrandThemeId('marca-xyz')).toBeNull()
    expect(findTheme('seumei', 'marca-12345')).toBeUndefined()
  })
})
