/**
 * Store component registry: every section kind declares its props (typed per kind — no
 * Record<string, unknown>), defaults, limits and where it makes sense. The editor reads this
 * to show only relevant controls; the renderer reads the same config to draw the store.
 */

export type CtaIcon = 'bag' | 'whatsapp' | 'arrow' | 'calendar' | 'none'
export type CtaStyle = 'solid' | 'outline' | 'soft' | 'ghost' | 'link'

/** Typed, pre-validated actions. No free JS/HTML; external links are https-only (see isSafeExternalUrl). */
export type CtaAction =
  | { type: 'open-catalog' }
  | { type: 'open-category'; categoryId: string }
  | { type: 'open-product'; productId: string }
  | { type: 'add-product'; productId: string }
  | { type: 'open-cart' }
  | { type: 'checkout' }
  | { type: 'whatsapp-order' }
  | { type: 'whatsapp-contact' }
  | { type: 'quote' }
  | { type: 'booking' }
  | { type: 'anchor'; sectionId: string }
  | { type: 'external'; url: string }

export type CtaActionType = CtaAction['type']

export interface Cta {
  label: string
  action: CtaAction
  style: CtaStyle
  size: 'sm' | 'md' | 'lg'
  fullWidth: boolean
  icon: CtaIcon
}

export const CTA_ACTION_LABEL: Record<CtaActionType, string> = {
  'open-catalog': 'Abrir catálogo',
  'open-category': 'Abrir categoria',
  'open-product': 'Abrir produto',
  'add-product': 'Adicionar produto ao carrinho',
  'open-cart': 'Abrir carrinho',
  checkout: 'Ir para revisão do pedido',
  'whatsapp-order': 'Iniciar pedido pelo WhatsApp',
  'whatsapp-contact': 'Conversar no WhatsApp',
  quote: 'Solicitar orçamento / encomenda',
  booking: 'Solicitar agendamento (demonstração)',
  anchor: 'Ir para uma seção desta página',
  external: 'Abrir link externo (https)',
}

export const cta = (label: string, action: CtaAction, x: Partial<Omit<Cta, 'label' | 'action'>> = {}): Cta => ({ label, action, style: 'solid', size: 'md', fullWidth: false, icon: 'arrow', ...x })

export type CardVariant = 'compact' | 'large' | 'horizontal' | 'editorial' | 'technical' | 'service'
export type ProductSource = 'all' | 'category' | 'featured' | 'available' | 'promo' | 'combos'

export interface SectionPropsMap {
  announcement: { text: string; tone: 'accent' | 'surface' | 'inverse' }
  hero: { variant: 'banner' | 'split' | 'minimal' | 'editorial' | 'compact'; headline: string; subheadline: string; showImage: boolean; showHours: boolean; primary: Cta; secondary: Cta | null }
  'category-nav': { variant: 'chips' | 'tiles' | 'list'; sticky: boolean; showIcons: boolean }
  search: { placeholder: string; prominent: boolean; showFilters: boolean }
  'product-grid': { title: string; source: ProductSource; categoryId: string | null; card: CardVariant; columnsMobile: 1 | 2; columnsDesktop: 2 | 3 | 4 | 5; showDescription: boolean; groupByCategory: boolean; limit: number | null }
  carousel: { title: string; source: ProductSource; categoryId: string | null; card: CardVariant; perView: 2 | 3 | 4 | 5; arrows: boolean; dots: boolean; autoplay: boolean; aspect: 'square' | 'portrait' | 'landscape' }
  combos: { title: string; subtitle: string; layout: 'cards' | 'wide' }
  promo: { text: string; code: string; style: 'strip' | 'ticket' }
  collections: { title: string; layout: 'tiles' | 'banners' }
  info: { showHours: boolean; showPickup: boolean; showDelivery: boolean; showPrep: boolean; layout: 'inline' | 'cards' }
  'cta-banner': { headline: string; text: string; cta: Cta }
  'whatsapp-float': { label: string; position: 'right' | 'left' }
  testimonials: { title: string; items: { name: string; text: string }[] }
  about: { title: string; text: string }
  faq: { title: string; items: { q: string; a: string }[] }
  booking: { title: string; subtitle: string; showProfessionals: boolean }
  quote: { title: string; text: string; cta: Cta }
  gallery: { title: string; layout: 'grid' | 'mosaic' }
  steps: { title: string; items: { title: string; text: string }[] }
}

export type SectionKind = keyof SectionPropsMap

export type StoreSection = {
  [K in SectionKind]: { id: string; kind: K; enabled: boolean; group?: { id: string; label: string }; props: SectionPropsMap[K] }
}[SectionKind]

export type SectionOf<K extends SectionKind> = Extract<StoreSection, { kind: K }>

export type Fit = 'essential' | 'recommended' | 'optional' | 'unavailable'

export interface SectionDefinition<K extends SectionKind = SectionKind> {
  kind: K
  label: string
  description: string
  group: 'Comercial' | 'Descoberta' | 'Conversão' | 'Conteúdo'
  /** Only one per page. */
  single: boolean
  defaults: () => SectionPropsMap[K]
}

const defs: { [K in SectionKind]: SectionDefinition<K> } = {
  announcement: { kind: 'announcement', label: 'Aviso no topo', description: 'Frase curta: horário, prazo, retirada.', group: 'Conversão', single: true, defaults: () => ({ text: 'Pedidos até 22h', tone: 'accent' }) },
  hero: {
    kind: 'hero',
    label: 'Destaque principal',
    description: 'Abertura da loja com frase, imagem e chamada.',
    group: 'Conversão',
    single: false,
    defaults: () => ({ variant: 'split', headline: 'Bem-vindo à nossa loja', subheadline: 'Escolha, monte seu pedido e combine pelo WhatsApp.', showImage: true, showHours: true, primary: cta('Ver produtos', { type: 'open-catalog' }), secondary: null }),
  },
  'category-nav': { kind: 'category-nav', label: 'Categorias', description: 'Atalhos para as categorias do catálogo.', group: 'Descoberta', single: true, defaults: () => ({ variant: 'chips', sticky: true, showIcons: true }) },
  search: { kind: 'search', label: 'Busca e filtros', description: 'Para catálogos com muitos itens.', group: 'Descoberta', single: true, defaults: () => ({ placeholder: 'Buscar produtos', prominent: true, showFilters: true }) },
  'product-grid': {
    kind: 'product-grid',
    label: 'Lista de produtos',
    description: 'O catálogo em grade ou lista, com o card que combina com o segmento.',
    group: 'Comercial',
    single: false,
    defaults: () => ({ title: 'Cardápio', source: 'all', categoryId: null, card: 'compact', columnsMobile: 2, columnsDesktop: 4, showDescription: false, groupByCategory: true, limit: null }),
  },
  carousel: {
    kind: 'carousel',
    label: 'Carrossel',
    description: 'Destaques que deslizam: mais pedidos, combos, novidades.',
    group: 'Descoberta',
    single: false,
    defaults: () => ({ title: 'Mais pedidos', source: 'featured', categoryId: null, card: 'compact', perView: 4, arrows: true, dots: false, autoplay: false, aspect: 'square' }),
  },
  combos: { kind: 'combos', label: 'Combos e kits', description: 'Produtos compostos com escolhas.', group: 'Comercial', single: true, defaults: () => ({ title: 'Combos', subtitle: 'Monte do seu jeito', layout: 'cards' }) },
  promo: { kind: 'promo', label: 'Cupom / promoção', description: 'Mostra um cupom demonstrativo ativo.', group: 'Conversão', single: false, defaults: () => ({ text: '10% off no primeiro pedido', code: 'BEMVINDO10', style: 'strip' }) },
  collections: { kind: 'collections', label: 'Coleções', description: 'Categorias como vitrines visuais.', group: 'Descoberta', single: true, defaults: () => ({ title: 'Coleções', layout: 'tiles' }) },
  info: { kind: 'info', label: 'Horário e atendimento', description: 'Lê a configuração operacional da Loja (não duplica dados).', group: 'Conversão', single: true, defaults: () => ({ showHours: true, showPickup: true, showDelivery: true, showPrep: true, layout: 'inline' }) },
  'cta-banner': { kind: 'cta-banner', label: 'Faixa de chamada', description: 'Uma chamada com ação configurável.', group: 'Conversão', single: false, defaults: () => ({ headline: 'Peça pelo WhatsApp', text: 'Montamos seu pedido e confirmamos rapidinho.', cta: cta('Chamar no WhatsApp', { type: 'whatsapp-contact' }, { icon: 'whatsapp' }) }) },
  'whatsapp-float': { kind: 'whatsapp-float', label: 'Botão flutuante do WhatsApp', description: 'Atalho fixo para conversar.', group: 'Conversão', single: true, defaults: () => ({ label: 'WhatsApp', position: 'right' }) },
  testimonials: {
    kind: 'testimonials',
    label: 'Depoimentos',
    description: 'Só com depoimentos reais. Os de exemplo aparecem marcados.',
    group: 'Conteúdo',
    single: true,
    defaults: () => ({ title: 'Quem já pediu', items: [{ name: 'Cliente de exemplo', text: 'Chegou certinho e no horário.' }, { name: 'Cliente de exemplo', text: 'Atendimento rápido pelo WhatsApp.' }] }),
  },
  about: { kind: 'about', label: 'Sobre a marca', description: 'Um parágrafo sobre quem faz.', group: 'Conteúdo', single: true, defaults: () => ({ title: 'Quem somos', text: 'Um negócio de bairro, feito por gente que gosta do que faz.' }) },
  faq: {
    kind: 'faq',
    label: 'Perguntas frequentes',
    description: 'Só quando responde dúvidas reais do segmento (prazo, entrega).',
    group: 'Conteúdo',
    single: true,
    defaults: () => ({ title: 'Dúvidas', items: [{ q: 'Qual o prazo?', a: 'Combinamos pelo WhatsApp conforme o pedido.' }] }),
  },
  booking: { kind: 'booking', label: 'Agenda (demonstração)', description: 'Serviço, profissional e horário sugerido.', group: 'Comercial', single: true, defaults: () => ({ title: 'Agende seu horário', subtitle: 'Escolha o serviço e sugira um horário. Confirmamos pelo WhatsApp.', showProfessionals: true }) },
  quote: { kind: 'quote', label: 'Orçamento / encomenda', description: 'Para itens sob medida ou grandes quantidades.', group: 'Conversão', single: true, defaults: () => ({ title: 'Precisa de algo sob medida?', text: 'Descreva o que precisa e respondemos com o orçamento.', cta: cta('Pedir orçamento', { type: 'quote' }, { style: 'outline' }) }) },
  gallery: { kind: 'gallery', label: 'Galeria', description: 'Fotos dos produtos em destaque.', group: 'Conteúdo', single: true, defaults: () => ({ title: 'Galeria', layout: 'mosaic' }) },
  steps: {
    kind: 'steps',
    label: 'Como funciona',
    description: 'Etapas do pedido sob encomenda.',
    group: 'Conteúdo',
    single: true,
    defaults: () => ({ title: 'Como funciona', items: [{ title: 'Escolha', text: 'Monte o pedido com as opções.' }, { title: 'Envie', text: 'Mandamos tudo pelo WhatsApp.' }, { title: 'Confirme', text: 'Combinamos prazo e pagamento.' }] }),
  },
}

export const SECTION_DEFS = defs as { [K in SectionKind]: SectionDefinition<K> }
export const SECTION_KINDS = Object.keys(defs) as SectionKind[]

let seq = 0
export function sectionId(kind: SectionKind) {
  seq += 1
  return `${kind}-${Date.now().toString(36)}${seq.toString(36)}`
}

export function makeSection<K extends SectionKind>(kind: K, props: Partial<SectionPropsMap[K]> = {}, id?: string): SectionOf<K> {
  return { id: id ?? sectionId(kind), kind, enabled: true, props: { ...SECTION_DEFS[kind].defaults(), ...props } } as unknown as SectionOf<K>
}

/** Sections that sell: at least one must stay enabled on the home page. */
export const CATALOG_KINDS: SectionKind[] = ['product-grid', 'carousel', 'combos', 'booking']
