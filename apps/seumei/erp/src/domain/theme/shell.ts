/**
 * Shell look — how the ERP frame feels (topbar, side menu, cards, canvas, effects), independent of
 * the color theme. Personal, per member and per company. Pure and client-safe: only ids are
 * stored, the CSS lives in globals.css behind `html[data-*]` attributes.
 */

export type TopbarStyle = 'standard' | 'floating' | 'glass' | 'brand' | 'minimal'
export type SidebarStyle = 'standard' | 'floating' | 'contrast' | 'tinted'
export type CardStyle = 'theme' | 'elevated' | 'outline' | 'stamp' | 'glass' | 'glow' | 'ticket' | 'tinted'
export type CanvasStyle = 'plain' | 'dots' | 'grid' | 'grain' | 'ruled' | 'hatch'
export type EffectsLevel = 'off' | 'subtle' | 'glint' | 'lively'

export interface ShellLook {
  topbar: TopbarStyle
  sidebar: SidebarStyle
  cards: CardStyle
  canvas: CanvasStyle
  fx: EffectsLevel
  /** Two-key navigation (G then D = Dashboard). Single-key shortcuts can clash with screen readers. */
  sequences: boolean
}

export const DEFAULT_SHELL: ShellLook = { topbar: 'standard', sidebar: 'standard', cards: 'theme', canvas: 'plain', fx: 'subtle', sequences: true }

interface Option<T extends string> {
  value: T
  label: string
  description: string
}

export const TOPBAR_OPTIONS: Option<TopbarStyle>[] = [
  { value: 'standard', label: 'Padrão', description: 'Some ao rolar e volta quando você sobe a página.' },
  { value: 'floating', label: 'Flutuante', description: 'Uma ilha arredondada que paira sobre o conteúdo.' },
  { value: 'glass', label: 'Vidro', description: 'Translúcida, com desfoque do que passa por baixo.' },
  { value: 'brand', label: 'Marca', description: 'Faixa na cor principal do tema, com contraste alto.' },
  { value: 'minimal', label: 'Mínima', description: 'Sem borda nem fundo: só as ações, mais espaço visual.' },
]

export const SIDEBAR_OPTIONS: Option<SidebarStyle>[] = [
  { value: 'standard', label: 'Padrão', description: 'Coluna encostada na lateral, com divisória.' },
  { value: 'floating', label: 'Flutuante', description: 'Cartão destacado com margem e cantos arredondados.' },
  { value: 'contrast', label: 'Contraste', description: 'Menu escuro em qualquer modo. Ótimo para foco.' },
  { value: 'tinted', label: 'Tingido', description: 'Fundo levemente colorido pela cor principal.' },
]

export const CARD_OPTIONS: Option<CardStyle>[] = [
  { value: 'theme', label: 'Do tema', description: 'Exatamente como o tema desenhou.' },
  { value: 'elevated', label: 'Elevado', description: 'Sem borda, com sombra suave em camadas.' },
  { value: 'outline', label: 'Contorno', description: 'Linha nítida, sem sombra. Leve e preciso.' },
  { value: 'stamp', label: 'Carimbado', description: 'Borda forte e sombra sólida deslocada, como no Início.' },
  { value: 'glass', label: 'Vidro', description: 'Superfície translúcida com brilho na borda.' },
  { value: 'glow', label: 'Brilho', description: 'Halo da cor principal no canto, como o destaque do Início.' },
  { value: 'ticket', label: 'Comanda', description: 'Contorno tracejado e faixa de cor no topo, como um ticket de pedido.' },
  { value: 'tinted', label: 'Tingido', description: 'Superfície levemente colorida pela cor principal do tema.' },
]

export const CANVAS_OPTIONS: Option<CanvasStyle>[] = [
  { value: 'plain', label: 'Liso', description: 'Fundo limpo do tema.' },
  { value: 'dots', label: 'Pontilhado', description: 'Malha de pontos discreta, de prancheta.' },
  { value: 'grid', label: 'Quadriculado', description: 'Papel milimetrado bem suave.' },
  { value: 'grain', label: 'Papel', description: 'Textura granulada de papel.' },
  { value: 'ruled', label: 'Caderno', description: 'Linhas de bloco de pedidos, bem discretas.' },
  { value: 'hatch', label: 'Hachurado', description: 'Riscas diagonais finas, de planta técnica.' },
]

export const FX_OPTIONS: Option<EffectsLevel>[] = [
  { value: 'off', label: 'Desligados', description: 'Sem elevação nem brilho ao passar o mouse.' },
  { value: 'subtle', label: 'Sutis', description: 'Elevação leve no hover e entrada em cascata.' },
  { value: 'glint', label: 'Reflexo', description: 'Um brilho atravessa o card quando o mouse passa.' },
  { value: 'lively', label: 'Vivos', description: 'Holofote que segue o cursor e respostas com mola.' },
]

const pick = <T extends string>(opts: Option<T>[], v: unknown, d: T): T => (opts.some((o) => o.value === v) ? (v as T) : d)

export function sanitizeShell(raw: Partial<ShellLook> | null | undefined): ShellLook {
  const r = raw ?? {}
  return {
    topbar: pick(TOPBAR_OPTIONS, r.topbar, DEFAULT_SHELL.topbar),
    sidebar: pick(SIDEBAR_OPTIONS, r.sidebar, DEFAULT_SHELL.sidebar),
    cards: pick(CARD_OPTIONS, r.cards, DEFAULT_SHELL.cards),
    canvas: pick(CANVAS_OPTIONS, r.canvas, DEFAULT_SHELL.canvas),
    fx: pick(FX_OPTIONS, r.fx, DEFAULT_SHELL.fx),
    sequences: typeof r.sequences === 'boolean' ? r.sequences : DEFAULT_SHELL.sequences,
  }
}

/** Ready-made combinations, so nobody has to tune five knobs to get something coherent. */
export const SHELL_PRESETS: { id: string; label: string; description: string; look: Omit<ShellLook, 'sequences'> }[] = [
  { id: 'classic', label: 'Clássico', description: 'O SeuMei de sempre.', look: { topbar: 'standard', sidebar: 'standard', cards: 'theme', canvas: 'plain', fx: 'subtle' } },
  { id: 'studio', label: 'Estúdio', description: 'Ilhas flutuantes e vidro.', look: { topbar: 'floating', sidebar: 'floating', cards: 'glass', canvas: 'dots', fx: 'lively' } },
  { id: 'balcao', label: 'Balcão', description: 'Carimbado, forte, para o dia corrido.', look: { topbar: 'brand', sidebar: 'contrast', cards: 'stamp', canvas: 'plain', fx: 'subtle' } },
  { id: 'foco', label: 'Foco', description: 'Mínimo, sem distrações.', look: { topbar: 'minimal', sidebar: 'standard', cards: 'outline', canvas: 'plain', fx: 'off' } },
  { id: 'atelie', label: 'Ateliê', description: 'Papel, brilho e calor.', look: { topbar: 'glass', sidebar: 'tinted', cards: 'glow', canvas: 'grain', fx: 'subtle' } },
  { id: 'comanda', label: 'Comanda', description: 'Tickets tracejados sobre bloco pautado.', look: { topbar: 'brand', sidebar: 'tinted', cards: 'ticket', canvas: 'ruled', fx: 'glint' } },
]

export const SHELL_COOKIE = 'seumei_shell'

export function encodeShellCookie(companyId: string, s: ShellLook): string {
  return encodeURIComponent([companyId, s.topbar, s.sidebar, s.cards, s.canvas, s.fx, s.sequences ? 1 : 0].join('.'))
}

export function decodeShellCookie(raw: string | undefined, companyId: string): ShellLook | null {
  if (!raw) return null
  const [c, topbar, sidebar, cards, canvas, fx, seq] = decodeURIComponent(raw).split('.')
  if (c !== companyId) return null
  return sanitizeShell({ topbar, sidebar, cards, canvas, fx, sequences: seq !== '0' } as Partial<ShellLook>)
}

/** Mirrors the shell look on <html>; the root layout renders the same attributes from the cookie. */
export function applyShellLook(s: ShellLook) {
  const d = document.documentElement.dataset
  d.topbar = s.topbar
  d.sidebar = s.sidebar
  d.cards = s.cards
  d.canvas = s.canvas
  d.fx = s.fx
}

/** Cookies set from inside the v0 preview iframe are third-party: they need SameSite=None; Secure. */
export function cookieAttrs(maxAge: number): string {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:'
  return `path=/; max-age=${maxAge}; ${secure ? 'samesite=none; secure' : 'samesite=lax'}`
}

/**
 * Smart chrome — how the frame panels behave (not how they look). Pinned always beats smart:
 * a pinned panel stays in the layout; a smart one hides and returns when the mouse nears its edge.
 */
export type PanelMode = 'pinned' | 'smart'
/**
 * How the main menu occupies the screen (desktop). Independent of PanelMode (fixo = never hides
 * fully) and of SidebarStyle (looks).
 *  · expanded: in the layout, pushes the content (the original behavior)
 *  · compact: icon rail only; opens over the content on keyboard / explicit request
 *  · overlay: icon rail that opens over the content on hover, without moving it
 */
export type SidebarPresentation = 'expanded' | 'compact' | 'overlay'

export interface ChromePrefs {
  topbar: PanelMode
  sidebar: PanelMode
  apps: PanelMode
  /** Side columns or a floating dock on the bottom edge (desktop). */
  appsSide: 'left' | 'right' | 'bottom'
  /** Desktop only: the top bar can live at the bottom edge instead. */
  topbarSide: 'top' | 'bottom'
  sidebarPresentation: SidebarPresentation
  /** Phones: how the bottom navigation looks. Always present: essential navigation never hides. */
  mobileNav: MobileNavStyle
  /** Phones: show item names under the icons (hidden names stay for screen readers). */
  mobileLabels: boolean
  /** Revision of the defaults this record was saved under (one-time default migrations). */
  rev: number
  /** Schema version of the record shape. Unknown/older shapes are sanitized field by field. */
  v: number
}

export type MobileNavStyle = 'bar' | 'floating' | 'pill'

export const MOBILE_NAV_OPTIONS: Option<MobileNavStyle>[] = [
  { value: 'bar', label: 'Barra', description: 'Encostada na borda de baixo, como um app nativo.' },
  { value: 'floating', label: 'Ilha', description: 'Flutua acima da borda, com cantos arredondados.' },
  { value: 'pill', label: 'Destaque', description: 'A tela atual ganha uma pílula colorida.' },
]

/** Shape version of ChromePrefs. Bump when a field changes meaning; add fields without bumping. */
export const CHROME_SCHEMA = 2

/**
 * Rev 3: apps default to the left and the main menu uses a responsive overlay presentation.
 * Older saved preferences migrate once; choices made after this revision are preserved.
 */
export const CHROME_REV = 3

export const PRESENTATION_OPTIONS: Option<SidebarPresentation>[] = [
  { value: 'expanded', label: 'Expandido', description: 'Ocupa espaço ao lado do conteúdo, com nomes visíveis.' },
  { value: 'compact', label: 'Compacto', description: 'Só ícones, com nome ao passar o mouse. Máximo de espaço.' },
  { value: 'overlay', label: 'Sobreposto', description: 'Ícones que se abrem por cima do conteúdo, sem empurrá-lo.' },
]

export const DEFAULT_CHROME: ChromePrefs = {
  topbar: 'smart',
  sidebar: 'smart',
  apps: 'smart',
  appsSide: 'left',
  topbarSide: 'top',
  sidebarPresentation: 'overlay',
  mobileNav: 'bar',
  mobileLabels: true,
  rev: CHROME_REV,
  v: CHROME_SCHEMA,
}

type FrameKeys = Exclude<keyof ChromePrefs, 'rev' | 'v'>

/**
 * Layout presets: coherent frame behavior in one tap (looks live in SHELL_PRESETS). Shared by
 * every app of the suite: picking one in the ERP reshapes the CRM frame too.
 */
export const CHROME_PRESETS: { id: string; label: string; description: string; prefs: Pick<ChromePrefs, FrameKeys> }[] = [
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    description: 'Menus aparecem quando você precisa.',
    prefs: { topbar: 'smart', sidebar: 'smart', apps: 'smart', appsSide: 'left', topbarSide: 'top', sidebarPresentation: 'overlay', mobileNav: 'bar', mobileLabels: true },
  },
  {
    id: 'sempre-a-mao',
    label: 'Sempre à mão',
    description: 'Tudo fixo, com nomes visíveis.',
    prefs: { topbar: 'pinned', sidebar: 'pinned', apps: 'pinned', appsSide: 'left', topbarSide: 'top', sidebarPresentation: 'expanded', mobileNav: 'bar', mobileLabels: true },
  },
  {
    id: 'tela-cheia',
    label: 'Tela cheia',
    description: 'Só ícones; o conteúdo ganha espaço.',
    prefs: { topbar: 'smart', sidebar: 'smart', apps: 'smart', appsSide: 'bottom', topbarSide: 'top', sidebarPresentation: 'compact', mobileNav: 'floating', mobileLabels: false },
  },
  {
    id: 'polegar',
    label: 'Polegar',
    description: 'Ações embaixo, ao alcance do dedo.',
    prefs: { topbar: 'pinned', sidebar: 'smart', apps: 'smart', appsSide: 'bottom', topbarSide: 'bottom', sidebarPresentation: 'overlay', mobileNav: 'pill', mobileLabels: true },
  },
]

export function matchChromePreset(c: ChromePrefs): string | null {
  return CHROME_PRESETS.find((p) => (Object.keys(p.prefs) as FrameKeys[]).every((k) => p.prefs[k] === c[k]))?.id ?? null
}

export function sanitizeChrome(raw: Partial<ChromePrefs> | null | undefined): ChromePrefs {
  const r = raw ?? {}
  const mode = (v: unknown, d: PanelMode): PanelMode => (v === 'pinned' || v === 'smart' ? v : d)
  const current = r.rev === CHROME_REV
  return {
    topbar: mode(r.topbar, DEFAULT_CHROME.topbar),
    sidebar: current ? mode(r.sidebar, DEFAULT_CHROME.sidebar) : 'smart',
    apps: current ? mode(r.apps, DEFAULT_CHROME.apps) : 'smart',
    appsSide: current && (r.appsSide === 'right' || r.appsSide === 'bottom') ? r.appsSide : 'left',
    topbarSide: r.topbarSide === 'bottom' ? 'bottom' : 'top',
    sidebarPresentation: current ? pick(PRESENTATION_OPTIONS, r.sidebarPresentation, DEFAULT_CHROME.sidebarPresentation) : DEFAULT_CHROME.sidebarPresentation,
    // Added in schema 2 without a rev bump: older records keep every choice and get the defaults here.
    mobileNav: pick(MOBILE_NAV_OPTIONS, r.mobileNav, DEFAULT_CHROME.mobileNav),
    mobileLabels: typeof r.mobileLabels === 'boolean' ? r.mobileLabels : DEFAULT_CHROME.mobileLabels,
    rev: CHROME_REV,
    v: CHROME_SCHEMA,
  }
}

/** First-paint mirror of the effective grammar (`companyId.grammar`). The client re-resolves after hydration. */
export const GRAMMAR_COOKIE = 'seumei_grammar'

export function encodeGrammarCookie(companyId: string, grammar: string): string {
  return encodeURIComponent(`${companyId}.${grammar}`)
}

export function decodeGrammarCookie(raw: string | undefined, companyId: string): string | null {
  if (!raw) return null
  const [c, g] = decodeURIComponent(raw).split('.')
  return c === companyId && g ? g : null
}
