import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { contrastPairsFor, DEFAULT_GRAMMAR, GRAMMARS, normalizeGrammar, selectableGrammars, type VoicePack, voiceOf } from './grammar'
import { contrastRatio } from './recipe'

const tokensCss = (name: string) => readFileSync(fileURLToPath(new URL(`../../tokens/css/${name}`, import.meta.url)), 'utf8')
const seumei = tokensCss('seumei.css')
const grammarCss = tokensCss('grammar.css')

type Scheme = 'light' | 'dark'

/** Declarations of the first block whose selector list starts with `selector`. */
function block(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector)
  if (start < 0) return {}
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.replace(/\s*!important\s*$/, '').trim()]))
}

/* ---------- tiny color math (sRGB hex ⇄ OKLab) to resolve `color-mix(in oklab, …)` ---------- */
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
function hexToOklab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLin(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function oklabToHex([L, A, B]: [number, number, number]): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return `#${rgb.map((c) => Math.round(Math.max(0, Math.min(1, toGam(c))) * 255).toString(16).padStart(2, '0')).join('')}`
}

/** Effective color tokens of tint × grammar × scheme, resolved to hex. */
function resolver(tint: string, grammar: string, scheme: Scheme) {
  const tokens = {
    ...block(seumei, ':root,\n[data-theme-scope] {'),
    ...(tint === 'balcao' ? {} : block(seumei, `:root[data-theme='${tint}']`)),
    ...block(grammarCss, `:root[data-grammar='${grammar}'],`),
  }
  const resolve = (v: string, depth = 0): string => {
    if (depth > 20) throw new Error(`cycle resolving ${v}`)
    v = v.trim()
    const ld = v.match(/^light-dark\(([^,]+),\s*([^)]+)\)$/)
    if (ld) return resolve(scheme === 'light' ? ld[1] : ld[2], depth + 1)
    const ref = v.match(/^var\((--[\w-]+)\)$/)
    if (ref) return resolve(tokens[ref[1]], depth + 1)
    const mix = v.match(/^color-mix\(in oklab,\s*(.+?)\s+(\d+(?:\.\d+)?)%,\s*(.+)\)$/)
    if (mix) {
      const p = Number(mix[2]) / 100
      const a = hexToOklab(resolve(mix[1], depth + 1))
      const b = hexToOklab(resolve(mix[3], depth + 1))
      return oklabToHex([a[0] * p + b[0] * (1 - p), a[1] * p + b[1] * (1 - p), a[2] * p + b[2] * (1 - p)])
    }
    if (/^#[0-9a-f]{6}$/i.test(v)) return v
    throw new Error(`unresolvable color value: ${v}`)
  }
  return (name: string) => resolve(`var(${name})`)
}

describe('registro de gramáticas', () => {
  it('tem as seis da especificação, mais as duas surpresas, com ids únicos', () => {
    const ids = GRAMMARS.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(expect.arrayContaining(['balcao', 'caderno', 'painel', 'vitrine', 'calmo', 'whatsapp']))
    expect(GRAMMARS.filter((g) => g.extra).map((g) => g.id)).toEqual(['lambe', 'cupom', 'boutique', 'oficina', 'lousa', 'fliperama', 'quintal'])
  })

  it('Balcão é o padrão e a primeira opção; WhatsApp é travada e fica fora dos seletores', () => {
    expect(DEFAULT_GRAMMAR).toBe('balcao')
    expect(selectableGrammars()[0].id).toBe('balcao')
    expect(GRAMMARS.find((g) => g.id === 'whatsapp')?.locked).toBe(true)
    expect(selectableGrammars().some((g) => g.locked)).toBe(false)
  })

  it('leitura tolerante: ausente, desconhecido ou travado viram Balcão', () => {
    for (const raw of [undefined, null, '', 'neon', 42, {}]) expect(normalizeGrammar(raw)).toBe('balcao')
    expect(normalizeGrammar('whatsapp')).toBe('balcao')
    expect(normalizeGrammar('whatsapp', { allowLocked: true })).toBe('whatsapp')
    expect(normalizeGrammar('painel')).toBe('painel')
  })

  it('toda gramática (menos a Balcão, que herda da tinta) tem bloco global e de escopo no CSS', () => {
    for (const g of GRAMMARS.filter((x) => x.id !== 'balcao')) {
      expect(grammarCss, g.id).toContain(`:root[data-grammar='${g.id}'],\n[data-grammar-scope='${g.id}'] {`)
    }
  })

  it('movimento reduzido zera durações e deslocamento em todas as gramáticas', () => {
    const reduced = grammarCss.slice(grammarCss.indexOf('@media (prefers-reduced-motion: reduce)'))
    for (const t of ['--motion-fast', '--motion-base', '--motion-slow', '--motion-drawer', '--button-lift', '--button-press']) expect(reduced).toMatch(new RegExp(`${t}: 0(ms|px) !important`))
    expect(grammarCss).toContain(":root[data-motion='reduced']")
  })
})

describe('voice packs', () => {
  const KEYS: (keyof VoicePack)[] = ['saved', 'created', 'removed', 'error', 'retry', 'emptyTitle', 'emptyHint', 'confirmTitle', 'confirm', 'cancel', 'undo', 'dismiss', 'loadError']

  it('toda gramática preenche todas as falas de sistema', () => {
    for (const g of GRAMMARS) {
      for (const k of KEYS) {
        const v = g.voice[k]
        const text = typeof v === 'function' ? v('venda') : v
        expect(text.trim().length, `${g.id}.${k}`).toBeGreaterThan(0)
      }
    }
  })

  it('Balcão mantém as falas atuais do produto (zero mudança no padrão)', () => {
    const v = voiceOf('balcao')
    expect(v.created('venda')).toBe('Venda registrada.')
    expect(v.dismiss).toBe('Dispensar')
    expect(v.loadError).toBe('Não conseguimos carregar agora')
    expect(v.undo).toBe('Desfazer')
  })

  it('o tom muda por gramática, como na tabela da especificação', () => {
    expect(voiceOf('caderno').saved('venda')).toBe('Pronto, anotamos sua venda.')
    expect(voiceOf('painel').created('venda')).toMatch(/^OK · VENDA/)
    expect(voiceOf('vitrine').created('venda')).toBe('Mais uma venda!')
    expect(voiceOf('calmo').created('venda')).toBe('Sua venda foi salva com sucesso.')
    expect(voiceOf('whatsapp').created('venda')).toBe('Venda enviada ✓')
  })

  it('concorda em gênero com o substantivo', () => {
    expect(voiceOf('balcao').created('cliente')).toBe('Cliente registrado.')
    expect(voiceOf('balcao').emptyTitle('venda')).toBe('Nenhuma venda ainda')
    expect(voiceOf('calmo').saved('produto')).toBe('Seu produto foi salvo com sucesso.')
    expect(voiceOf('painel').saved('venda')).toBe('OK · VENDA SALVA')
  })

  it('id desconhecido cai na voz do Balcão', () => {
    expect(voiceOf('???')).toBe(voiceOf('balcao'))
    expect(voiceOf(undefined)).toBe(voiceOf('balcao'))
  })
})

describe('contraste por gramática × modo (teste puro sobre os tokens)', () => {
  const combos = GRAMMARS.flatMap((g) => (['light', 'dark'] as const).map((scheme) => ({ g, scheme, tint: g.defaults.tint ?? 'balcao' })))

  it('cobre as 12 combinações da especificação (6 gramáticas × claro/escuro) e as surpresas', () => {
    expect(combos.filter((c) => !c.g.extra)).toHaveLength(12)
    expect(combos).toHaveLength(GRAMMARS.length * 2)
  })

  it.each(combos.map((c) => [`${c.g.id} · ${c.scheme}`, c] as const))('%s passa o alvo (AA; AAA no Calmo)', (_, { g, scheme, tint }) => {
    const color = resolver(tint, g.id, scheme)
    for (const pair of contrastPairsFor(g)) {
      const ratio = contrastRatio(color(pair.fg), color(pair.bg))
      expect(ratio, `${g.id}/${scheme}/${pair.id} ${color(pair.fg)} × ${color(pair.bg)}`).toBeGreaterThanOrEqual(pair.min)
    }
  })

  it('Calmo exige AAA (7:1) em todos os pares', () => {
    const calmo = GRAMMARS.find((g) => g.id === 'calmo')!
    expect(contrastPairsFor(calmo).every((p) => p.min === 7)).toBe(true)
  })
})

describe('WhatsApp (travada)', () => {
  it('tokens de gramática congelados em snapshot', () => {
    expect(block(grammarCss, ":root[data-grammar='whatsapp'],")).toMatchSnapshot()
  })

  it('só é pintada junto com a tinta travada wppcrm', () => {
    expect(GRAMMARS.find((g) => g.id === 'whatsapp')?.defaults.tint).toBe('wppcrm')
  })
})
