import type { StorePreset } from '@/domain/onboarding/contracts'
import { brandRecipe, recipePalette } from '@matriz/themes'

/**
 * Store-only visual identity. Never applied to the ERP theme, and never reads it:
 * fonts are explicit stacks (not the ERP `--type-*` roles) and colors are literal values.
 */
export type StoreFont = 'display' | 'sans' | 'serif' | 'mono'
export type StoreMode = 'light' | 'dark'

export interface StorePreviewTokens {
  background: string
  foreground: string
  surface: string
  muted: string
  accent: string
  accentForeground: string
  border: string
  radius: string
  fontFamily: StoreFont
  headingCase: 'normal' | 'upper'
}

export interface StorePresetDefinition {
  id: StorePreset
  label: string
  mood: string
  bestFor: string
  /** Legacy shape (v4 readers): the preset as it was first designed. Equals `variants[nativeMode]`. */
  tokens: StorePreviewTokens
  /** v2: every preset ships light AND dark, designed separately. */
  variants: Record<StoreMode, StorePreviewTokens>
  nativeMode: StoreMode
}

/** New visual presets beyond the 10 persisted ids. They map to a legacy id for the v4 onboarding contract. */
export const NEW_STORE_THEME_IDS = ['CONFEITO', 'FORNO', 'TORRA', 'BANCADA', 'BOTANICA', 'PRISMA', 'GALERIA', 'TROPICAL'] as const
export type NewStoreThemeId = (typeof NEW_STORE_THEME_IDS)[number]
export type StoreThemeId = StorePreset | NewStoreThemeId

export interface StoreThemeDefinition extends Omit<StorePresetDefinition, 'id'> {
  id: StoreThemeId
  /** Persisted id used where only the 10 legacy ids are accepted (onboarding v4 `draftPreset`). */
  legacyId: StorePreset
  hero: string
  isNew: boolean
}

export const STORE_FONT_STACK: Record<StoreFont, string> = {
  display: "var(--font-bricolage), 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
  sans: "var(--font-geist), 'Geist', ui-sans-serif, system-ui, sans-serif",
  serif: "var(--font-fraunces), 'Fraunces', 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, ui-serif, serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
}

type T = Omit<StorePreviewTokens, 'headingCase'> & { headingCase?: StorePreviewTokens['headingCase'] }
const t = (tokens: T): StorePreviewTokens => ({ headingCase: 'normal', ...tokens })
/** Shape/type are part of the identity: the dark variant inherits them unless it says otherwise. */
const pair = (light: T, dark: Partial<T>): Record<StoreMode, StorePreviewTokens> => ({ light: t(light), dark: t({ ...light, ...dark }) })

function preset(id: StorePreset, label: string, mood: string, bestFor: string, nativeMode: StoreMode, variants: Record<StoreMode, StorePreviewTokens>): StorePresetDefinition {
  return { id, label, mood, bestFor, nativeMode, variants, tokens: variants[nativeMode] }
}

/**
 * The 10 original presets: ids and identities preserved. v2 refines accent contrast where the
 * button text missed WCAG AA (Calor Brasileiro, Mercado Fresco, Estúdio Suave, Litoral).
 */
export const STORE_PRESETS: Record<StorePreset, StorePresetDefinition> = {
  COSMIC_DINER: preset('COSMIC_DINER', 'Cosmic Diner', 'Noturno · Elétrico · Editorial', 'Hamburguerias e bares', 'dark',
    pair(
      { background: '#f6f3ff', foreground: '#1d1a3d', surface: '#ffffff', muted: '#5a5590', accent: '#d6246f', accentForeground: '#ffffff', border: '#ddd7f5', radius: '20px', fontFamily: 'display' },
      { background: '#14132b', foreground: '#f4f1ff', surface: '#221f45', muted: '#a59fd6', accent: '#ff4f9a', accentForeground: '#14132b', border: '#3a3570' },
    )),
  BRAZILIAN_WARMTH: preset('BRAZILIAN_WARMTH', 'Calor Brasileiro', 'Quente · Artesanal · Afetivo', 'Restaurantes e comida caseira', 'light',
    pair(
      { background: '#fff4e2', foreground: '#3b1d0e', surface: '#ffe6bf', muted: '#8a5a3c', accent: '#c2410c', accentForeground: '#fff4e2', border: '#f1c88f', radius: '28px', fontFamily: 'display' },
      { background: '#1e120b', foreground: '#fbe9d2', surface: '#2b1a10', muted: '#c99d7c', accent: '#f2753a', accentForeground: '#1e120b', border: '#4a2e1c' },
    )),
  MARKET_FRESH: preset('MARKET_FRESH', 'Mercado Fresco', 'Claro · Direto · Produto em destaque', 'Mercados e varejo', 'light',
    pair(
      { background: '#f6fbf7', foreground: '#0f2a1d', surface: '#ffffff', muted: '#4f6e5d', accent: '#0b7d47', accentForeground: '#ffffff', border: '#d3e8db', radius: '8px', fontFamily: 'sans' },
      { background: '#0a1a12', foreground: '#e3f4ea', surface: '#10251a', muted: '#93b9a3', accent: '#3fd18a', accentForeground: '#06140d', border: '#1f3a2b' },
    )),
  MINIMAL: preset('MINIMAL', 'Mínimo', 'Branco · Silencioso · Preciso', 'Serviços e profissionais', 'light',
    pair(
      { background: '#ffffff', foreground: '#111111', surface: '#f4f4f4', muted: '#6b6b6b', accent: '#111111', accentForeground: '#ffffff', border: '#e5e5e5', radius: '4px', fontFamily: 'sans' },
      { background: '#0b0b0b', foreground: '#f2f2f2', surface: '#171717', muted: '#a3a3a3', accent: '#f2f2f2', accentForeground: '#0b0b0b', border: '#262626' },
    )),
  NOIR: preset('NOIR', 'Noir', 'Escuro · Dourado · Sofisticado', 'Bares, cafés especiais e joias', 'dark',
    pair(
      { background: '#f5f1e8', foreground: '#1a1712', surface: '#fffdf8', muted: '#6b6252', accent: '#7a5c1f', accentForeground: '#fffdf8', border: '#e2d9c6', radius: '2px', fontFamily: 'display', headingCase: 'upper' },
      { background: '#0c0c0d', foreground: '#efe9dc', surface: '#1a1a1c', muted: '#9a9384', accent: '#c9a45c', accentForeground: '#0c0c0d', border: '#2c2b29' },
    )),
  BOUTIQUE: preset('BOUTIQUE', 'Boutique', 'Suave · Elegante · Curadoria', 'Moda e presentes', 'light',
    pair(
      { background: '#f7efec', foreground: '#2e1f24', surface: '#fffaf8', muted: '#7d6168', accent: '#8c3b52', accentForeground: '#fff7f5', border: '#e8d5cf', radius: '999px', fontFamily: 'display' },
      { background: '#1a1215', foreground: '#f6e8ea', surface: '#251a1e', muted: '#c3a2a9', accent: '#e08aa0', accentForeground: '#1a1215', border: '#3d2a30' },
    )),
  BOLD_COMMERCE: preset('BOLD_COMMERCE', 'Varejo Forte', 'Gritante · Promocional · Rápido', 'Ofertas e alto giro', 'light',
    pair(
      { background: '#ffe500', foreground: '#101010', surface: '#ffffff', muted: '#3d3d3d', accent: '#e4002b', accentForeground: '#ffffff', border: '#101010', radius: '0px', fontFamily: 'display', headingCase: 'upper' },
      { background: '#111111', foreground: '#ffe500', surface: '#1c1c1c', muted: '#d6d6d6', accent: '#ffe500', accentForeground: '#111111', border: '#ffe500' },
    )),
  SOFT_STUDIO: preset('SOFT_STUDIO', 'Estúdio Suave', 'Pastel · Leve · Acolhedor', 'Cafés, docerias e beleza', 'light',
    pair(
      { background: '#eef3fb', foreground: '#1e2a44', surface: '#ffffff', muted: '#5c6b8a', accent: '#4467c9', accentForeground: '#ffffff', border: '#d6e0f2', radius: '24px', fontFamily: 'sans' },
      { background: '#121826', foreground: '#e6ecf8', surface: '#1a2236', muted: '#9fb0d0', accent: '#9ab4f2', accentForeground: '#121826', border: '#2a3550' },
    )),
  INDUSTRIAL: preset('INDUSTRIAL', 'Industrial', 'Concreto · Robusto · Técnico', 'Material de construção e ferragens', 'light',
    pair(
      { background: '#e4e2dd', foreground: '#1b1d1f', surface: '#f2f1ee', muted: '#5a5d61', accent: '#f26a1b', accentForeground: '#1b1d1f', border: '#b9b6ae', radius: '6px', fontFamily: 'sans', headingCase: 'upper' },
      { background: '#151617', foreground: '#ecebe7', surface: '#1f2123', muted: '#a4a7ab', accent: '#ff7a2e', accentForeground: '#151617', border: '#3a3d41' },
    )),
  LITORAL: preset('LITORAL', 'Litoral', 'Ensolarado · Fresco · Praiano', 'Sucos, açaí e turismo', 'light',
    pair(
      { background: '#f2fbfa', foreground: '#08353a', surface: '#ffffff', muted: '#3f7076', accent: '#087f82', accentForeground: '#ffffff', border: '#c6e9e7', radius: '16px', fontFamily: 'display' },
      { background: '#06201f', foreground: '#dff6f4', surface: '#0b2c2b', muted: '#8cc4c1', accent: '#2fd2d0', accentForeground: '#06201f', border: '#164240' },
    )),
}

export const STORE_PRESET_ORDER = Object.keys(STORE_PRESETS) as StorePreset[]

/** Visual-only fallback when draftHeroImageUrl is empty. Never persisted. */
export const PRESET_PLACEHOLDER_HERO: Record<StorePreset, string> = {
  COSMIC_DINER: '/store/cosmic-diner.png',
  BRAZILIAN_WARMTH: '/store/brazilian-warmth.png',
  MARKET_FRESH: '/store/market-fresh.png',
  MINIMAL: '/store/minimal.png',
  NOIR: '/store/noir.png',
  BOUTIQUE: '/store/boutique.png',
  BOLD_COMMERCE: '/store/bold-commerce.png',
  SOFT_STUDIO: '/store/soft-studio.png',
  INDUSTRIAL: '/store/industrial.png',
  LITORAL: '/store/litoral.png',
}

const NEW_PRESETS: Record<NewStoreThemeId, Omit<StoreThemeDefinition, 'id' | 'isNew' | 'tokens'>> = {
  CONFEITO: {
    label: 'Confeito',
    mood: 'Rosado · Doce · Delicado',
    bestFor: 'Confeitarias, docerias e encomendas',
    nativeMode: 'light',
    legacyId: 'SOFT_STUDIO',
    hero: PRESET_PLACEHOLDER_HERO.SOFT_STUDIO,
    variants: pair(
      { background: '#fff5f7', foreground: '#3a1f24', surface: '#ffffff', muted: '#85606a', accent: '#b83b62', accentForeground: '#ffffff', border: '#f5d6de', radius: '28px', fontFamily: 'display' },
      { background: '#1d1114', foreground: '#fbe8ec', surface: '#2a191e', muted: '#d1a4b0', accent: '#f28aa8', accentForeground: '#1d1114', border: '#44282f' },
    ),
  },
  FORNO: {
    label: 'Forno',
    mood: 'Brasa · Farinha · Apetite',
    bestFor: 'Pizzarias, hamburguerias e lanches',
    nativeMode: 'light',
    legacyId: 'BRAZILIAN_WARMTH',
    hero: PRESET_PLACEHOLDER_HERO.BRAZILIAN_WARMTH,
    variants: pair(
      { background: '#fbf6ef', foreground: '#1f130d', surface: '#ffffff', muted: '#6e5546', accent: '#b3261e', accentForeground: '#ffffff', border: '#ecdccb', radius: '14px', fontFamily: 'display', headingCase: 'upper' },
      { background: '#140c08', foreground: '#f6e9dc', surface: '#21150f', muted: '#c4a590', accent: '#ff6b4a', accentForeground: '#140c08', border: '#3a2519' },
    ),
  },
  TORRA: {
    label: 'Torra',
    mood: 'Café · Caramelo · Aconchego',
    bestFor: 'Cafeterias, padarias e bebidas',
    nativeMode: 'light',
    legacyId: 'NOIR',
    hero: PRESET_PLACEHOLDER_HERO.NOIR,
    variants: pair(
      { background: '#f4efe9', foreground: '#23170f', surface: '#fbf8f4', muted: '#6e5b4c', accent: '#6b3f1d', accentForeground: '#fbf8f4', border: '#e0d4c6', radius: '10px', fontFamily: 'display' },
      { background: '#15100c', foreground: '#f1e6da', surface: '#201812', muted: '#bba48e', accent: '#d9a066', accentForeground: '#15100c', border: '#382a1f' },
    ),
  },
  BANCADA: {
    label: 'Bancada',
    mood: 'Técnico · Sinalizado · Prático',
    bestFor: 'Ferragens, construção e utilidades',
    nativeMode: 'light',
    legacyId: 'INDUSTRIAL',
    hero: PRESET_PLACEHOLDER_HERO.INDUSTRIAL,
    variants: pair(
      { background: '#eef1f4', foreground: '#141a21', surface: '#ffffff', muted: '#4f5b67', accent: '#ffc400', accentForeground: '#141a21', border: '#cdd5dd', radius: '4px', fontFamily: 'sans', headingCase: 'upper' },
      { background: '#0f141a', foreground: '#e6ebf0', surface: '#18202a', muted: '#9aa8b6', accent: '#ffc400', accentForeground: '#0f141a', border: '#2a3542' },
    ),
  },
  BOTANICA: {
    label: 'Botânica',
    mood: 'Natural · Sereno · Cuidado',
    bestFor: 'Beleza, cosméticos e bem-estar',
    nativeMode: 'light',
    legacyId: 'SOFT_STUDIO',
    hero: PRESET_PLACEHOLDER_HERO.SOFT_STUDIO,
    variants: pair(
      { background: '#f3f5ef', foreground: '#1e2a1f', surface: '#ffffff', muted: '#5b6a5c', accent: '#3e6b4a', accentForeground: '#ffffff', border: '#d9e2d4', radius: '20px', fontFamily: 'serif' },
      { background: '#111712', foreground: '#e6efe5', surface: '#1a221b', muted: '#a3b5a3', accent: '#8fc79c', accentForeground: '#111712', border: '#2b382d' },
    ),
  },
  PRISMA: {
    label: 'Prisma',
    mood: 'Corporativo · Claro · Confiável',
    bestFor: 'Serviços, agenda e lojas generalistas',
    nativeMode: 'light',
    legacyId: 'MINIMAL',
    hero: PRESET_PLACEHOLDER_HERO.MINIMAL,
    variants: pair(
      { background: '#f5f7fb', foreground: '#0f172a', surface: '#ffffff', muted: '#51607a', accent: '#2457d6', accentForeground: '#ffffff', border: '#dbe2ee', radius: '12px', fontFamily: 'sans' },
      { background: '#0b1120', foreground: '#e5eaf5', surface: '#131b2e', muted: '#9aa8c4', accent: '#7ea3ff', accentForeground: '#0b1120', border: '#25304a' },
    ),
  },
  GALERIA: {
    label: 'Galeria',
    mood: 'Editorial · Monocromático · Autoral',
    bestFor: 'Moda, design e artesanato autoral',
    nativeMode: 'light',
    legacyId: 'MINIMAL',
    hero: PRESET_PLACEHOLDER_HERO.BOUTIQUE,
    variants: pair(
      { background: '#fbfbf9', foreground: '#0d0d0d', surface: '#f1f0ec', muted: '#5f5e5a', accent: '#0d0d0d', accentForeground: '#fbfbf9', border: '#e3e2dd', radius: '0px', fontFamily: 'serif' },
      { background: '#0d0d0d', foreground: '#f3f1ec', surface: '#191919', muted: '#a6a39b', accent: '#f3f1ec', accentForeground: '#0d0d0d', border: '#2b2b2b' },
    ),
  },
  TROPICAL: {
    label: 'Tropical',
    mood: 'Manga · Folha · Verão',
    bestFor: 'Açaí, sucos, sorvetes e lanches leves',
    nativeMode: 'light',
    legacyId: 'LITORAL',
    hero: PRESET_PLACEHOLDER_HERO.LITORAL,
    variants: pair(
      { background: '#fffaf0', foreground: '#1d1a10', surface: '#ffffff', muted: '#6b5f3c', accent: '#ffa41b', accentForeground: '#1d1a10', border: '#f3e2bd', radius: '22px', fontFamily: 'display' },
      { background: '#0f1a12', foreground: '#fff4dc', surface: '#18271b', muted: '#c7b98f', accent: '#ffb340', accentForeground: '#0f1a12', border: '#2c3f2f' },
    ),
  },
}

/** Whole visual library: 10 originals + new presets. Independent of structural templates. */
export const STORE_THEME_LIBRARY: Record<StoreThemeId, StoreThemeDefinition> = {
  ...(Object.fromEntries(
    STORE_PRESET_ORDER.map((id) => [id, { ...STORE_PRESETS[id], id, legacyId: id, hero: PRESET_PLACEHOLDER_HERO[id], isNew: false }]),
  ) as Record<StorePreset, StoreThemeDefinition>),
  ...(Object.fromEntries(
    NEW_STORE_THEME_IDS.map((id) => [id, { ...NEW_PRESETS[id], id, isNew: true, tokens: NEW_PRESETS[id].variants[NEW_PRESETS[id].nativeMode] }]),
  ) as Record<NewStoreThemeId, StoreThemeDefinition>),
}
export const STORE_THEME_ORDER = Object.keys(STORE_THEME_LIBRARY) as StoreThemeId[]

export function isStoreThemeId(id: string): id is StoreThemeId {
  return id in STORE_THEME_LIBRARY
}

/**
 * One brand, two expressions: the store style keeps its type, shape and surfaces, and the
 * brand color replaces the accent (contrast-fitted per mode by the same recipe engine as the ERP).
 */
export function withBrandAccent(tokens: StorePreviewTokens, seed: string, mode: StoreMode): StorePreviewTokens {
  const p = recipePalette(brandRecipe(seed), mode)
  return { ...tokens, accent: p.primary, accentForeground: p.primaryForeground }
}

export function storeTokens(id: StoreThemeId, mode: StoreMode, brandAccent?: string | null): StorePreviewTokens {
  const base = (STORE_THEME_LIBRARY[id] ?? STORE_THEME_LIBRARY.MINIMAL).variants[mode]
  return brandAccent ? withBrandAccent(base, brandAccent, mode) : base
}

export function resolveStorePreviewTokens(preset: StorePreset): StorePreviewTokens {
  return STORE_PRESETS[preset].tokens
}

export function storePublicUrl(storeSlug: string | null, subdomainEnabled: boolean): string {
  const slug = storeSlug || 'sua-loja'
  return subdomainEnabled ? `${slug}.seumei.com.br` : `seumei.com.br/loja/${slug}`
}
