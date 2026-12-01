/**
 * Design systems: the unit a company chooses from now on. Each one pairs a tint (`data-theme`) with
 * a grammar (`data-grammar`) and is offered as a single, finished identity.
 *
 * The legacy themes are frozen: they stay registered so persisted companies keep painting exactly
 * as before, but they are no longer offered anywhere a new identity is chosen.
 */
import { type GrammarId, findGrammar } from './grammar'
import { DEFAULT_THEME, findTheme } from './registry'

export type DesignSystemId =
  | 'seumei'
  | 'caderno'
  | 'painel'
  | 'vitrine'
  | 'calmo'
  | 'lambe'
  | 'cupom'
  | 'boutique'
  | 'oficina'
  | 'lousa'
  | 'fliperama'
  | 'quintal'

export interface DesignSystemDefinition {
  id: DesignSystemId
  label: string
  personality: string
  description: string
  usage: string
  /** Tint applied as `data-theme`. */
  theme: string
  /** Grammar applied as `data-grammar`. */
  grammar: GrammarId
  /** The original SeuMei identity. */
  original?: true
}

export const DESIGN_SYSTEMS: DesignSystemDefinition[] = [
  {
    id: 'seumei',
    label: 'SeuMei',
    personality: 'Original · Carimbado · Direto',
    description: 'Papel, tinta e o bom e velho verde. Grotesca firme e carimbo no botão principal.',
    usage: 'A identidade original. Serve para qualquer negócio.',
    theme: 'balcao',
    grammar: 'balcao',
    original: true,
  },
  {
    id: 'caderno',
    label: 'Caderno',
    personality: 'Editorial · Humano · Calmo',
    description: 'Papel frio e carmim, serifa leve nos títulos e réguas finas no lugar de caixas.',
    usage: 'Para quem quer um sistema sereno, com cara de anotação bem feita.',
    theme: 'revista',
    grammar: 'caderno',
  },
  {
    id: 'painel',
    label: 'Painel',
    personality: 'Operacional · Denso · Terminal',
    description: 'Ônix escuro, grade visível, mono nos números e barra lateral de 56 px que abre no hover. Inspirado em Linear e Vercel.',
    usage: 'Para quem vive em tabelas, estoque e muitos pedidos por dia.',
    theme: 'onix',
    grammar: 'painel',
  },
  {
    id: 'vitrine',
    label: 'Vitrine',
    personality: 'Expressivo · Festivo · Revista',
    description: 'Títulos gigantes, pílulas com brilho, cartões flutuantes e fundo com aura de cor. Inspirado em Arc e Framer.',
    usage: 'Para moda, beleza e marcas que vendem pela imagem.',
    theme: 'studio',
    grammar: 'vitrine',
  },
  {
    id: 'calmo',
    label: 'Calmo',
    personality: 'Acessível · Sereno · AAA',
    description: 'Letra de 17 px, alvos de 48 px, foco grosso, zero movimento e contraste AAA. Inspirado no GOV.UK.',
    usage: 'Para quem quer ler sem esforço ou atende com acessibilidade em primeiro lugar.',
    theme: 'contraste',
    grammar: 'calmo',
  },
  {
    id: 'lambe',
    label: 'Lambe-lambe',
    personality: 'Cartaz · Rua · Barulhento',
    description: 'Caixa alta condensada, bordas de 2 px, sombra deslocada e faixa de cor no topo. O cartaz colado no poste.',
    usage: 'Para hamburguerias, eventos, streetwear e quem quer ser notado.',
    theme: 'mercearia',
    grammar: 'lambe',
  },
  {
    id: 'cupom',
    label: 'Cupom',
    personality: 'Comanda · Mono · Mecânico',
    description: 'Tudo em mono, picote tracejado, caixa alta espaçada e papel térmico. A comanda que sai da impressora.',
    usage: 'Para bares, lanchonetes e balcões que vivem de pedido rápido.',
    theme: 'algodao',
    grammar: 'cupom',
  },
  {
    id: 'boutique',
    label: 'Boutique',
    personality: 'Luxo · Silencioso · Editorial',
    description: 'Branco e tinta, serifa fina em versalete espaçado, filetes de 1 px e muito respiro. Nada de sombra.',
    usage: 'Para joalherias, estética, moda autoral e quem vende pelo detalhe.',
    theme: 'linho',
    grammar: 'boutique',
  },
  {
    id: 'oficina',
    label: 'Oficina',
    personality: 'Industrial · Robusto · Sinalizado',
    description: 'Concreto e laranja de segurança, faixa zebrada no topo, condensada pesada e cantos retos de chapa.',
    usage: 'Para oficinas, assistência técnica, construção e serviços de campo.',
    theme: 'usina',
    grammar: 'oficina',
  },
  {
    id: 'lousa',
    label: 'Lousa',
    personality: 'Feira · Giz · Acolhedor',
    description: 'Títulos escritos a giz, moldura de madeira, sublinhado à mão e o verde vivo da feira livre.',
    usage: 'Para hortifrútis, padarias, mercadinhos e cafés de bairro.',
    theme: 'feira',
    grammar: 'lousa',
  },
  {
    id: 'fliperama',
    label: 'Fliperama',
    personality: 'Neon · Noturno · Arcade',
    description: 'Ardósia e ciano com brilho neon, títulos largos, cantos chanfrados e varredura de tela CRT.',
    usage: 'Para games, eletrônicos, tatuagem e bares que abrem à noite.',
    theme: 'circuito',
    grammar: 'fliperama',
  },
  {
    id: 'quintal',
    label: 'Quintal',
    personality: 'Orgânico · Macio · Artesanal',
    description: 'Areia, musgo e argila, cantos bem redondos, sombras quentes e títulos em serifa macia.',
    usage: 'Para artesanato, bem-estar, pet shops e cozinhas afetivas.',
    theme: 'barro',
    grammar: 'quintal',
  },
]

export const DEFAULT_DESIGN_SYSTEM: DesignSystemId = 'seumei'

export function findDesignSystem(id: string | null | undefined): DesignSystemDefinition | undefined {
  return DESIGN_SYSTEMS.find((ds) => ds.id === id)
}

/** The design system a theme id belongs to, if any (frozen and brand themes return undefined). */
export function designSystemForTheme(theme: string | null | undefined): DesignSystemDefinition | undefined {
  return DESIGN_SYSTEMS.find((ds) => ds.theme === theme)
}

/** Grammar that goes with a theme: its design system's, or Balcão for frozen themes. */
export function grammarForTheme(theme: string | null | undefined): GrammarId {
  return designSystemForTheme(theme)?.grammar ?? 'balcao'
}

/** Legacy themes: still valid for persisted data, never offered for a new choice. */
export function isFrozenTheme(theme: string): boolean {
  return designSystemForTheme(theme) === undefined
}

/** Integrity check used by tests: every design system points at a registered tint and grammar. */
export function designSystemIntegrity(): string[] {
  return DESIGN_SYSTEMS.flatMap((ds) => [
    ...(findTheme(DEFAULT_THEME.themeSystem, ds.theme) ? [] : [`${ds.id}: tema ${ds.theme} inexistente`]),
    ...(findGrammar(ds.grammar) && !findGrammar(ds.grammar)?.locked ? [] : [`${ds.id}: gramática ${ds.grammar} inválida`]),
  ])
}
