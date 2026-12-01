/**
 * Grammars: the visual language of the whole product (type, shape, depth, borders, motion, density,
 * icons, charts, component variants and voice). Color stays with the tint (`data-theme`).
 * Token values live in @matriz/tokens/css/grammar.css behind `[data-grammar]`; this registry
 * describes them for pickers, tests and the Laboratório, and carries the voice packs.
 */

export type GrammarId =
  | 'balcao'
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
  | 'whatsapp'
export type GrammarDensity = 'standard' | 'compact'
export type GrammarMode = 'light' | 'dark'

export interface VoicePack {
  saved: (what: string) => string
  created: (what: string) => string
  removed: (what: string) => string
  error: string
  retry: string
  emptyTitle: (what: string) => string
  emptyHint: string
  confirmTitle: (what: string) => string
  confirm: string
  cancel: string
  undo: string
  /** Accessible name of the close button of toasts and notices. */
  dismiss: string
  /** Title of the technical-failure state (data could not be loaded). */
  loadError: string
}

export interface GrammarVariants {
  button: 'solid' | 'outline-underline' | 'rect-shortcut' | 'pill' | 'large-label' | 'poster' | 'receipt'
  card: 'elevated' | 'ruled' | 'boxed-header' | 'media-first' | 'tonal' | 'list' | 'poster' | 'perforated'
  table: 'zebra' | 'typographic' | 'grid' | 'cards-mobile' | 'roomy' | 'list' | 'stamped' | 'receipt'
  empty: 'illustrated' | 'quote' | 'terse' | 'hero' | 'guided'
  nav: 'sidebar' | 'sidebar-ruled' | 'sidebar-dense' | 'topbar-large' | 'sidebar-labeled' | 'rail'
}

export interface GrammarDefinition {
  id: GrammarId
  label: string
  personality: string
  description: string
  /** Frozen reference grammar: never offered in pickers or the editor; applied only by its owner. */
  locked?: true
  /** Surprise grammars added on top of the six in the spec. */
  extra?: true
  fonts: { display: string; body: string; data: string }
  /** Human-readable summary of the level-2 tokens (the CSS is the source of truth). */
  traits: { scale: number; radius: string; depth: string; borders: string; motion: string; icons: number; charts: string }
  /** How the tint's accent is applied to the primary action. Drives the contrast pairs tested. */
  accentUsage: 'fill' | 'outline' | 'ink'
  contrastTarget: 'AA' | 'AAA'
  variants: GrammarVariants
  voice: VoicePack
  defaults: { density: GrammarDensity; mode: GrammarMode; tint?: string }
}

const firstUpper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Portuguese agreement for the noun passed to the voice ("venda" → feminine, "cliente" → masculine). */
const FEMININE = /(a|agem|ção|são|dade|ez)$/i
const isFem = (w: string) => FEMININE.test(w.trim())
/** `ag('venda', 'salvo')` → "salva". Works for -o adjectives/participles. */
const ag = (w: string, masc: string) => (isFem(w) ? masc.replace(/o$/, 'a').replace(/O$/, 'A') : masc)
const art = (w: string, m: string, f: string) => (isFem(w) ? f : m)

export const GRAMMARS: GrammarDefinition[] = [
  {
    id: 'balcao',
    label: 'Balcão',
    personality: 'Direto · Confiável · Carimbado',
    description: 'A cara do SeuMei: grotesca firme, carimbo de tinta no botão principal e números alinhados.',
    fonts: { display: 'Bricolage Grotesque', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.2, radius: 'Médio (da tinta)', depth: 'Carimbo + sombra suave', borders: 'Sutis', motion: 'Ágil, 150 ms', icons: 1.75, charts: 'Barras arredondadas' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'solid', card: 'elevated', table: 'zebra', empty: 'illustrated', nav: 'sidebar' },
    voice: {
      saved: (w) => `${firstUpper(w)} ${ag(w, 'salvo')}.`,
      created: (w) => `${firstUpper(w)} ${ag(w, 'registrado')}.`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'removido')}.`,
      error: 'Não deu certo. Nada foi perdido.',
      retry: 'Tentar de novo',
      emptyTitle: (w) => `${art(w, 'Nenhum', 'Nenhuma')} ${w} ainda`,
      emptyHint: 'Quando houver, aparece aqui.',
      confirmTitle: (w) => `Remover ${w}?`,
      confirm: 'Confirmar',
      cancel: 'Cancelar',
      undo: 'Desfazer',
      dismiss: 'Dispensar',
      loadError: 'Não conseguimos carregar agora',
    },
    defaults: { density: 'standard', mode: 'light' },
  },
  {
    id: 'caderno',
    label: 'Caderno',
    personality: 'Editorial · Humano · Calmo',
    description: 'Serifa leve nos títulos, réguas finas no lugar de caixas e divisórias tracejadas.',
    fonts: { display: 'Fraunces', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.25, radius: 'Quase reto (2 px)', depth: 'Nenhuma, réguas de 1 px', borders: 'Finas, tracejadas nos divisores', motion: 'Calmo, fade', icons: 1.25, charts: 'Linhas finas' },
    accentUsage: 'outline',
    contrastTarget: 'AA',
    variants: { button: 'outline-underline', card: 'ruled', table: 'typographic', empty: 'quote', nav: 'sidebar-ruled' },
    voice: {
      saved: (w) => `Pronto, anotamos ${art(w, 'seu', 'sua')} ${w}.`,
      created: (w) => `Pronto, ${w} ${ag(w, 'anotado')} no caderno.`,
      removed: (w) => `Riscamos ${w} da lista.`,
      error: 'Algo não saiu como esperado. Vamos tentar de novo?',
      retry: 'Tentar outra vez',
      emptyTitle: (w) => `Página em branco: ${art(w, 'nenhum', 'nenhuma')} ${w} por aqui`,
      emptyHint: '“Todo caderno começa vazio.” Registre o primeiro quando quiser.',
      confirmTitle: (w) => `Quer mesmo riscar ${w}?`,
      confirm: 'Sim, riscar',
      cancel: 'Deixar como está',
      undo: 'Desfazer',
      dismiss: 'Fechar',
      loadError: 'Essa página não abriu agora',
    },
    defaults: { density: 'standard', mode: 'light' },
  },
  {
    id: 'painel',
    label: 'Painel',
    personality: 'Operacional · Denso · Preciso',
    description: 'Condensada nos títulos, mono nos dados, grade visível, linhas de 32 px e resposta instantânea.',
    fonts: { display: 'Archivo Narrow', body: 'Geist', data: 'Geist Mono' },
    traits: { scale: 1.125, radius: 'Pequeno (4 px)', depth: 'Contorno 1 px, sem sombra', borders: 'Fortes, grade visível', motion: 'Instantâneo, 80 ms', icons: 1.5, charts: 'Linhas 1 px' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'rect-shortcut', card: 'boxed-header', table: 'grid', empty: 'terse', nav: 'sidebar-dense' },
    voice: {
      saved: (w) => `OK · ${w.toUpperCase()} ${ag(w, 'SALVO')}`,
      created: (w) => `OK · ${w.toUpperCase()} ${ag(w, 'REGISTRADO')}`,
      removed: (w) => `OK · ${w.toUpperCase()} ${ag(w, 'REMOVIDO')}`,
      error: 'ERRO · OPERAÇÃO NÃO CONCLUÍDA',
      retry: 'REPETIR',
      emptyTitle: (w) => `0 ${w.toUpperCase()}`,
      emptyHint: 'Sem registros no filtro atual.',
      confirmTitle: (w) => `REMOVER ${w.toUpperCase()}?`,
      confirm: 'EXECUTAR',
      cancel: 'ESC',
      undo: 'DESFAZER',
      dismiss: 'FECHAR',
      loadError: 'ERRO · FALHA AO CARREGAR',
    },
    defaults: { density: 'compact', mode: 'dark' },
  },
  {
    id: 'vitrine',
    label: 'Vitrine',
    personality: 'Expressivo · Visual · Festivo',
    description: 'Títulos enormes, botões em pílula com brilho, sombras longas e movimento com mola.',
    fonts: { display: 'Syne', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.333, radius: 'Grande (20 px / pílula)', depth: 'Sombra longa + blur', borders: 'Sem borda', motion: 'Generoso, com mola', icons: 2, charts: 'Traço grosso' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'pill', card: 'media-first', table: 'cards-mobile', empty: 'hero', nav: 'topbar-large' },
    voice: {
      saved: () => 'Tudo certo, ficou lindo!',
      created: (w) => `Mais ${art(w, 'um', 'uma')} ${w}!`,
      removed: (w) => `${firstUpper(w)} saiu de cena.`,
      error: 'Opa, travou aqui. Bora de novo?',
      retry: 'Bora de novo',
      emptyTitle: (w) => `Sua vitrine de ${w} está esperando`,
      emptyHint: 'O primeiro é o mais especial.',
      confirmTitle: (w) => `Tirar ${w} da vitrine?`,
      confirm: 'Pode tirar',
      cancel: 'Melhor não',
      undo: 'Voltar',
      dismiss: 'Fechar',
      loadError: 'Ops, essa vitrine não abriu',
    },
    defaults: { density: 'standard', mode: 'light' },
  },
  {
    id: 'calmo',
    label: 'Calmo',
    personality: 'Acessível · Sereno · Explícito',
    description: 'Humanista de alta legibilidade a 17 px, alvos de 48 px, foco grosso, nada se mexe e contraste AAA.',
    fonts: { display: 'Atkinson Hyperlegible', body: 'Atkinson Hyperlegible', data: 'Atkinson Hyperlegible' },
    traits: { scale: 1.2, radius: 'Médio (12 px)', depth: 'Superfícies tonais', borders: 'Grossa no foco', motion: 'Nenhum', icons: 2, charts: 'Barras grossas' },
    accentUsage: 'fill',
    contrastTarget: 'AAA',
    variants: { button: 'large-label', card: 'tonal', table: 'roomy', empty: 'guided', nav: 'sidebar-labeled' },
    voice: {
      saved: (w) => `${art(w, 'Seu', 'Sua')} ${w} foi ${ag(w, 'salvo')} com sucesso.`,
      created: (w) => `${art(w, 'Seu', 'Sua')} ${w} foi ${ag(w, 'salvo')} com sucesso.`,
      removed: (w) => `${art(w, 'O', 'A')} ${w} foi ${ag(w, 'removido')}. Você pode desfazer agora.`,
      error: 'Não foi possível concluir. Seus dados continuam como estavam. Você pode tentar de novo.',
      retry: 'Tentar de novo',
      emptyTitle: (w) => `Você ainda não tem ${w}`,
      emptyHint: 'Use o botão abaixo para criar o primeiro. Leva menos de um minuto.',
      confirmTitle: (w) => `Você quer remover ${art(w, 'este', 'esta')} ${w}?`,
      confirm: 'Sim, remover',
      cancel: 'Não, voltar',
      undo: 'Desfazer remoção',
      dismiss: 'Fechar este aviso',
      loadError: 'Não foi possível carregar esta página agora',
    },
    defaults: { density: 'standard', mode: 'light' },
  },
  {
    id: 'lambe',
    label: 'Lambe-lambe',
    personality: 'Cartaz · Rua · Barulhento',
    description: 'O cartaz colado no poste: caixa alta condensada, bordas grossas, faixa de cor no topo e impressão desalinhada.',
    extra: true,
    fonts: { display: 'Anton', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.414, radius: 'Reto (0)', depth: 'Deslocada na cor da tinta', borders: 'Grossas (2 px)', motion: 'Carimbo, 120 ms', icons: 2.5, charts: 'Traço grosso, reto' },
    accentUsage: 'ink',
    contrastTarget: 'AA',
    variants: { button: 'poster', card: 'poster', table: 'stamped', empty: 'hero', nav: 'sidebar' },
    voice: {
      saved: () => 'SALVO. NA PAREDE.',
      created: (w) => `${w.toUpperCase()} NA RUA!`,
      removed: (w) => `${w.toUpperCase()} ${ag(w, 'ARRANCADO')}.`,
      error: 'DEU RUIM. NADA SE PERDEU.',
      retry: 'COLAR DE NOVO',
      emptyTitle: (w) => `PAREDE VAZIA: SEM ${w.toUpperCase()}`,
      emptyHint: 'Cole o primeiro cartaz.',
      confirmTitle: (w) => `ARRANCAR ${w.toUpperCase()}?`,
      confirm: 'ARRANCAR',
      cancel: 'DEIXA',
      undo: 'COLAR DE VOLTA',
      dismiss: 'TIRAR',
      loadError: 'NÃO CARREGOU',
    },
    defaults: { density: 'standard', mode: 'light' },
  },
  {
    id: 'cupom',
    label: 'Cupom',
    personality: 'Comanda · Exato · Mecânico',
    description: 'A comanda da impressora térmica: tudo em mono, tracejado de picote, caixa alta espaçada e zero sombra.',
    extra: true,
    fonts: { display: 'Geist Mono', body: 'Geist Mono', data: 'Geist Mono' },
    traits: { scale: 1.125, radius: 'Reto (0)', depth: 'Nenhuma', borders: 'Tracejadas (picote)', motion: 'Mecânico, 90 ms', icons: 1.5, charts: 'Traço fino, reto' },
    accentUsage: 'ink',
    contrastTarget: 'AA',
    variants: { button: 'receipt', card: 'perforated', table: 'receipt', empty: 'terse', nav: 'sidebar-dense' },
    voice: {
      saved: (w) => `*** ${w.toUpperCase()} ${ag(w, 'SALVO')} ***`,
      created: (w) => `*** ${w.toUpperCase()} ${ag(w, 'IMPRESSO')} ***`,
      removed: (w) => `--- ${w.toUpperCase()} ${ag(w, 'CANCELADO')} ---`,
      error: '!!! FALHA NA IMPRESSÃO. NADA FOI PERDIDO.',
      retry: 'REIMPRIMIR',
      emptyTitle: (w) => `SEM ${w.toUpperCase()} NO ROLO`,
      emptyHint: 'O próximo sai aqui.',
      confirmTitle: (w) => `CANCELAR ${w.toUpperCase()}?`,
      confirm: 'CANCELAR ITEM',
      cancel: 'MANTER',
      undo: 'ESTORNAR',
      dismiss: 'FECHAR',
      loadError: '!!! FALHA AO CARREGAR',
    },
    defaults: { density: 'compact', mode: 'light' },
  },
  {
    id: 'boutique',
    label: 'Boutique',
    personality: 'Luxo · Silencioso · Editorial',
    description: 'Serifa fina em versalete espaçado, filetes de 1 px, botão contornado e muito respiro. Zero sombra.',
    extra: true,
    fonts: { display: 'Fraunces (light)', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.333, radius: 'Reto (0)', depth: 'Nenhuma', borders: 'Filete 1 px', motion: 'Lento, 260 ms', icons: 1.25, charts: 'Traço fino, reto' },
    accentUsage: 'ink',
    contrastTarget: 'AA',
    variants: { button: 'outline-underline', card: 'ruled', table: 'typographic', empty: 'quote', nav: 'sidebar-ruled' },
    voice: {
      saved: (w) => `${firstUpper(art(w, 'Seu', 'Sua'))} ${w} foi ${ag(w, 'guardado')} com cuidado.`,
      created: (w) => `${firstUpper(art(w, 'Um novo', 'Uma nova'))} ${w}, com todo o esmero.`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'retirado')} da coleção.`,
      error: 'Algo não saiu como deveria. Nada se perdeu.',
      retry: 'Tentar novamente',
      emptyTitle: (w) => `${firstUpper(art(w, 'Nenhum', 'Nenhuma'))} ${w} por enquanto`,
      emptyHint: 'A primeira peça merece atenção.',
      confirmTitle: (w) => `Retirar ${art(w, 'este', 'esta')} ${w}?`,
      confirm: 'Retirar',
      cancel: 'Manter',
      undo: 'Restaurar',
      dismiss: 'Fechar',
      loadError: 'Não foi possível carregar',
    },
    defaults: { density: 'standard', mode: 'light', tint: 'linho' },
  },
  {
    id: 'oficina',
    label: 'Oficina',
    personality: 'Industrial · Robusto · Sinalizado',
    description: 'Faixa zebrada de segurança, condensada pesada, chapa reta com borda de 2 px e números em mono.',
    extra: true,
    fonts: { display: 'Archivo Narrow (bold)', body: 'Geist', data: 'Geist Mono' },
    traits: { scale: 1.25, radius: 'Reto (0)', depth: 'Chapa deslocada', borders: 'Grossas (2 px)', motion: 'Seco, 110 ms', icons: 2.25, charts: 'Barras retas' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'rect-shortcut', card: 'boxed-header', table: 'grid', empty: 'terse', nav: 'sidebar-dense' },
    voice: {
      saved: (w) => `${firstUpper(w)} ${ag(w, 'conferido')} e ${ag(w, 'salvo')}.`,
      created: (w) => `${firstUpper(w)} na bancada.`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'descartado')}.`,
      error: 'Falhou. Nenhuma peça se perdeu.',
      retry: 'Refazer',
      emptyTitle: (w) => `Bancada vazia: sem ${w}`,
      emptyHint: 'Abra o primeiro serviço.',
      confirmTitle: (w) => `Descartar ${w}?`,
      confirm: 'Descartar',
      cancel: 'Voltar',
      undo: 'Desfazer',
      dismiss: 'Fechar',
      loadError: 'Falha ao carregar',
    },
    defaults: { density: 'compact', mode: 'light', tint: 'usina' },
  },
  {
    id: 'lousa',
    label: 'Lousa',
    personality: 'Feira · Giz · Acolhedor',
    description: 'Títulos escritos a giz, moldura de madeira, sublinhado à mão e etiquetas de preço da feira.',
    extra: true,
    fonts: { display: 'Caveat', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.333, radius: 'Leve (0.375 rem)', depth: 'Moldura de madeira', borders: 'Médias (2 px)', motion: 'Ágil, 160 ms', icons: 2, charts: 'Barras arredondadas' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'solid', card: 'boxed-header', table: 'zebra', empty: 'illustrated', nav: 'sidebar-labeled' },
    voice: {
      saved: (w) => `Anotado na lousa: ${w}!`,
      created: (w) => `${firstUpper(w)} ${ag(w, 'fresquinho')} na banca!`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'apagado')} da lousa.`,
      error: 'O giz quebrou. Nada se perdeu.',
      retry: 'Escrever de novo',
      emptyTitle: (w) => `Lousa limpa: ${art(w, 'nenhum', 'nenhuma')} ${w}`,
      emptyHint: 'Escreva a primeira oferta do dia.',
      confirmTitle: (w) => `Apagar ${w} da lousa?`,
      confirm: 'Apagar',
      cancel: 'Deixar',
      undo: 'Reescrever',
      dismiss: 'Fechar',
      loadError: 'Não deu para ler a lousa',
    },
    defaults: { density: 'standard', mode: 'light', tint: 'feira' },
  },
  {
    id: 'fliperama',
    label: 'Fliperama',
    personality: 'Neon · Noturno · Arcade',
    description: 'Brilho neon no botão principal, títulos largos em caixa alta, cantos chanfrados e varredura CRT.',
    extra: true,
    fonts: { display: 'Syne (extra bold)', body: 'Geist', data: 'Geist Mono' },
    traits: { scale: 1.414, radius: 'Chanfrado (2 px)', depth: 'Brilho neon', borders: 'Neon 1 px', motion: 'Elástico, 180 ms', icons: 2, charts: 'Linha com brilho' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'pill', card: 'tonal', table: 'grid', empty: 'hero', nav: 'rail' },
    voice: {
      saved: () => 'CHECKPOINT SALVO',
      created: (w) => `+1 ${w.toUpperCase()}! COMBO!`,
      removed: (w) => `${w.toUpperCase()} FORA DO JOGO`,
      error: 'GAME OVER? NÃO: NADA SE PERDEU.',
      retry: 'CONTINUAR?',
      emptyTitle: (w) => `INSIRA ${art(w, 'UM', 'UMA')} ${w.toUpperCase()}`,
      emptyHint: 'Aperte start para começar.',
      confirmTitle: (w) => `Tirar ${w} do jogo?`,
      confirm: 'Tirar',
      cancel: 'Voltar',
      undo: 'Voltar uma fase',
      dismiss: 'Fechar',
      loadError: 'SEM SINAL',
    },
    defaults: { density: 'compact', mode: 'dark', tint: 'circuito' },
  },
  {
    id: 'quintal',
    label: 'Quintal',
    personality: 'Orgânico · Macio · Artesanal',
    description: 'Cantos bem redondos, sombras quentes e difusas, serifa macia nos títulos e pílulas por toda parte.',
    extra: true,
    fonts: { display: 'Fraunces (soft)', body: 'Geist', data: 'Geist (tabular)' },
    traits: { scale: 1.25, radius: 'Muito redondo (1.25 rem)', depth: 'Sombra quente difusa', borders: 'Sem bordas', motion: 'Com mola, 240 ms', icons: 1.75, charts: 'Barras arredondadas' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'pill', card: 'tonal', table: 'cards-mobile', empty: 'illustrated', nav: 'sidebar' },
    voice: {
      saved: (w) => `Prontinho, ${w} ${ag(w, 'guardado')} com carinho.`,
      created: (w) => `${firstUpper(art(w, 'Mais um', 'Mais uma'))} ${w} no quintal!`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'tirado')} do quintal.`,
      error: 'Ops, não deu certo. Nada se perdeu.',
      retry: 'Tentar de novo',
      emptyTitle: (w) => `Ainda ${art(w, 'nenhum', 'nenhuma')} ${w} por aqui`,
      emptyHint: 'Plante a primeira semente.',
      confirmTitle: (w) => `Tirar ${w}?`,
      confirm: 'Tirar',
      cancel: 'Deixar',
      undo: 'Desfazer',
      dismiss: 'Fechar',
      loadError: 'Não conseguimos carregar agora',
    },
    defaults: { density: 'standard', mode: 'light', tint: 'barro' },
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    personality: 'Conversa · Próximo · Ágil',
    description: 'A gramática da experiência WhatsApp do CRM. Travada: só a experiência dona aplica.',
    locked: true,
    fonts: { display: 'Fonte do sistema', body: 'Fonte do sistema', data: 'Fonte do sistema' },
    traits: { scale: 1.15, radius: '8 px / bolhas 18 px', depth: 'Plana', borders: 'Nenhuma', motion: 'Ágil, 140 ms', icons: 2, charts: 'Simples' },
    accentUsage: 'fill',
    contrastTarget: 'AA',
    variants: { button: 'solid', card: 'list', table: 'list', empty: 'terse', nav: 'rail' },
    voice: {
      saved: () => 'Salvo ✓',
      created: (w) => `${firstUpper(w)} ${ag(w, 'enviado')} ✓`,
      removed: (w) => `${firstUpper(w)} ${ag(w, 'apagado')}`,
      error: 'Não enviado. Toque para tentar de novo.',
      retry: 'Reenviar',
      emptyTitle: () => 'Nenhuma conversa',
      emptyHint: 'As mensagens aparecem aqui.',
      confirmTitle: (w) => `Apagar ${w}?`,
      confirm: 'Apagar',
      cancel: 'Cancelar',
      undo: 'Desfazer',
      dismiss: 'Fechar',
      loadError: 'Não foi possível carregar',
    },
    defaults: { density: 'compact', mode: 'light', tint: 'wppcrm' },
  },
]

export const DEFAULT_GRAMMAR: GrammarId = 'balcao'

export function findGrammar(id: string | null | undefined): GrammarDefinition | undefined {
  return GRAMMARS.find((g) => g.id === id)
}

/** Grammars a company or person can choose (locked ones are applied only by their owner). */
export function selectableGrammars(): GrammarDefinition[] {
  return GRAMMARS.filter((g) => !g.locked)
}

/** Tolerant read: unknown, missing or locked values become Balcão (no destructive migration). */
export function normalizeGrammar(id: unknown, o: { allowLocked?: boolean } = {}): GrammarId {
  const g = typeof id === 'string' ? findGrammar(id) : undefined
  if (!g || (g.locked && !o.allowLocked)) return DEFAULT_GRAMMAR
  return g.id
}

export function voiceOf(id: string | null | undefined): VoicePack {
  return (findGrammar(id) ?? GRAMMARS[0]).voice
}

export interface ContrastPair {
  id: 'text' | 'text-card' | 'muted' | 'action'
  label: string
  /** CSS custom property names (without `var()`), resolved against the tint + grammar in use. */
  fg: string
  bg: string
  min: number
}

/**
 * Text/background pairs every grammar must pass, given how it applies the tint's accent.
 * Single source for the pure test (grammar.test.ts) and the live checker of the Laboratório.
 */
export function contrastPairsFor(g: Pick<GrammarDefinition, 'accentUsage' | 'contrastTarget'>): ContrastPair[] {
  const min = g.contrastTarget === 'AAA' ? 7 : 4.5
  const action: Record<GrammarDefinition['accentUsage'], Pick<ContrastPair, 'fg' | 'bg'>> = {
    fill: { fg: '--primary-foreground', bg: '--primary' },
    outline: { fg: '--foreground', bg: '--background' },
    ink: { fg: '--background', bg: '--foreground' },
  }
  return [
    { id: 'text', label: 'Texto sobre o fundo', fg: '--foreground', bg: '--background', min },
    { id: 'text-card', label: 'Texto sobre cartões', fg: '--foreground', bg: '--card', min },
    { id: 'muted', label: 'Texto de apoio', fg: '--muted-foreground', bg: '--background', min },
    { id: 'action', label: 'Botão principal', ...action[g.accentUsage], min },
  ]
}

/** Paints a grammar on <html>. AppearanceSync is the only caller at runtime. */
export function applyGrammar(id: GrammarId) {
  document.documentElement.dataset.grammar = id
}
