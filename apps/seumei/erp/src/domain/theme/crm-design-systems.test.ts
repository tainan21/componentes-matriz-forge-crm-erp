import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { findTheme, isLockedTheme, isRegisteredTheme, swatchFor, themesByCollection, visibleThemes } from '@matriz/themes'
import { contrastRatio } from './color'
import { companyLook } from './policy'

const css = readFileSync(fileURLToPath(new URL('../../../../../../packages/matrizlib/tokens/css/seumei.css', import.meta.url)), 'utf8')

/** Token declarations of one `[data-theme]` block, as `name: light | dark`. */
function tokensOf(theme: string): Record<string, string> {
  const start = css.indexOf(`:root[data-theme='${theme}']`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => {
      const pair = v.match(/^light-dark\(([^,]+),\s*([^)]+)\)$/)
      return [k, pair ? `${pair[1].trim()} | ${pair[2].trim()}` : v.trim()]
    }),
  )
}

const pick = (v: string, scheme: 'light' | 'dark') => (v.includes(' | ') ? v.split(' | ')[scheme === 'light' ? 0 : 1] : v)

describe('design systems do CRM', () => {
  it('wppcrm é travado: registrado, fora dos pickers e recusado como tema da empresa ou pessoal', () => {
    expect(findTheme('seumei', 'wppcrm')?.locked).toBe(true)
    expect(isLockedTheme('wppcrm')).toBe(true)
    expect(isRegisteredTheme('seumei', 'wppcrm')).toBe(false)
    expect(visibleThemes().some((t) => t.id === 'wppcrm')).toBe(false)
    expect(themesByCollection().flatMap((g) => g.themes).some((t) => t.id === 'wppcrm')).toBe(false)
  })

  it('wppcrm tem bloco próprio de tokens (claro e escuro) congelado em snapshot', () => {
    expect(css).toContain(`[data-theme-scope='wppcrm']`)
    expect(tokensOf('wppcrm')).toMatchSnapshot()
  })

  it('o swatch do registro espelha os tokens congelados', () => {
    const t = tokensOf('wppcrm')
    for (const scheme of ['light', 'dark'] as const) {
      const sw = swatchFor('wppcrm', scheme)
      expect(sw.background).toBe(pick(t['--paper'], scheme))
      expect(sw.foreground).toBe(pick(t['--ink'], scheme))
      expect(sw.accent).toBe(pick(t['--primary'], scheme))
    }
  })

  it('wppcrm passa AA em texto, botão e no verde WhatsApp de texto (whatsapp-strong)', () => {
    const t = tokensOf('wppcrm')
    for (const scheme of ['light', 'dark'] as const) {
      const v = (k: string) => pick(t[k], scheme)
      expect(contrastRatio(v('--ink'), v('--paper')), `${scheme} texto`).toBeGreaterThanOrEqual(7)
      expect(contrastRatio(v('--muted-foreground'), v('--paper')), `${scheme} texto suave`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(v('--primary-foreground'), v('--primary')), `${scheme} botão`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(v('--whatsapp-strong'), v('--paper')), `${scheme} whatsapp-strong/papel`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(v('--whatsapp-strong'), v('--card')), `${scheme} whatsapp-strong/card`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(v('--ink'), v('--bubble-out')), `${scheme} bolha enviada`).toBeGreaterThanOrEqual(7)
      for (const status of ['--success', '--destructive', '--info', '--warning']) expect(contrastRatio(v(status), v('--card')), `${scheme} ${status}`).toBeGreaterThanOrEqual(scheme === 'light' && status === '--warning' ? 4.5 : 3)
    }
  })

  it('o verde WhatsApp puro em texto pequeno não passa AA no claro (por isso existe a variante strong)', () => {
    const t = tokensOf('wppcrm')
    expect(contrastRatio(pick(t['--whatsapp'], 'light'), pick(t['--paper'], 'light'))).toBeLessThan(4.5)
  })

  it('aparência salva com wppcrm volta ao padrão (nunca vaza para o ERP)', () => {
    expect(companyLook({ theme: 'wppcrm', colorMode: 'light', layout: 'standard' }).theme).not.toBe('wppcrm')
  })
})
