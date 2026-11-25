import { type ThemeDefinition, visibleThemes } from '@matriz/themes'

/** Small, dependency-free color math for explainable suggestions. No AI, no network. */

export interface Rgb {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
}

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255]
  const max = Math.max(rr, gg, bb)
  const min = Math.min(rr, gg, bb)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === rr ? (gg - bb) / d + (gg < bb ? 6 : 0) : max === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4
  return { h: h * 60, s, l }
}

function luminance({ r, g, b }: Rgb) {
  const [a, c, d] = [r, g, b].map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * a + 0.7152 * c + 0.0722 * d
}

export function contrastRatio(a: string, b: string): number {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  if (!x || !y) return 1
  const [hi, lo] = [luminance(x), luminance(y)].sort((m, n) => n - m)
  return (hi + 0.05) / (lo + 0.05)
}

const HUE_NAMES: [number, string][] = [
  [15, 'vermelho'],
  [40, 'laranja'],
  [65, 'amarelo'],
  [160, 'verde'],
  [195, 'turquesa'],
  [250, 'azul'],
  [290, 'violeta'],
  [335, 'rosa'],
  [360, 'vermelho'],
]

export function colorName(hex: string): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return 'cor'
  const { h, s, l } = rgbToHsl(rgb)
  if (s < 0.12) return l < 0.25 ? 'preto' : l > 0.85 ? 'branco' : 'cinza'
  if (l < 0.3 && h > 15 && h < 50) return 'marrom'
  return HUE_NAMES.find(([max]) => h < max)?.[1] ?? 'cor'
}

/**
 * Dominant colors from raw RGBA pixels (canvas). Near-white/near-black/transparent pixels are
 * ignored so the logo's background doesn't win. Buckets in 4 bits per channel.
 */
export function dominantColors(pixels: Uint8ClampedArray, max = 4): { hex: string; weight: number }[] {
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>()
  let total = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
    if (a < 128) continue
    const { s, l } = rgbToHsl({ r, g, b })
    if (l > 0.94 || l < 0.06 || (s < 0.08 && l > 0.85)) continue
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const cur = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 }
    cur.r += r
    cur.g += g
    cur.b += b
    cur.n += 1
    buckets.set(key, cur)
    total += 1
  }
  if (!total) return []
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n)
  const out: { hex: string; weight: number; hsl: ReturnType<typeof rgbToHsl> }[] = []
  for (const bk of sorted) {
    const rgb = { r: bk.r / bk.n, g: bk.g / bk.n, b: bk.b / bk.n }
    const hsl = rgbToHsl(rgb)
    // Merge visually similar colors: keep the first, more frequent one.
    if (out.some((o) => Math.min(Math.abs(o.hsl.h - hsl.h), 360 - Math.abs(o.hsl.h - hsl.h)) < 18 && Math.abs(o.hsl.l - hsl.l) < 0.18)) continue
    out.push({ hex: rgbToHex(rgb), weight: bk.n / total, hsl })
    if (out.length >= max) break
  }
  return out.map(({ hex, weight }) => ({ hex, weight }))
}

export interface PaletteSuggestion {
  theme: ThemeDefinition
  score: number
  reason: string
  /** Complementary palette shown to the admin. Informational: themes are never rewritten. */
  palette: { role: string; hex: string }[]
}

function hueDistance(a: number, b: number) {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** Ranks official themes by how well their action color and mood fit the logo colors. */
export function suggestThemesFromColors(colors: { hex: string; weight: number }[], limit = 3): PaletteSuggestion[] {
  const main = colors[0]
  if (!main) return []
  const mainRgb = hexToRgb(main.hex)!
  const mainHsl = rgbToHsl(mainRgb)
  const neutralLogo = mainHsl.s < 0.15
  const ranked = visibleThemes()
    .filter((t) => !t.accessibility)
    .map((t) => {
      const accent = rgbToHsl(hexToRgb(t.swatch.accent)!)
      const support = t.swatch.support ? rgbToHsl(hexToRgb(t.swatch.support)!) : null
      let score: number
      let why: string
      if (neutralLogo) {
        score = accent.s < 0.15 ? 1 : t.traits?.depth === 'contorno' ? 0.7 : 0.3
        why = `Sua logo é sóbria (${colorName(main.hex)}). ${t.label} deixa a marca respirar com neutros e ${accent.s < 0.15 ? 'ação em tinta' : 'um acento discreto'}.`
      } else {
        const d = hueDistance(mainHsl.h, accent.h)
        const comp = support ? hueDistance(mainHsl.h, support.h) : 180
        const harmony = Math.max(1 - d / 90, 1 - comp / 60, 1 - hueDistance((mainHsl.h + 180) % 360, accent.h) / 50, 0)
        score = harmony * (accent.s < 0.15 ? 0.4 : 1)
        why =
          d < 40
            ? `A cor dominante da logo é ${colorName(main.hex)}, a mesma família da cor de ação de ${t.label}.`
            : hueDistance((mainHsl.h + 180) % 360, accent.h) < 50
              ? `${t.label} usa ${colorName(t.swatch.accent)}, complementar ao ${colorName(main.hex)} da logo: a marca se destaca sem brigar com a interface.`
              : `O ${colorName(main.hex)} da logo conversa com o tom de apoio de ${t.label}.`
      }
      const second = colors[1]?.hex
      const comp = rgbToHex(hslToRgb((mainHsl.h + 180) % 360, Math.min(0.55, mainHsl.s), 0.45))
      return {
        theme: t,
        score,
        reason: why,
        palette: [
          { role: 'Marca', hex: main.hex },
          ...(second ? [{ role: 'Apoio da logo', hex: second }] : []),
          { role: 'Complementar', hex: comp },
          { role: `Ação em ${t.label}`, hex: t.swatch.accent },
        ],
      }
    })
    .sort((a, b) => b.score - a.score)
  return ranked.slice(0, limit)
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }
}
