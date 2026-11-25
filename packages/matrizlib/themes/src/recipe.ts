/**
 * Theme recipes: a theme is ~6 decisions, not 40 hand-picked colors.
 *
 * Layer 1 (primitives)  — OKLCH ramps generated from one seed color + a neutral family.
 * Layer 2 (semantic)    — the existing token contract (--paper, --primary, --elev-2…), emitted as light-dark().
 * Layer 3 (component)   — shape/depth/type/motion axes that components read (--radius, --hard-shadow, --type-display…).
 *
 * Contrast is enforced by construction: text ≥ 7:1 on surfaces and primary buttons ≥ 4.5:1.
 */

export type RecipeNeutral = 'quente' | 'frio' | 'neutro'
export type RecipeShape = 'reto' | 'equilibrado' | 'macio'
export type RecipeDepth = 'contorno' | 'suave' | 'carimbo'
export type RecipeType = 'grotesca' | 'sans' | 'serifa' | 'mono'
export type RecipeMotion = 'ágil' | 'equilibrado' | 'calmo'

export interface ThemeRecipe {
  seed: string
  neutral: RecipeNeutral
  shape: RecipeShape
  depth: RecipeDepth
  type: RecipeType
  motion: RecipeMotion
}

export interface RecipePalette {
  paper: string
  card: string
  ink: string
  primary: string
  primaryForeground: string
  support: string
}

type Oklch = { l: number; c: number; h: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function hexToLinear(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
}

function linearToOklch([r, g, b]: [number, number, number]): Oklch {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}

function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

function inGamut(rgb: [number, number, number]) {
  return rgb.every((v) => v >= -0.0005 && v <= 1.0005)
}

/** OKLCH → hex, reducing chroma until the color fits sRGB (hue and lightness are kept). */
export function oklch(l: number, c: number, h: number): string {
  let color = { l: clamp01(l), c: Math.max(0, c), h }
  let rgb = oklchToLinear(color)
  for (let i = 0; i < 40 && !inGamut(rgb); i++) {
    color = { ...color, c: color.c * 0.92 }
    rgb = oklchToLinear(color)
  }
  return `#${rgb
    .map((v) => {
      const x = clamp01(v)
      const s = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
      return Math.round(s * 255)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
}

export function toOklch(hex: string): Oklch | null {
  const lin = hexToLinear(hex)
  return lin ? linearToOklch(lin) : null
}

function luminance(hex: string): number {
  const lin = hexToLinear(hex)
  if (!lin) return 0
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const NEUTRAL_HUE: Record<Exclude<RecipeNeutral, 'neutro'>, { h: number; c: number }> = {
  quente: { h: 75, c: 0.013 },
  frio: { h: 255, c: 0.014 },
}

interface SchemeColors {
  paper: string
  ink: string
  card: string
  popover: string
  sunken: string
  secondary: string
  muted: string
  mutedForeground: string
  accent: string
  border: string
  borderStrong: string
  input: string
  sidebar: string
  primary: string
  primaryForeground: string
  primaryStrong: string
  shadowInk: string
  charts: string[]
}

/** Moves lightness one step at a time until `fg` reaches `target` on the generated color. */
function fitLightness(base: Oklch, fg: string, target: number, direction: 1 | -1): string {
  let l = base.l
  let hex = oklch(l, base.c, base.h)
  for (let i = 0; i < 80 && contrastRatio(hex, fg) < target; i++) {
    l = clamp01(l + 0.01 * direction)
    hex = oklch(l, base.c, base.h)
  }
  return hex
}

function scheme(seed: Oklch, neutral: RecipeNeutral, dark: boolean, depth: RecipeDepth): SchemeColors {
  const n = neutral === 'neutro' ? { h: seed.h, c: Math.min(0.009, seed.c * 0.12) } : NEUTRAL_HUE[neutral]
  const tone = (l: number, chroma = n.c) => oklch(l, chroma, n.h)
  const tint = (l: number, chroma: number) => oklch(l, Math.min(chroma, seed.c), seed.h)
  const chart = (l: number, shift: number) => oklch(l, Math.max(0.1, Math.min(seed.c, 0.17)), (seed.h + shift) % 360)

  if (!dark) {
    const ink = tone(0.2, n.c * 1.4)
    const light = tone(0.99, 0.004)
    const seedHex = oklch(seed.l, seed.c, seed.h)
    const useInk = contrastRatio(seedHex, ink) >= contrastRatio(seedHex, light)
    const primary = fitLightness(seed, useInk ? ink : light, 4.6, useInk ? 1 : -1)
    const p = toOklch(primary)!
    return {
      paper: tone(0.972),
      ink,
      card: tone(0.993, n.c * 0.5),
      popover: tone(1, 0),
      sunken: tone(0.945),
      secondary: tone(0.935),
      muted: tone(0.948),
      mutedForeground: tone(0.47, n.c * 1.6),
      accent: tint(0.945, 0.03),
      border: tone(0.885),
      borderStrong: depth === 'carimbo' ? ink : tone(0.62, n.c * 1.4),
      input: tone(0.85),
      sidebar: tone(0.955),
      primary,
      primaryForeground: useInk ? ink : light,
      primaryStrong: oklch(useInk ? p.l - 0.12 : p.l - 0.08, p.c, p.h),
      shadowInk: ink,
      charts: [primary, chart(0.52, 140), chart(0.5, 220), chart(0.6, 60), tone(0.6, 0.01), chart(0.5, 290)],
    }
  }

  const ink = tone(0.955, n.c * 0.6)
  const deep = tone(0.17, n.c)
  const primary = fitLightness({ l: Math.min(0.86, Math.max(seed.l, 0.74)), c: seed.c, h: seed.h }, deep, 4.8, 1)
  const p = toOklch(primary)!
  return {
    paper: tone(0.165),
    ink,
    card: tone(0.205),
    popover: tone(0.235),
    sunken: tone(0.13),
    secondary: tone(0.265),
    muted: tone(0.245),
    mutedForeground: tone(0.74, n.c * 1.2),
    accent: tint(0.27, 0.035),
    border: tone(0.3),
    borderStrong: depth === 'carimbo' ? ink : tone(0.5, n.c),
    input: tone(0.37),
    sidebar: tone(0.145),
    primary,
    primaryForeground: deep,
    primaryStrong: oklch(Math.min(0.95, p.l + 0.07), p.c, p.h),
    shadowInk: '#000000',
    charts: [primary, chart(0.74, 140), chart(0.72, 220), chart(0.8, 60), tone(0.55, 0.01), chart(0.72, 290)],
  }
}

const TYPE_TOKENS: Record<RecipeType, Record<string, string>> = {
  grotesca: {
    '--type-display': "var(--font-bricolage), 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
    '--type-display-weight': '700',
    '--type-display-tracking': '-0.015em',
  },
  sans: {
    '--type-display': "var(--font-geist), 'Geist', ui-sans-serif, system-ui, sans-serif",
    '--type-display-weight': '600',
    '--type-display-tracking': '-0.025em',
  },
  serifa: {
    '--type-display': "var(--font-fraunces), 'Fraunces', 'Iowan Old Style', Georgia, ui-serif, serif",
    '--type-display-weight': '600',
    '--type-display-tracking': '-0.01em',
  },
  mono: {
    '--type-display': "ui-monospace, 'SFMono-Regular', 'Cascadia Mono', Menlo, Consolas, monospace",
    '--type-display-weight': '600',
    '--type-display-tracking': '-0.01em',
  },
}

const SHAPE_RADIUS: Record<RecipeShape, string> = { reto: '0.25rem', equilibrado: '0.625rem', macio: '1.1rem' }

const MOTION_TOKENS: Record<RecipeMotion, Record<string, string>> = {
  ágil: { '--dur-quick': '110ms', '--dur-base': '190ms', '--ease-out': 'cubic-bezier(0.2, 0, 0, 1)' },
  equilibrado: { '--dur-quick': '160ms', '--dur-base': '260ms', '--ease-out': 'cubic-bezier(0.22, 1, 0.36, 1)' },
  calmo: { '--dur-quick': '220ms', '--dur-base': '380ms', '--ease-out': 'cubic-bezier(0.16, 1, 0.3, 1)' },
}

function depthTokens(depth: RecipeDepth): Record<string, string> {
  if (depth === 'carimbo') {
    return { '--hard-shadow': '3px 3px 0 0 var(--shadow-ink)', '--hard-shadow-lg': '6px 6px 0 0 var(--shadow-ink)' }
  }
  if (depth === 'contorno') {
    return {
      '--hard-shadow': '0 0 0 1px var(--border-strong)',
      '--hard-shadow-lg': '0 0 0 1px var(--border-strong)',
      '--elev-1': '0 0 0 1px var(--border)',
      '--elev-2': '0 0 0 1px var(--border)',
      '--elev-3': '0 0 0 1px var(--border-strong), 0 16px 32px -20px light-dark(rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.7))',
    }
  }
  return {
    '--hard-shadow': '0 1px 2px light-dark(rgb(0 0 0 / 0.08), rgb(0 0 0 / 0.4)), 0 8px 20px -10px light-dark(rgb(0 0 0 / 0.22), rgb(0 0 0 / 0.6))',
    '--hard-shadow-lg': '0 2px 4px light-dark(rgb(0 0 0 / 0.08), rgb(0 0 0 / 0.4)), 0 20px 40px -18px light-dark(rgb(0 0 0 / 0.3), rgb(0 0 0 / 0.75))',
  }
}

const cache = new Map<string, { vars: Record<string, string>; light: SchemeColors; dark: SchemeColors }>()

function build(recipe: ThemeRecipe) {
  const key = JSON.stringify(recipe)
  const hit = cache.get(key)
  if (hit) return hit
  const seed = toOklch(recipe.seed) ?? { l: 0.62, c: 0.15, h: 150 }
  const light = scheme(seed, recipe.neutral, false, recipe.depth)
  const dark = scheme(seed, recipe.neutral, true, recipe.depth)
  const ld = (pick: (s: SchemeColors) => string) => `light-dark(${pick(light)}, ${pick(dark)})`
  const vars: Record<string, string> = {
    '--paper': ld((s) => s.paper),
    '--ink': ld((s) => s.ink),
    '--card': ld((s) => s.card),
    '--popover': ld((s) => s.popover),
    '--sunken': ld((s) => s.sunken),
    '--secondary': ld((s) => s.secondary),
    '--muted': ld((s) => s.muted),
    '--muted-foreground': ld((s) => s.mutedForeground),
    '--accent': ld((s) => s.accent),
    '--border': ld((s) => s.border),
    '--border-strong': ld((s) => s.borderStrong),
    '--input': ld((s) => s.input),
    '--ring': ld((s) => s.primaryStrong),
    '--sidebar': ld((s) => s.sidebar),
    '--primary': ld((s) => s.primary),
    '--primary-foreground': ld((s) => s.primaryForeground),
    '--primary-strong': ld((s) => s.primaryStrong),
    '--shadow-ink': ld((s) => s.shadowInk),
    '--brand-green': ld((s) => s.primary),
    ...Object.fromEntries(light.charts.map((_, i) => [`--chart-${i + 1}`, `light-dark(${light.charts[i]}, ${dark.charts[i]})`])),
    '--radius': SHAPE_RADIUS[recipe.shape],
    ...depthTokens(recipe.depth),
    ...TYPE_TOKENS[recipe.type],
    ...MOTION_TOKENS[recipe.motion],
  }
  const out = { vars, light, dark }
  cache.set(key, out)
  return out
}

/** CSS custom properties for a recipe. Apply as inline style on <html> or on a [data-theme-scope] element. */
export function recipeVars(recipe: ThemeRecipe): Record<string, string> {
  return build(recipe).vars
}

export function recipePalette(recipe: ThemeRecipe, scheme: 'light' | 'dark'): RecipePalette {
  const s = scheme === 'dark' ? build(recipe).dark : build(recipe).light
  return { paper: s.paper, card: s.card, ink: s.ink, primary: s.primary, primaryForeground: s.primaryForeground, support: s.charts[1] }
}

/** Every CSS property any recipe may set (used to clean up when switching back to a CSS-only theme). */
export const RECIPE_VAR_KEYS: string[] = Object.keys(
  recipeVars({ seed: '#0e7a4f', neutral: 'neutro', shape: 'equilibrado', depth: 'contorno', type: 'sans', motion: 'equilibrado' }),
).concat(['--elev-1', '--elev-2', '--elev-3'])

/* ------------------------------------------------------------------ */
/* Brand themes: the company's own color, encoded in the theme id.      */
/* `marca-0e7a4f` or `marca-0e7a4f-quente`. No schema change needed.    */
/* ------------------------------------------------------------------ */

export const BRAND_THEME_PREFIX = 'marca-'

export function brandThemeId(seed: string, neutral: RecipeNeutral = 'neutro'): string {
  const hex = seed.replace('#', '').toLowerCase()
  return `${BRAND_THEME_PREFIX}${hex}${neutral === 'neutro' ? '' : `-${neutral}`}`
}

export function parseBrandThemeId(id: string): { seed: string; neutral: RecipeNeutral } | null {
  const m = /^marca-([0-9a-f]{6})(?:-(quente|frio))?$/.exec(id)
  if (!m) return null
  return { seed: `#${m[1]}`, neutral: (m[2] as RecipeNeutral | undefined) ?? 'neutro' }
}

/**
 * In the ERP the brand is contained on purpose: only the accent and the neutral family change.
 * Shape, depth, type and motion stay on the system's legible defaults.
 */
export function brandRecipe(seed: string, neutral: RecipeNeutral = 'neutro'): ThemeRecipe {
  return { seed, neutral, shape: 'equilibrado', depth: 'suave', type: 'sans', motion: 'equilibrado' }
}
