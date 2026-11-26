/**
 * Registry of system themes. Each theme id maps 1:1 to a `[data-theme]` token block in
 * @matriz/tokens/css/seumei.css. Since v2 every theme ships light AND dark palettes;
 * the active one is chosen by `colorMode` (light | dark | system) through `[data-mode]`.
 */
import { RECIPE_VAR_KEYS, type ThemeRecipe, brandRecipe, parseBrandThemeId, recipePalette, recipeVars } from './recipe'

export type ColorMode = 'light' | 'dark' | 'system'

export interface ThemeSwatch {
  background: string
  surface: string
  foreground: string
  accent: string
  /** Text on top of `accent` (primary buttons). Optional for v2 readers. */
  accentForeground?: string
  /** Supporting hue shown in galleries (chart-2). */
  support?: string
}

/** Curated shelves so a growing library stays easy to browse. */
export type ThemeCollectionId = 'comida' | 'moda' | 'servicos' | 'mercado' | 'essenciais' | 'profissional' | 'acolhedor' | 'expressivo' | 'operacional'

export interface ThemeCollection {
  id: ThemeCollectionId
  label: string
  description: string
}

/** Human-readable personality traits. Visual values live in CSS; these describe them for pickers. */
export interface ThemeTraits {
  type: 'grotesca' | 'sans' | 'serifa' | 'mono'
  shape: 'reto' | 'equilibrado' | 'macio'
  depth: 'carimbo' | 'suave' | 'contorno'
  motion: 'ágil' | 'equilibrado' | 'calmo'
}

export interface ThemeDefinition {
  id: string
  label: string
  description: string
  /** Default scheme when the theme is chosen without an explicit mode (legacy readers). */
  colorScheme: 'light' | 'dark'
  swatch: ThemeSwatch
  swatchDark: ThemeSwatch
  /** Legacy ids stay valid for persisted data but are not offered in pickers. */
  hidden?: boolean
  /** v3 metadata (optional, additive). */
  collection?: ThemeCollectionId
  /** Two or three words for the gallery. */
  personality?: string
  /** When the theme helps. Never restricted to a business type. */
  usage?: string
  traits?: ThemeTraits
  /** Real accessibility option (not only an aesthetic). */
  accessibility?: boolean
  /** v4: generated themes. Tokens come from the recipe (inline vars), not from a CSS block. */
  recipe?: ThemeRecipe
  /**
   * Frozen reference system (e.g. `wppcrm`). Never offered in pickers or in the recipe editor and
   * never accepted as a company/personal theme: it is applied only by the experience that owns it.
   */
  locked?: true
}

export const THEME_COLLECTIONS: ThemeCollection[] = [
  { id: 'comida', label: 'Comida & bebida', description: 'Fotos e preços em destaque, tons que abrem o apetite.' },
  { id: 'moda', label: 'Moda & beleza', description: 'Editorial, com respiro e acabamento delicado.' },
  { id: 'servicos', label: 'Serviços & agenda', description: 'Calmo e confiável, para quem atende com hora marcada.' },
  { id: 'mercado', label: 'Mercado & construção', description: 'Denso e direto, para muito item e muita busca.' },
  { id: 'essenciais', label: 'Essenciais', description: 'A identidade SeuMei e as opções de acessibilidade.' },
  { id: 'profissional', label: 'Profissional', description: 'Sóbrio, organizado, transmite confiança.' },
  { id: 'acolhedor', label: 'Acolhedor', description: 'Natural, leve e próximo de quem atende.' },
  { id: 'expressivo', label: 'Expressivo', description: 'Personalidade forte, editorial ou noturna.' },
  { id: 'operacional', label: 'Operacional', description: 'Foco em leitura rápida e trabalho intenso.' },
]

export interface ThemeSystemDefinition {
  id: string
  label: string
  themes: ThemeDefinition[]
}

const BALCAO_LIGHT: ThemeSwatch = { background: '#f4f3ee', surface: '#fcfbf8', foreground: '#15161a', accent: '#5ccf8e', accentForeground: '#15161a', support: '#0e7a6f' }
const BALCAO_DARK: ThemeSwatch = { background: '#0e1014', surface: '#161920', foreground: '#eceef2', accent: '#86e6b0', accentForeground: '#15161a', support: '#3cc9b4' }

function swatchFromRecipe(recipe: ThemeRecipe, scheme: 'light' | 'dark'): ThemeSwatch {
  const p = recipePalette(recipe, scheme)
  return { background: p.paper, surface: p.card, foreground: p.ink, accent: p.primary, accentForeground: p.primaryForeground, support: p.support }
}

interface RecipeThemeInput extends Pick<ThemeDefinition, 'id' | 'label' | 'description' | 'personality' | 'usage'> {
  collection: ThemeCollectionId
  recipe: ThemeRecipe
}

function recipeTheme({ recipe, ...rest }: RecipeThemeInput): ThemeDefinition {
  return {
    ...rest,
    colorScheme: 'light',
    recipe,
    swatch: swatchFromRecipe(recipe, 'light'),
    swatchDark: swatchFromRecipe(recipe, 'dark'),
    traits: { type: recipe.type, shape: recipe.shape, depth: recipe.depth, motion: recipe.motion },
  }
}

/** Generated themes organized by trade. Each one varies type, shape, depth and motion — not only color. */
const RECIPE_THEMES: ThemeDefinition[] = [
  recipeTheme({ id: 'forno', label: 'Forno', collection: 'comida', description: 'Brasa e farinha, títulos fortes.', personality: 'Quente e caseiro', usage: 'Padarias, pizzarias e cozinhas.', recipe: { seed: '#c2410c', neutral: 'quente', shape: 'macio', depth: 'carimbo', type: 'grotesca', motion: 'equilibrado' } }),
  recipeTheme({ id: 'torra', label: 'Torra', collection: 'comida', description: 'Café torrado com serifa de cardápio.', personality: 'Aconchegante', usage: 'Cafeterias e docerias.', recipe: { seed: '#7c4a21', neutral: 'quente', shape: 'equilibrado', depth: 'suave', type: 'serifa', motion: 'calmo' } }),
  recipeTheme({ id: 'horta', label: 'Horta', collection: 'comida', description: 'Verde de feira, leve e arredondado.', personality: 'Fresco e natural', usage: 'Hortifrúti, saudáveis e marmitas.', recipe: { seed: '#3f8f3a', neutral: 'neutro', shape: 'macio', depth: 'suave', type: 'sans', motion: 'equilibrado' } }),
  recipeTheme({ id: 'atelie', label: 'Ateliê', collection: 'moda', description: 'Bordô e serifa editorial, linhas finas.', personality: 'Sofisticado', usage: 'Moda, joias e presentes.', recipe: { seed: '#8a2846', neutral: 'quente', shape: 'macio', depth: 'contorno', type: 'serifa', motion: 'calmo' } }),
  recipeTheme({ id: 'vitrine', label: 'Vitrine', collection: 'moda', description: 'Preto e branco, cantos retos.', personality: 'Minimalista', usage: 'Boutiques e marcas autorais.', recipe: { seed: '#26262b', neutral: 'frio', shape: 'reto', depth: 'contorno', type: 'sans', motion: 'calmo' } }),
  recipeTheme({ id: 'studio', label: 'Studio', collection: 'moda', description: 'Rosa suave com títulos marcantes.', personality: 'Delicado e alegre', usage: 'Salões, estética e beleza.', recipe: { seed: '#c94f86', neutral: 'neutro', shape: 'macio', depth: 'suave', type: 'grotesca', motion: 'equilibrado' } }),
  recipeTheme({ id: 'clinica', label: 'Clínica', collection: 'servicos', description: 'Azul-petróleo sereno e organizado.', personality: 'Confiável', usage: 'Consultórios e terapias.', recipe: { seed: '#0f766e', neutral: 'frio', shape: 'equilibrado', depth: 'suave', type: 'sans', motion: 'calmo' } }),
  recipeTheme({ id: 'oficina', label: 'Oficina', collection: 'servicos', description: 'Âmbar de ferramenta, contorno forte.', personality: 'Prático', usage: 'Assistência técnica e manutenção.', recipe: { seed: '#d97706', neutral: 'frio', shape: 'reto', depth: 'carimbo', type: 'grotesca', motion: 'ágil' } }),
  recipeTheme({ id: 'agenda', label: 'Agenda', collection: 'servicos', description: 'Azul claro, calendário em evidência.', personality: 'Leve e direto', usage: 'Profissionais liberais e aulas.', recipe: { seed: '#2563eb', neutral: 'frio', shape: 'macio', depth: 'suave', type: 'sans', motion: 'equilibrado' } }),
  recipeTheme({ id: 'deposito', label: 'Depósito', collection: 'mercado', description: 'Amarelo de obra sobre cinza concreto.', personality: 'Robusto', usage: 'Material de construção e ferragens.', recipe: { seed: '#eab308', neutral: 'neutro', shape: 'reto', depth: 'carimbo', type: 'grotesca', motion: 'ágil' } }),
  recipeTheme({ id: 'mercearia', label: 'Mercearia', collection: 'mercado', description: 'Vermelho de oferta, leitura rápida.', personality: 'Popular', usage: 'Mercadinhos e conveniência.', recipe: { seed: '#dc2626', neutral: 'quente', shape: 'equilibrado', depth: 'carimbo', type: 'grotesca', motion: 'ágil' } }),
  recipeTheme({ id: 'atacado', label: 'Atacado', collection: 'mercado', description: 'Azul-marinho denso, foco em tabelas.', personality: 'Eficiente', usage: 'Distribuidoras e atacado.', recipe: { seed: '#1e40af', neutral: 'frio', shape: 'reto', depth: 'contorno', type: 'sans', motion: 'ágil' } }),
  recipeTheme({ id: 'pitanga', label: 'Pitanga', collection: 'comida', description: 'Coral de fruta madura, botões carimbados.', personality: 'Alegre · Suculento', usage: 'Sucos, açaí, sorveterias e lanches.', recipe: { seed: '#e8553d', neutral: 'quente', shape: 'macio', depth: 'carimbo', type: 'grotesca', motion: 'ágil' } }),
  recipeTheme({ id: 'maresia', label: 'Maresia', collection: 'acolhedor', description: 'Azul de mar e areia clara, cantos macios.', personality: 'Calmo · Arejado', usage: 'Pousadas, quiosques e negócios de praia.', recipe: { seed: '#0e7490', neutral: 'frio', shape: 'macio', depth: 'suave', type: 'sans', motion: 'calmo' } }),
  recipeTheme({ id: 'cerrado', label: 'Cerrado', collection: 'acolhedor', description: 'Ocre de terra seca e serifa de livro.', personality: 'Terroso · Sereno', usage: 'Empórios, cachaçarias e produtos regionais.', recipe: { seed: '#b45309', neutral: 'quente', shape: 'equilibrado', depth: 'suave', type: 'serifa', motion: 'calmo' } }),
  recipeTheme({ id: 'azulejo', label: 'Azulejo', collection: 'profissional', description: 'Azul de cobalto português, linhas finas.', personality: 'Clássico · Preciso', usage: 'Escritórios, contabilidade e consultorias.', recipe: { seed: '#2b59c3', neutral: 'frio', shape: 'reto', depth: 'contorno', type: 'serifa', motion: 'equilibrado' } }),
  recipeTheme({ id: 'jabuticaba', label: 'Jabuticaba', collection: 'expressivo', description: 'Ameixa profunda com contornos elegantes.', personality: 'Noturno · Marcante', usage: 'Bares de vinho, confeitaria fina e eventos.', recipe: { seed: '#6d2f63', neutral: 'neutro', shape: 'equilibrado', depth: 'contorno', type: 'serifa', motion: 'calmo' } }),
  recipeTheme({ id: 'fliperama', label: 'Fliperama', collection: 'expressivo', description: 'Pink de neon, títulos mono e carimbo.', personality: 'Retrô · Divertido', usage: 'Hamburguerias, games e lojas jovens.', recipe: { seed: '#db2777', neutral: 'frio', shape: 'macio', depth: 'carimbo', type: 'mono', motion: 'ágil' } }),
  recipeTheme({ id: 'erva-mate', label: 'Erva-mate', collection: 'operacional', description: 'Verde de chimarrão, tabelas em mono.', personality: 'Focado · Técnico', usage: 'Estoque, logística e quem vive em planilhas.', recipe: { seed: '#4d7c0f', neutral: 'neutro', shape: 'reto', depth: 'contorno', type: 'mono', motion: 'ágil' } }),
  recipeTheme({ id: 'papiro', label: 'Papiro', collection: 'profissional', description: 'Pedra e papel envelhecido, discreto.', personality: 'Sóbrio · Atemporal', usage: 'Advocacia, cartórios e serviços formais.', recipe: { seed: '#57534e', neutral: 'quente', shape: 'reto', depth: 'suave', type: 'serifa', motion: 'calmo' } }),
]

function brandThemeDefinition(id: string): ThemeDefinition | undefined {
  const parsed = parseBrandThemeId(id)
  if (!parsed) return undefined
  const recipe = brandRecipe(parsed.seed, parsed.neutral)
  return {
    id,
    label: 'Sua marca',
    description: 'Gerado a partir da cor da sua marca, com contraste garantido.',
    colorScheme: 'light',
    collection: 'essenciais',
    recipe,
    swatch: swatchFromRecipe(recipe, 'light'),
    swatchDark: swatchFromRecipe(recipe, 'dark'),
    personality: 'Do seu jeito',
    usage: 'Quando você já tem uma cor de marca.',
    hidden: true,
  }
}

/**
 * Swatches mirror the CSS blocks in @matriz/tokens/css/seumei.css (tested in theme.test.ts):
 * the gallery and the server-side theme-color read these; components always read CSS variables.
 */
export const THEME_SYSTEMS: ThemeSystemDefinition[] = [
  {
    id: 'seumei',
    label: 'SeuMei',
    themes: [
      {
        id: 'balcao',
        label: 'Balcão',
        description: 'Papel, tinta e o bom e velho verde. A cara do SeuMei.',
        colorScheme: 'light',
        swatch: BALCAO_LIGHT,
        swatchDark: BALCAO_DARK,
        collection: 'essenciais',
        personality: 'Original · Carimbado · Direto',
        usage: 'Padrão do SeuMei. Bom para quem quer a identidade da marca.',
        traits: { type: 'grotesca', shape: 'equilibrado', depth: 'carimbo', motion: 'equilibrado' },
      },
      {
        id: 'feira',
        label: 'Feira',
        description: 'Verde vivo de feira livre, com contraste alto.',
        colorScheme: 'light',
        swatch: { background: '#eef4ef', surface: '#fbfdfb', foreground: '#0f2a1d', accent: '#0e7a4f', accentForeground: '#f4fbf6', support: '#0e7a6f' },
        swatchDark: { background: '#0b1410', surface: '#111d17', foreground: '#e4f1e8', accent: '#3ccf8e', accentForeground: '#06140d', support: '#3cc9b4' },
        collection: 'essenciais',
        personality: 'Vivo · Fresco · Confiante',
        usage: 'Para quem quer energia sem perder a leitura.',
        traits: { type: 'grotesca', shape: 'equilibrado', depth: 'carimbo', motion: 'equilibrado' },
      },
      {
        id: 'contraste',
        label: 'Alto contraste',
        description: 'Máxima legibilidade em qualquer luz.',
        colorScheme: 'light',
        swatch: { background: '#ffffff', surface: '#ffffff', foreground: '#000000', accent: '#1a3cff', accentForeground: '#ffffff', support: '#006b3c' },
        swatchDark: { background: '#000000', surface: '#000000', foreground: '#ffffff', accent: '#ffd60a', accentForeground: '#000000', support: '#4dff9e' },
        collection: 'essenciais',
        personality: 'Legível · Nítido · Acessível',
        usage: 'Baixa visão, sol no balcão ou telas antigas.',
        traits: { type: 'grotesca', shape: 'equilibrado', depth: 'carimbo', motion: 'equilibrado' },
        accessibility: true,
      },
      {
        id: 'grafite',
        label: 'Grafite',
        description: 'Grafite frio e azul-aço, com profundidade suave e tipografia enxuta.',
        colorScheme: 'light',
        swatch: { background: '#f3f4f6', surface: '#ffffff', foreground: '#111827', accent: '#2451c7', accentForeground: '#ffffff', support: '#0f766e' },
        swatchDark: { background: '#0d1117', surface: '#151a23', foreground: '#e6e9ef', accent: '#8fb0ff', accentForeground: '#0b1530', support: '#4fd1c5' },
        collection: 'profissional',
        personality: 'Corporativo · Sofisticado · Sereno',
        usage: 'Escritórios, equipes maiores e quem apresenta números a sócios.',
        traits: { type: 'sans', shape: 'equilibrado', depth: 'suave', motion: 'ágil' },
      },
      {
        id: 'sobrado',
        label: 'Sobrado',
        description: 'Azul-marinho e bordô sobre papel, títulos em serifa clássica.',
        colorScheme: 'light',
        swatch: { background: '#f4f3ef', surface: '#fdfcf9', foreground: '#1b2333', accent: '#1f3557', accentForeground: '#fdfcf9', support: '#7a2335' },
        swatchDark: { background: '#10141c', surface: '#171c26', foreground: '#ebe7dd', accent: '#9fb6dd', accentForeground: '#10141c', support: '#e58a9b' },
        collection: 'profissional',
        personality: 'Clássico · Conservador · Confiável',
        usage: 'Negócios tradicionais, de família ou com clientela fiel.',
        traits: { type: 'serifa', shape: 'reto', depth: 'suave', motion: 'equilibrado' },
      },
      {
        id: 'linho',
        label: 'Linho',
        description: 'Branco, tinta e linhas finas. Nada além do necessário.',
        colorScheme: 'light',
        swatch: { background: '#fafafa', surface: '#ffffff', foreground: '#0a0a0a', accent: '#0a0a0a', accentForeground: '#fafafa', support: '#2563eb' },
        swatchDark: { background: '#0a0a0a', surface: '#121212', foreground: '#ededed', accent: '#ededed', accentForeground: '#0a0a0a', support: '#60a5fa' },
        collection: 'profissional',
        personality: 'Minimalista · Clean · Preciso',
        usage: 'Para quem quer silêncio visual e foco total nos dados.',
        traits: { type: 'sans', shape: 'reto', depth: 'contorno', motion: 'ágil' },
      },
      {
        id: 'barro',
        label: 'Barro',
        description: 'Areia, musgo e argila. Cantos macios e sombras quentes.',
        colorScheme: 'light',
        swatch: { background: '#f2efe6', surface: '#fbf9f3', foreground: '#2a241c', accent: '#5b6b2f', accentForeground: '#fbf9f3', support: '#b5562c' },
        swatchDark: { background: '#17140f', surface: '#201c16', foreground: '#efe9dd', accent: '#b7c77a', accentForeground: '#1a1d0c', support: '#f0946a' },
        collection: 'acolhedor',
        personality: 'Orgânico · Acolhedor · Artesanal',
        usage: 'Para quem quer um ambiente de trabalho mais calmo e humano.',
        traits: { type: 'grotesca', shape: 'macio', depth: 'suave', motion: 'calmo' },
      },
      {
        id: 'algodao',
        label: 'Algodão',
        description: 'Azul-céu pastel, superfícies arejadas e cantos bem arredondados.',
        colorScheme: 'light',
        swatch: { background: '#f7f8fc', surface: '#ffffff', foreground: '#232946', accent: '#9cc0ff', accentForeground: '#18204a', support: '#e8836b' },
        swatchDark: { background: '#151826', surface: '#1c2033', foreground: '#e8eaf6', accent: '#a9c8ff', accentForeground: '#151826', support: '#f4a996' },
        collection: 'acolhedor',
        personality: 'Suave · Leve · Amigável',
        usage: 'Equipes que passam o dia no sistema e preferem menos peso visual.',
        traits: { type: 'grotesca', shape: 'macio', depth: 'suave', motion: 'calmo' },
      },
      {
        id: 'revista',
        label: 'Revista',
        description: 'Papel frio, tinta e carmim. Títulos em serifa, contornos finos.',
        colorScheme: 'light',
        swatch: { background: '#f7f7f5', surface: '#ffffff', foreground: '#141414', accent: '#9f1239', accentForeground: '#ffffff', support: '#1e3a8a' },
        swatchDark: { background: '#121212', surface: '#1a1a1a', foreground: '#f2f0ea', accent: '#fb7185', accentForeground: '#1a0509', support: '#93b4ff' },
        collection: 'expressivo',
        personality: 'Editorial · Elegante · Autoral',
        usage: 'Marcas com curadoria, ateliês e quem gosta de tipografia.',
        traits: { type: 'serifa', shape: 'reto', depth: 'contorno', motion: 'equilibrado' },
      },
      {
        id: 'bloco',
        label: 'Bloco',
        description: 'Cobalto elétrico e coral, com carimbo colorido e movimento com mola.',
        colorScheme: 'light',
        swatch: { background: '#f4f6ff', surface: '#ffffff', foreground: '#0d1033', accent: '#2747ff', accentForeground: '#ffffff', support: '#e2483c' },
        swatchDark: { background: '#0a0c24', surface: '#12153a', foreground: '#eef0ff', accent: '#7d8fff', accentForeground: '#0a0c24', support: '#ff8a80' },
        collection: 'expressivo',
        personality: 'Vibrante · Contemporâneo · Jovem',
        usage: 'Equipes jovens e negócios com muita energia no dia a dia.',
        traits: { type: 'grotesca', shape: 'macio', depth: 'carimbo', motion: 'ágil' },
      },
      {
        id: 'onix',
        label: 'Ônix',
        description: 'Carvão profundo e champanhe. No claro, marfim e bronze.',
        colorScheme: 'dark',
        swatch: { background: '#f4f2ee', surface: '#fdfcfa', foreground: '#16151a', accent: '#7a5a1e', accentForeground: '#fdfcfa', support: '#2f5f73' },
        swatchDark: { background: '#0b0b0d', surface: '#141417', foreground: '#efe9dd', accent: '#d4af6a', accentForeground: '#14110a', support: '#7fb6cc' },
        collection: 'expressivo',
        personality: 'Dark premium · Noturno · Refinado',
        usage: 'Bares, operações noturnas e quem prefere telas escuras.',
        traits: { type: 'grotesca', shape: 'equilibrado', depth: 'suave', motion: 'calmo' },
      },
      {
        id: 'usina',
        label: 'Usina',
        description: 'Concreto e laranja de segurança. Cantos retos e carimbo pesado.',
        colorScheme: 'light',
        swatch: { background: '#e7e6e2', surface: '#f4f3f0', foreground: '#1a1b1d', accent: '#f26a1b', accentForeground: '#1a1b1d', support: '#2f6f9f' },
        swatchDark: { background: '#141516', surface: '#1d1f21', foreground: '#ecebe7', accent: '#ff7a2e', accentForeground: '#141516', support: '#6fb0e0' },
        collection: 'operacional',
        personality: 'Industrial · Funcional · Robusto',
        usage: 'Produção, estoque e balcão com muito movimento.',
        traits: { type: 'grotesca', shape: 'reto', depth: 'carimbo', motion: 'ágil' },
      },
      {
        id: 'circuito',
        label: 'Circuito',
        description: 'Ardósia fria e ciano, títulos monoespaçados, contornos nítidos.',
        colorScheme: 'light',
        swatch: { background: '#f1f5f8', surface: '#ffffff', foreground: '#0b1a24', accent: '#007c91', accentForeground: '#ffffff', support: '#4f5bd5' },
        swatchDark: { background: '#071018', surface: '#0d1923', foreground: '#d9f1f7', accent: '#2ad4e8', accentForeground: '#04141a', support: '#9aa3ff' },
        collection: 'operacional',
        personality: 'High-tech · Analítico · Legível',
        usage: 'Para quem vive de painéis, relatórios e indicadores.',
        traits: { type: 'mono', shape: 'reto', depth: 'contorno', motion: 'ágil' },
      },
      ...RECIPE_THEMES,
      {
        id: 'wppcrm',
        label: 'CRM WhatsApp',
        description: 'Sistema de referência da experiência WhatsApp do CRM. Travado.',
        colorScheme: 'light',
        swatch: { background: '#f5f7f9', surface: '#ffffff', foreground: '#12161f', accent: '#009b44', accentForeground: '#030f05', support: '#5358ee' },
        swatchDark: { background: '#080f0b', surface: '#101814', foreground: '#ebeff5', accent: '#37bb62', accentForeground: '#030f05', support: '#6774fc' },
        personality: 'Conversa · Próximo · Ágil',
        usage: 'Aplicado pela experiência WhatsApp do CRM. Não é escolhido como tema.',
        traits: { type: 'sans', shape: 'equilibrado', depth: 'suave', motion: 'ágil' },
        hidden: true,
        locked: true,
      },
      {
        id: 'madrugada',
        label: 'Madrugada',
        description: 'Legado: Balcão no modo escuro.',
        colorScheme: 'dark',
        swatch: BALCAO_DARK,
        swatchDark: BALCAO_DARK,
        hidden: true,
      },
    ],
  },
]

export const DEFAULT_THEME = { themeSystem: 'seumei', theme: 'balcao' } as const
export const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'system', label: 'Sistema' },
]

/** A theme a company or person can choose. Locked systems are registered but never selectable. */
export function isRegisteredTheme(themeSystem: string, theme: string): boolean {
  const found = findTheme(themeSystem, theme)
  return found !== undefined && !found.locked
}

export function isLockedTheme(theme: string, themeSystem: string = DEFAULT_THEME.themeSystem): boolean {
  return findTheme(themeSystem, theme)?.locked === true
}

export function findTheme(themeSystem: string, theme: string): ThemeDefinition | undefined {
  const system = THEME_SYSTEMS.find((s) => s.id === themeSystem)
  if (!system) return undefined
  return system.themes.find((t) => t.id === theme) ?? brandThemeDefinition(theme)
}

/** Inline CSS variables a theme needs (generated themes only; CSS themes return an empty object). */
export function themeVars(theme: string): Record<string, string> {
  const recipe = findTheme(DEFAULT_THEME.themeSystem, theme)?.recipe
  return recipe ? recipeVars(recipe) : {}
}

export function visibleThemes(themeSystem: string = DEFAULT_THEME.themeSystem): ThemeDefinition[] {
  return (THEME_SYSTEMS.find((s) => s.id === themeSystem)?.themes ?? []).filter((t) => !t.hidden && !t.locked)
}

/** Legacy `madrugada` becomes Balcão + dark. Every other id passes through. */
export function normalizeAppearance(theme: string, colorMode: ColorMode | undefined): { theme: string; colorMode: ColorMode } {
  if (theme === 'madrugada') return { theme: 'balcao', colorMode: colorMode && colorMode !== 'light' ? colorMode : 'dark' }
  return { theme, colorMode: colorMode ?? findTheme(DEFAULT_THEME.themeSystem, theme)?.colorScheme ?? 'light' }
}

/** Visible themes grouped by curated collection, in registry order. Empty shelves are omitted. */
export function themesByCollection(themeSystem: string = DEFAULT_THEME.themeSystem): { collection: ThemeCollection; themes: ThemeDefinition[] }[] {
  const themes = visibleThemes(themeSystem)
  return THEME_COLLECTIONS.map((collection) => ({ collection, themes: themes.filter((t) => (t.collection ?? 'essenciais') === collection.id) })).filter((g) => g.themes.length > 0)
}

export type MotionPreference = 'system' | 'reduced'

export interface SystemPreferences {
  theme: string
  layout: 'standard' | 'compact'
  language: string
  colorMode?: ColorMode
  /** v3: personal motion preference. `system` follows prefers-reduced-motion. */
  motion?: MotionPreference
}

export function swatchFor(theme: string, scheme: 'light' | 'dark'): ThemeSwatch {
  const t = findTheme(DEFAULT_THEME.themeSystem, theme) ?? findTheme(DEFAULT_THEME.themeSystem, DEFAULT_THEME.theme)!
  return scheme === 'dark' ? t.swatchDark : t.swatch
}

function resolvedScheme(mode: ColorMode): 'light' | 'dark' {
  if (mode !== 'system') return mode
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Client-side live application. The server renders the same attributes on <html>. */
export function applySystemPreferences(prefs: SystemPreferences) {
  const root = document.documentElement
  const { theme, colorMode } = normalizeAppearance(prefs.theme, prefs.colorMode)
  root.dataset.theme = theme
  for (const key of RECIPE_VAR_KEYS) root.style.removeProperty(key)
  for (const [key, value] of Object.entries(themeVars(theme))) root.style.setProperty(key, value)
  root.dataset.mode = colorMode
  root.dataset.density = prefs.layout
  if (prefs.motion === 'reduced') root.dataset.motion = 'reduced'
  else delete root.dataset.motion
  root.lang = prefs.language
  root.style.colorScheme = colorMode === 'system' ? 'light dark' : colorMode
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', swatchFor(theme, resolvedScheme(colorMode)).background)
}
