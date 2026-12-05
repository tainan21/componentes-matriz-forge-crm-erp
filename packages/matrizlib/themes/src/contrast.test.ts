import { describe, expect, it } from 'vitest'
import { contrastRatio } from './recipe'
import { THEME_SYSTEMS } from './registry'

const TEXT_MIN = 4.5
const ACCESSIBLE_TEXT_MIN = 7

const visibleThemes = THEME_SYSTEMS.flatMap((system) =>
  system.themes.filter((t) => !t.hidden && !t.locked).map((theme) => ({ system: system.id, theme })),
)

describe('theme contrast (WCAG)', () => {
  it('has themes to check', () => {
    expect(visibleThemes.length).toBeGreaterThan(0)
  })

  it('body text and primary buttons are readable in light and dark', () => {
    const failures: string[] = []
    for (const { system, theme } of visibleThemes) {
      const textMin = theme.accessibility ? ACCESSIBLE_TEXT_MIN : TEXT_MIN
      for (const [mode, s] of [
        ['claro', theme.swatch],
        ['escuro', theme.swatchDark],
      ] as const) {
        const checks: [string, string, string, number][] = [
          ['texto/fundo', s.foreground, s.background, textMin],
          ['texto/superfície', s.foreground, s.surface, textMin],
        ]
        if (s.accentForeground) checks.push(['botão primário', s.accentForeground, s.accent, TEXT_MIN])
        for (const [label, fg, bg, min] of checks) {
          const ratio = contrastRatio(fg, bg)
          if (!(ratio >= min)) failures.push(`${system}/${theme.id} (${mode}) ${label}: ${ratio.toFixed(2)} < ${min}`)
        }
      }
    }
    expect(failures).toEqual([])
  })
})
