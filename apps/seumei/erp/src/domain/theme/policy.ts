import { type ColorMode, DEFAULT_THEME, type MotionPreference, findTheme, isRegisteredTheme, normalizeAppearance, parseBrandThemeId, visibleThemes } from '@matriz/themes'

/**
 * ERP appearance governance (pure, client-safe).
 *
 *   1. Personal override of the member in this company — only while the policy allows it.
 *   2. Company default chosen by the admin (persisted in the onboarding snapshot, `setup.appearance`).
 *   3. Global ERP default.
 *
 * The store's public look is a different domain (domain/store) and never reads this.
 * Only ids/flags are stored — never CSS or token dumps (decisões 11 e 12).
 */

export type Density = 'standard' | 'compact'

export interface AppearanceLook {
  theme: string
  colorMode: ColorMode
  layout: Density
  motion: MotionPreference
}

export type LookField = keyof AppearanceLook
export type LookSource = 'personal' | 'company' | 'global'

export interface AppearancePolicy {
  version: 1
  /** `null` = every visible theme of the library (new official themes appear automatically). */
  allowedThemes: string[] | null
  allowedModes: ColorMode[]
  /** Members may keep a personal look inside this company. */
  allowPersonal: boolean
  /** Members may pick their own density. */
  allowDensity: boolean
  updatedAt: string | null
  updatedBy: string | null
}

/** Partial on purpose: a member overrides only what they changed; the rest keeps inheriting. */
export type PersonalLook = Partial<AppearanceLook>

export interface AppearanceStore {
  policy: AppearancePolicy
  /** By member id. Absent = inherits the company default entirely. */
  personal: Record<string, PersonalLook>
}

export const GLOBAL_DEFAULT_LOOK: AppearanceLook = { theme: DEFAULT_THEME.theme, colorMode: 'light', layout: 'standard', motion: 'system' }

export const DEFAULT_POLICY: AppearancePolicy = {
  version: 1,
  allowedThemes: null,
  allowedModes: ['light', 'dark', 'system'],
  allowPersonal: true,
  allowDensity: true,
  updatedAt: null,
  updatedBy: null,
}

export const EMPTY_APPEARANCE_STORE: AppearanceStore = { policy: DEFAULT_POLICY, personal: {} }

const MODES: ColorMode[] = ['light', 'dark', 'system']

/** Company default as read from the snapshot. Legacy `madrugada` and unknown ids are normalized. */
export function companyLook(appearance: { theme: string; colorMode?: ColorMode; layout: Density }): AppearanceLook {
  const n = normalizeAppearance(appearance.theme, appearance.colorMode)
  return {
    theme: isRegisteredTheme(DEFAULT_THEME.themeSystem, n.theme) ? n.theme : GLOBAL_DEFAULT_LOOK.theme,
    colorMode: n.colorMode,
    layout: appearance.layout,
    motion: 'system',
  }
}

export function allowedThemeIds(policy: AppearancePolicy): string[] {
  const visible = visibleThemes().map((t) => t.id)
  return policy.allowedThemes ? visible.filter((id) => policy.allowedThemes!.includes(id)) : visible
}

/** The company's own brand theme is always allowed (generated from its color, never restricted). */
export function isThemeAllowed(policy: AppearancePolicy, theme: string): boolean {
  if (parseBrandThemeId(theme)) return true
  return allowedThemeIds(policy).includes(theme)
}

/** The company default is always offered, and at least one mode must remain. */
export function sanitizePolicy(policy: AppearancePolicy, company: AppearanceLook): AppearancePolicy {
  const modes = MODES.filter((m) => policy.allowedModes.includes(m))
  const themes = policy.allowedThemes ? [...new Set([...policy.allowedThemes.filter((id) => findTheme(DEFAULT_THEME.themeSystem, id)), company.theme])] : null
  return {
    ...policy,
    allowedThemes: themes && themes.length >= visibleThemes().length ? null : themes,
    allowedModes: modes.includes(company.colorMode) ? modes : [...modes, company.colorMode].sort((a, b) => MODES.indexOf(a) - MODES.indexOf(b)),
  }
}

export interface LookConflict {
  field: LookField
  value: string
  reason: string
}

export interface ResolvedLook {
  look: AppearanceLook
  source: Record<LookField, LookSource>
  /** Personal choices that no longer fit the policy and fell back to the company default. */
  conflicts: LookConflict[]
  hasPersonal: boolean
}

export function resolveLook(input: { company: AppearanceLook | null; policy: AppearancePolicy; personal?: PersonalLook | null }): ResolvedLook {
  const base = input.company ?? GLOBAL_DEFAULT_LOOK
  const baseSource: LookSource = input.company ? 'company' : 'global'
  const p = input.personal ?? {}
  const look: AppearanceLook = { ...base }
  const source: Record<LookField, LookSource> = { theme: baseSource, colorMode: baseSource, layout: baseSource, motion: baseSource }
  const conflicts: LookConflict[] = []
  const label = (id: string) => findTheme(DEFAULT_THEME.themeSystem, id)?.label ?? id

  if (p.theme !== undefined) {
    if (!input.policy.allowPersonal) conflicts.push({ field: 'theme', value: p.theme, reason: 'A empresa desativou a aparência pessoal.' })
    else if (!isThemeAllowed(input.policy, p.theme)) conflicts.push({ field: 'theme', value: p.theme, reason: `O tema ${label(p.theme)} não está mais entre as opções da empresa.` })
    else {
      look.theme = p.theme
      source.theme = 'personal'
    }
  }
  if (p.colorMode !== undefined) {
    if (!input.policy.allowPersonal) conflicts.push({ field: 'colorMode', value: p.colorMode, reason: 'A empresa desativou a aparência pessoal.' })
    else if (!input.policy.allowedModes.includes(p.colorMode)) conflicts.push({ field: 'colorMode', value: p.colorMode, reason: 'Esse modo de cor não é mais oferecido pela empresa.' })
    else {
      look.colorMode = p.colorMode
      source.colorMode = 'personal'
    }
  }
  if (p.layout !== undefined) {
    if (!input.policy.allowPersonal || !input.policy.allowDensity) conflicts.push({ field: 'layout', value: p.layout, reason: 'A densidade segue o padrão da empresa.' })
    else {
      look.layout = p.layout
      source.layout = 'personal'
    }
  }
  // Reduced motion is an accessibility need: always honored, even when personal looks are off.
  if (p.motion !== undefined) {
    look.motion = p.motion
    source.motion = 'personal'
  }
  if (!input.policy.allowedModes.includes(look.colorMode) && source.colorMode !== 'personal') look.colorMode = input.policy.allowedModes[0] ?? 'light'
  const hasPersonal = Object.values(source).includes('personal')
  return { look, source, conflicts, hasPersonal }
}

/** Drops fields equal to the company default so the member keeps inheriting future changes. */
export function compactPersonal(personal: PersonalLook, company: AppearanceLook): PersonalLook | null {
  const out: PersonalLook = {}
  for (const k of Object.keys(personal) as LookField[]) {
    const v = personal[k]
    if (v !== undefined && v !== company[k]) (out as Record<string, string>)[k] = v
  }
  return Object.keys(out).length ? out : null
}

/** Cookie mirrored for the first paint (anti-flash). The client always re-resolves after hydration. */
export const LOOK_COOKIE = 'seumei_look'

/** Fingerprint of the company default the cookie was computed against. */
export const lookBase = (company: Pick<AppearanceLook, 'theme' | 'colorMode' | 'layout'>) => `${company.theme}|${company.colorMode}|${company.layout}`

/**
 * The cookie mirrors the member's *effective* look for the server's first paint. It is bound to
 * the company default it was derived from (`b`): if the default changed elsewhere (onboarding,
 * another admin), the server ignores the stale mirror and paints the new default instead.
 */
export function encodeLookCookie(companyId: string, look: AppearanceLook, base?: string): string {
  return encodeURIComponent(JSON.stringify({ c: companyId, t: look.theme, m: look.colorMode, d: look.layout, mo: look.motion, b: base }))
}

export function decodeLookCookie(raw: string | undefined, companyId: string, base?: string): AppearanceLook | null {
  if (!raw) return null
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as { c?: string; t?: string; m?: string; d?: string; mo?: string; b?: string }
    if (v.c !== companyId || typeof v.t !== 'string' || !isRegisteredTheme(DEFAULT_THEME.themeSystem, v.t)) return null
    if (base !== undefined && v.b !== undefined && v.b !== base) return null
    if (!MODES.includes(v.m as ColorMode) || (v.d !== 'standard' && v.d !== 'compact')) return null
    return { theme: v.t, colorMode: v.m as ColorMode, layout: v.d, motion: v.mo === 'reduced' ? 'reduced' : 'system' }
  } catch {
    return null
  }
}

/* ---------- Suggestions (deterministic, explainable) ---------- */

export interface ThemeSuggestion {
  theme: string
  reason: string
}

const BY_NICHE: Record<string, ThemeSuggestion[]> = {
  RESTAURANT: [
    { theme: 'barro', reason: 'Tons quentes e cantos macios combinam com cozinha e salão.' },
    { theme: 'usina', reason: 'Leitura rápida para cozinha e balcão em horário de pico.' },
  ],
  BURGER: [
    { theme: 'bloco', reason: 'Energia de lanchonete, com botões que saltam na tela.' },
    { theme: 'usina', reason: 'Alto contraste para a fila e o KDS cheios.' },
  ],
  CAFE: [
    { theme: 'barro', reason: 'Ambiente acolhedor, como um café de bairro.' },
    { theme: 'algodao', reason: 'Leve para quem passa o dia no balcão.' },
  ],
  BAKERY: [
    { theme: 'barro', reason: 'Calor de forno e produção artesanal.' },
    { theme: 'algodao', reason: 'Suave para encomendas e agenda de produção.' },
  ],
  GENERAL_STORE: [
    { theme: 'grafite', reason: 'Organizado para catálogo grande e estoque.' },
    { theme: 'feira', reason: 'Vivo e legível no balcão.' },
  ],
  CONSTRUCTION: [
    { theme: 'usina', reason: 'Estética de obra: concreto, laranja e cantos retos.' },
    { theme: 'grafite', reason: 'Sóbrio para orçamentos e tabelas técnicas.' },
  ],
  FASHION: [
    { theme: 'revista', reason: 'Editorial, como uma vitrine de coleção.' },
    { theme: 'linho', reason: 'Minimalista para a fotografia brilhar.' },
  ],
  PROFESSIONAL: [
    { theme: 'grafite', reason: 'Transmite seriedade a clientes e sócios.' },
    { theme: 'sobrado', reason: 'Clássico para escritórios tradicionais.' },
  ],
  MAINTENANCE: [
    { theme: 'usina', reason: 'Funcional para ordens de serviço e peças.' },
    { theme: 'circuito', reason: 'Técnico e analítico.' },
  ],
  BEAUTY: [
    { theme: 'algodao', reason: 'Leve e amigável, como o atendimento do salão.' },
    { theme: 'revista', reason: 'Elegante para marcas com curadoria.' },
  ],
}

export function suggestThemesForBusiness(niche: string | null, businessType: string | null): ThemeSuggestion[] {
  const list = (niche && BY_NICHE[niche]) || (businessType === 'SERVICES' ? BY_NICHE.PROFESSIONAL : businessType === 'FOOD' ? BY_NICHE.RESTAURANT : BY_NICHE.GENERAL_STORE)
  return [...list, { theme: 'contraste', reason: 'Sempre disponível para quem precisa de mais legibilidade.' }]
}
