import type { BusinessNiche, BusinessType, OperationMode } from '@/domain/onboarding/contracts'
import type { Coupon } from './cart'
import type { StoreThemeId } from './presets'
import type { SampleId } from './samples'
import { type Fit, type SectionKind, type StoreSection, cta, makeSection } from './sections'
import type { FulfillmentKind, PaymentChoice } from './whatsapp'

/**
 * Structural templates (archetypes). Independent from visual presets: a template decides
 * hierarchy, navigation, card anatomy, cart behavior and the order flow; the preset decides
 * color, type and shape. Shared section components, distinct composition.
 */

export const TEMPLATE_IDS = [
  'menu-express',
  'menu-editorial',
  'cafe-padaria',
  'confeitaria-atelier',
  'doceria-pronta',
  'mercado',
  'boutique',
  'artesanal',
  'construcao',
  'beleza',
  'servicos-agenda',
  'essencial',
] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]

export type OrderFlow = 'cart' | 'order-request' | 'quote' | 'booking'

export interface TemplateLayout {
  header: 'compact' | 'editorial' | 'centered'
  mobileNav: 'bottom' | 'drawer' | 'sticky-categories'
  cart: 'bar' | 'drawer' | 'floating'
  /** Spacing rhythm of the store page. */
  density: 'airy' | 'regular' | 'tight'
}

export interface StoreTemplateDefinition {
  id: TemplateId
  version: 1
  label: string
  segments: string
  description: string
  /** Shown in recommendations: why this structure helps. */
  strengths: string[]
  niches: BusinessNiche[]
  sample: SampleId
  altSamples: SampleId[]
  preset: StoreThemeId
  altPresets: StoreThemeId[]
  layout: TemplateLayout
  flow: OrderFlow
  /** Copy of the cart/checkout for this flow. */
  vocabulary: { cart: string; checkout: string; confirm: string; add: string }
  fulfillment: FulfillmentKind[]
  payments: PaymentChoice[]
  coupons: Coupon[]
  /** Overrides the default fit of each section kind for this template. */
  fit: Partial<Record<SectionKind, Fit>>
  home: () => StoreSection[]
  campaign: () => StoreSection[]
  about: () => StoreSection[]
}

const WELCOME: Coupon = { code: 'BEMVINDO10', label: '10% no primeiro pedido', kind: 'percent', value: 10, minSubtotalCents: 3000 }
const BASE_PAY: PaymentChoice[] = ['pix', 'cash', 'card_on_delivery']
const CART_WORDS = { cart: 'Sacola', checkout: 'Revisar pedido', confirm: 'Enviar pedido pelo WhatsApp', add: 'Adicionar' }

/** Content-light defaults: FAQ, testimonials and "about" are opt-in unless the template says otherwise. */
export const DEFAULT_FIT: Record<SectionKind, Fit> = {
  announcement: 'recommended',
  hero: 'recommended',
  'category-nav': 'recommended',
  search: 'optional',
  'product-grid': 'essential',
  carousel: 'optional',
  combos: 'optional',
  promo: 'optional',
  collections: 'optional',
  info: 'recommended',
  'cta-banner': 'optional',
  'whatsapp-float': 'recommended',
  testimonials: 'optional',
  about: 'optional',
  faq: 'unavailable',
  booking: 'unavailable',
  quote: 'unavailable',
  gallery: 'optional',
  steps: 'unavailable',
}

const aboutPage = (text: string) => () => [makeSection('about', { title: 'Nossa história', text }), makeSection('info', { layout: 'cards' }), makeSection('testimonials')]

export const STORE_TEMPLATES: Record<TemplateId, StoreTemplateDefinition> = {
  'menu-express': {
    id: 'menu-express',
    version: 1,
    label: 'Menu Express',
    segments: 'Hamburguerias, pizzarias e fast-food',
    description: 'Categorias fixas no topo, combos em destaque e adicionar em um toque. Sacola sempre visível.',
    strengths: ['Combos com escolhas e adicionais', 'Categorias grudadas no topo ao rolar', 'Barra da sacola fixa no celular'],
    niches: ['BURGER'],
    sample: 'burger',
    altSamples: ['pizza'],
    preset: 'FORNO',
    altPresets: ['COSMIC_DINER', 'BOLD_COMMERCE'],
    layout: { header: 'compact', mobileNav: 'sticky-categories', cart: 'bar', density: 'tight' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME, { code: 'COMBO5', label: 'R$ 5 off em combos', kind: 'fixed', value: 500, minSubtotalCents: 4000, combosOnly: true }],
    fit: { combos: 'essential', carousel: 'recommended', promo: 'recommended', search: 'optional', gallery: 'unavailable' },
    home: () => [
      makeSection('announcement', { text: 'Retirada em ~20 min · entrega no bairro' }),
      makeSection('hero', { variant: 'compact', headline: 'Fome? Monte seu combo.', subheadline: 'Escolha o burger, o acompanhamento e a bebida.', showImage: true, showHours: true, primary: cta('Ver combos', { type: 'anchor', sectionId: 'combos-main' }, { icon: 'arrow' }), secondary: null }),
      makeSection('category-nav', { variant: 'chips', sticky: true, showIcons: true }),
      makeSection('combos', { title: 'Combos', subtitle: 'Mais barato que separado', layout: 'wide' }, 'combos-main'),
      makeSection('promo', { text: 'R$ 5 off em qualquer combo acima de R$ 40', code: 'COMBO5', style: 'ticket' }),
      makeSection('carousel', { title: 'Mais pedidos', source: 'featured', card: 'compact', perView: 4 }),
      makeSection('product-grid', { title: 'Cardápio', card: 'horizontal', columnsMobile: 1, columnsDesktop: 2, groupByCategory: true, showDescription: true }),
      makeSection('whatsapp-float'),
    ],
    campaign: () => [makeSection('hero', { variant: 'banner', headline: 'Terça do combo', subheadline: 'Combos com desconto o dia todo.', primary: cta('Pedir agora', { type: 'open-catalog' }) }), makeSection('combos', { layout: 'cards' })],
    about: aboutPage('Smash na chapa, pão de fermentação própria e molho da casa desde o primeiro dia.'),
  },
  'menu-editorial': {
    id: 'menu-editorial',
    version: 1,
    label: 'Menu Editorial',
    segments: 'Restaurantes, bistrôs e refeições',
    description: 'Cardápio por seções com descrições que ajudam a escolher. Horário e retirada lidos da operação.',
    strengths: ['Cards editoriais com descrição', 'Prato do dia em destaque', 'Informações de atendimento sem duplicar dados'],
    niches: ['RESTAURANT'],
    sample: 'restaurant',
    altSamples: [],
    preset: 'BRAZILIAN_WARMTH',
    altPresets: ['NOIR', 'TORRA'],
    layout: { header: 'editorial', mobileNav: 'drawer', cart: 'drawer', density: 'airy' },
    flow: 'cart',
    vocabulary: { ...CART_WORDS, cart: 'Seu pedido' },
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME],
    fit: { info: 'essential', about: 'recommended', carousel: 'optional', search: 'unavailable' },
    home: () => [
      makeSection('hero', { variant: 'editorial', headline: 'Comida de verdade, feita hoje.', subheadline: 'Peça para retirar ou receba em casa.', primary: cta('Ver cardápio', { type: 'open-catalog' }), secondary: cta('Falar com a casa', { type: 'whatsapp-contact' }, { style: 'outline', icon: 'whatsapp' }) }),
      makeSection('info', { layout: 'inline' }),
      makeSection('product-grid', { title: 'Prato do dia', source: 'featured', card: 'editorial', columnsMobile: 1, columnsDesktop: 2, groupByCategory: false, showDescription: true, limit: 2 }),
      makeSection('category-nav', { variant: 'list', sticky: false, showIcons: false }),
      makeSection('product-grid', { title: 'Cardápio', card: 'editorial', columnsMobile: 1, columnsDesktop: 2, groupByCategory: true, showDescription: true }),
      makeSection('whatsapp-float'),
    ],
    campaign: () => [makeSection('hero', { variant: 'editorial', headline: 'Almoço de domingo', subheadline: 'Encomende até sábado.', primary: cta('Ver pratos', { type: 'open-catalog' }) })],
    about: aboutPage('Cozinha de família, receitas da avó e ingredientes da feira.'),
  },
  'cafe-padaria': {
    id: 'cafe-padaria',
    version: 1,
    label: 'Café & Padaria',
    segments: 'Cafeterias, padarias e bebidas',
    description: 'Categorias em blocos com ícones, fornadas do dia e kits de café da manhã. Repetir pedido é rápido.',
    strengths: ['Atalhos visuais por categoria', 'Tamanhos e leite em um toque', 'Kits de café da manhã'],
    niches: ['CAFE'],
    sample: 'cafe',
    altSamples: [],
    preset: 'TORRA',
    altPresets: ['SOFT_STUDIO', 'LITORAL'],
    layout: { header: 'centered', mobileNav: 'bottom', cart: 'floating', density: 'regular' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME],
    fit: { combos: 'recommended', carousel: 'recommended', 'category-nav': 'essential' },
    home: () => [
      makeSection('hero', { variant: 'split', headline: 'Café quentinho, pão saindo do forno.', subheadline: 'Peça e retire sem fila.', primary: cta('Pedir agora', { type: 'open-catalog' }, { icon: 'bag' }), secondary: null }),
      makeSection('category-nav', { variant: 'tiles', sticky: false, showIcons: true }),
      makeSection('carousel', { title: 'Saiu do forno', source: 'featured', card: 'compact', perView: 4, aspect: 'square' }),
      makeSection('combos', { title: 'Café da manhã', subtitle: 'Kits prontos para dois', layout: 'cards' }),
      makeSection('product-grid', { title: 'Tudo', card: 'compact', columnsMobile: 2, columnsDesktop: 4, groupByCategory: true }),
      makeSection('info', { layout: 'cards' }),
    ],
    campaign: () => [makeSection('promo', { text: 'Café em dobro antes das 9h', code: 'BEMVINDO10', style: 'ticket' }), makeSection('product-grid', { title: 'Para o café', source: 'featured' })],
    about: aboutPage('Torramos os grãos aqui e o pão é de fermentação natural.'),
  },
  'confeitaria-atelier': {
    id: 'confeitaria-atelier',
    version: 1,
    label: 'Confeitaria Atelier',
    segments: 'Bolos, doces personalizados e encomendas',
    description: 'Galeria forte e produto que se monta: tamanho, massa, recheio, cobertura e texto. O pedido vira uma encomenda estruturada.',
    strengths: ['Configurador com prazo de antecedência', 'Galeria e “como funciona”', 'Encomenda organizada para o WhatsApp'],
    niches: ['BAKERY'],
    sample: 'confeitaria',
    altSamples: ['doceria'],
    preset: 'CONFEITO',
    altPresets: ['BOUTIQUE', 'SOFT_STUDIO'],
    layout: { header: 'centered', mobileNav: 'drawer', cart: 'drawer', density: 'airy' },
    flow: 'order-request',
    vocabulary: { cart: 'Sua encomenda', checkout: 'Revisar encomenda', confirm: 'Enviar encomenda pelo WhatsApp', add: 'Montar' },
    fulfillment: ['order', 'pickup', 'delivery'],
    payments: ['pix', 'cash'],
    coupons: [WELCOME],
    fit: { steps: 'recommended', gallery: 'recommended', faq: 'recommended', quote: 'optional', carousel: 'optional', search: 'unavailable' },
    home: () => [
      makeSection('hero', { variant: 'editorial', headline: 'Bolos que viram lembrança.', subheadline: 'Monte sua encomenda com 3 dias de antecedência.', primary: cta('Montar encomenda', { type: 'open-catalog' }), secondary: cta('Tirar dúvidas', { type: 'whatsapp-contact' }, { style: 'ghost', icon: 'whatsapp' }) }),
      makeSection('steps', { title: 'Como funciona a encomenda', items: [{ title: 'Monte', text: 'Escolha tamanho, massa, recheio e o texto.' }, { title: 'Envie', text: 'Sua encomenda chega organizada no nosso WhatsApp.' }, { title: 'Confirme', text: 'Combinamos data, sinal e retirada.' }] }),
      makeSection('product-grid', { title: 'Escolha a base', card: 'large', columnsMobile: 1, columnsDesktop: 3, groupByCategory: true, showDescription: true }),
      makeSection('gallery', { title: 'Feitos recentemente', layout: 'mosaic' }),
      makeSection('faq', { title: 'Antes de encomendar', items: [{ q: 'Com quanto tempo de antecedência?', a: 'Bolos: 3 dias. Kits festa: 5 dias. Datas especiais podem esgotar antes.' }, { q: 'Fazem entrega?', a: 'Sim, na região. A taxa é combinada pelo WhatsApp.' }, { q: 'Como pago?', a: 'Sinal de 50% por Pix para reservar a data.' }] }),
      makeSection('whatsapp-float'),
    ],
    campaign: () => [makeSection('hero', { variant: 'banner', headline: 'Dia das Mães', subheadline: 'Encomendas até quinta.', primary: cta('Ver bolos', { type: 'open-catalog' }) }), makeSection('product-grid', { source: 'featured', card: 'large' })],
    about: aboutPage('Confeitaria artesanal de bairro, sem conservantes.'),
  },
  'doceria-pronta': {
    id: 'doceria-pronta',
    version: 1,
    label: 'Doceria Pronta-entrega',
    segments: 'Doces, kits e itens disponíveis hoje',
    description: 'O que tem hoje primeiro, cards compactos e adicionar com um toque. Caixas e kits como combos.',
    strengths: ['Disponível hoje em destaque', 'Adicionar sem abrir detalhe', 'Caixas sortidas como combo'],
    niches: ['BAKERY'],
    sample: 'doceria',
    altSamples: [],
    preset: 'SOFT_STUDIO',
    altPresets: ['CONFEITO', 'TROPICAL'],
    layout: { header: 'compact', mobileNav: 'sticky-categories', cart: 'bar', density: 'tight' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME],
    fit: { combos: 'recommended', promo: 'recommended', search: 'unavailable' },
    home: () => [
      makeSection('announcement', { text: 'Prontos hoje até as 18h' }),
      makeSection('category-nav', { variant: 'chips', sticky: true, showIcons: true }),
      makeSection('product-grid', { title: 'Disponíveis agora', source: 'available', card: 'compact', columnsMobile: 2, columnsDesktop: 5, groupByCategory: false, limit: 8 }),
      makeSection('combos', { title: 'Caixas para presentear', subtitle: 'Escolha o mix', layout: 'cards' }),
      makeSection('promo', { text: '10% no primeiro pedido', code: 'BEMVINDO10', style: 'strip' }),
      makeSection('product-grid', { title: 'Tudo', card: 'compact', columnsMobile: 2, columnsDesktop: 5, groupByCategory: true }),
    ],
    campaign: () => [makeSection('combos', { title: 'Caixas de Páscoa', layout: 'wide' })],
    about: aboutPage('Doces feitos todo dia de manhã.'),
  },
  mercado: {
    id: 'mercado',
    version: 1,
    label: 'Mercado & Mercearia',
    segments: 'Mercados, conveniência e lojas de giro',
    description: 'Busca no topo, departamentos e lista eficiente com quantidade. Nada de banner gigante: o catálogo é o protagonista.',
    strengths: ['Busca e filtros proeminentes', 'Preço por unidade e quantidade no card', 'Muitos itens sem landing page longa'],
    niches: ['GENERAL_STORE'],
    sample: 'mercado',
    altSamples: ['essencial'],
    preset: 'MARKET_FRESH',
    altPresets: ['BOLD_COMMERCE', 'PRISMA'],
    layout: { header: 'compact', mobileNav: 'bottom', cart: 'bar', density: 'tight' },
    flow: 'cart',
    vocabulary: { ...CART_WORDS, cart: 'Carrinho' },
    fulfillment: ['delivery', 'pickup'],
    payments: BASE_PAY,
    coupons: [WELCOME, { code: 'FEIRA15', label: '15% em hortifruti', kind: 'percent', value: 15, minSubtotalCents: 2000, categoryIds: ['hortifruti'] }],
    fit: { search: 'essential', hero: 'optional', promo: 'recommended', gallery: 'unavailable', testimonials: 'unavailable' },
    home: () => [
      makeSection('search', { placeholder: 'Buscar no mercado', prominent: true, showFilters: true }),
      makeSection('category-nav', { variant: 'tiles', sticky: false, showIcons: true }),
      makeSection('promo', { text: '15% em hortifruti com o cupom', code: 'FEIRA15', style: 'strip' }),
      makeSection('product-grid', { title: 'Ofertas da semana', source: 'promo', card: 'compact', columnsMobile: 2, columnsDesktop: 5, groupByCategory: false, limit: 5 }),
      makeSection('product-grid', { title: 'Departamentos', card: 'compact', columnsMobile: 2, columnsDesktop: 5, groupByCategory: true }),
      makeSection('info', { layout: 'inline' }),
    ],
    campaign: () => [makeSection('promo', { text: 'Quarta verde', code: 'FEIRA15', style: 'ticket' }), makeSection('product-grid', { source: 'promo' })],
    about: aboutPage('O mercado do bairro, agora no celular.'),
  },
  boutique: {
    id: 'boutique',
    version: 1,
    label: 'Boutique & Moda',
    segments: 'Roupas, calçados, acessórios e presentes',
    description: 'Fotografia e coleções em primeiro plano. Tamanho e cor sempre visíveis antes de adicionar.',
    strengths: ['Coleções como vitrines', 'Cards em retrato', 'Variantes obrigatórias e claras'],
    niches: ['FASHION'],
    sample: 'moda',
    altSamples: [],
    preset: 'GALERIA',
    altPresets: ['BOUTIQUE', 'NOIR'],
    layout: { header: 'editorial', mobileNav: 'drawer', cart: 'drawer', density: 'airy' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: [...BASE_PAY, 'online_demo'],
    coupons: [WELCOME],
    fit: { collections: 'recommended', carousel: 'recommended', about: 'optional', search: 'optional' },
    home: () => [
      makeSection('hero', { variant: 'editorial', headline: 'Coleção Verão', subheadline: 'Linho, algodão e cores de areia.', primary: cta('Ver coleção', { type: 'open-catalog' }), secondary: null }),
      makeSection('collections', { title: 'Coleções', layout: 'banners' }),
      makeSection('carousel', { title: 'Novidades', source: 'featured', card: 'editorial', perView: 4, aspect: 'portrait' }),
      makeSection('product-grid', { title: 'Todas as peças', card: 'editorial', columnsMobile: 2, columnsDesktop: 3, groupByCategory: false }),
      makeSection('whatsapp-float', { label: 'Atendimento' }),
    ],
    campaign: () => [makeSection('hero', { variant: 'banner', headline: 'Liquida', subheadline: 'Peças selecionadas.', primary: cta('Ver ofertas', { type: 'open-catalog' }) }), makeSection('product-grid', { source: 'promo', card: 'editorial' })],
    about: aboutPage('Curadoria de peças atemporais, de marcas pequenas.'),
  },
  artesanal: {
    id: 'artesanal',
    version: 1,
    label: 'Artesanal & Personalizados',
    segments: 'Presentes e produtos sob encomenda',
    description: 'Detalhe e personalização em destaque, com limites claros. Ideias fora do catálogo viram orçamento.',
    strengths: ['Campos de personalização validados', 'Prazo de produção visível', 'Orçamento para ideias sob medida'],
    niches: [],
    sample: 'artesanal',
    altSamples: [],
    preset: 'BOTANICA',
    altPresets: ['GALERIA', 'BOUTIQUE'],
    layout: { header: 'centered', mobileNav: 'drawer', cart: 'drawer', density: 'airy' },
    flow: 'order-request',
    vocabulary: { cart: 'Seu pedido', checkout: 'Revisar pedido', confirm: 'Enviar pelo WhatsApp', add: 'Personalizar' },
    fulfillment: ['order', 'pickup', 'delivery'],
    payments: ['pix', 'cash'],
    coupons: [WELCOME],
    fit: { steps: 'recommended', quote: 'recommended', gallery: 'recommended', testimonials: 'optional', faq: 'optional' },
    home: () => [
      makeSection('hero', { variant: 'split', headline: 'Feito à mão, do seu jeito.', subheadline: 'Escolha a peça e personalize.', primary: cta('Ver peças', { type: 'open-catalog' }), secondary: cta('Pedir orçamento', { type: 'quote' }, { style: 'outline' }) }),
      makeSection('steps', { title: 'Como funciona', items: [{ title: 'Escolha', text: 'A peça e as opções.' }, { title: 'Personalize', text: 'Nome, frase ou cores.' }, { title: 'Combine', text: 'Prazo e pagamento pelo WhatsApp.' }] }),
      makeSection('product-grid', { title: 'Peças', card: 'large', columnsMobile: 1, columnsDesktop: 3, groupByCategory: false, showDescription: true }),
      makeSection('quote', { title: 'Tem uma ideia diferente?', text: 'Conte o que imaginou: respondemos com prazo e valor.' }),
      makeSection('gallery', { title: 'Feitos para clientes', layout: 'grid' }),
    ],
    campaign: () => [makeSection('hero', { variant: 'banner', headline: 'Presentes de fim de ano', primary: cta('Ver peças', { type: 'open-catalog' }) })],
    about: aboutPage('Cada peça é feita à mão no nosso ateliê.'),
  },
  construcao: {
    id: 'construcao',
    version: 1,
    label: 'Casa, Construção & Ferragens',
    segments: 'Ferramentas, materiais e utilidades',
    description: 'Busca, departamentos e ficha técnica no card. Unidade/embalagem claras e orçamento para grandes quantidades.',
    strengths: ['Atributos técnicos no card', 'Bitola, tensão e cor como variantes', 'Itens sob orçamento sem preço inventado'],
    niches: ['CONSTRUCTION'],
    sample: 'construcao',
    altSamples: [],
    preset: 'BANCADA',
    altPresets: ['INDUSTRIAL', 'PRISMA'],
    layout: { header: 'compact', mobileNav: 'bottom', cart: 'drawer', density: 'tight' },
    flow: 'quote',
    vocabulary: { cart: 'Lista', checkout: 'Revisar lista', confirm: 'Pedir orçamento pelo WhatsApp', add: 'Adicionar à lista' },
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME],
    fit: { search: 'essential', quote: 'essential', hero: 'optional', gallery: 'unavailable', testimonials: 'unavailable', carousel: 'optional' },
    home: () => [
      makeSection('search', { placeholder: 'Buscar por nome, bitola, tensão…', prominent: true, showFilters: true }),
      makeSection('category-nav', { variant: 'list', sticky: false, showIcons: true }),
      makeSection('product-grid', { title: 'Catálogo', card: 'technical', columnsMobile: 1, columnsDesktop: 2, groupByCategory: true, showDescription: false }),
      makeSection('quote', { title: 'Obra grande?', text: 'Monte a lista e peça orçamento com entrega. Respondemos com preço por quantidade.' }),
      makeSection('info', { layout: 'cards' }),
    ],
    campaign: () => [makeSection('promo', { text: 'Semana da hidráulica', code: 'BEMVINDO10', style: 'ticket' }), makeSection('product-grid', { card: 'technical' })],
    about: aboutPage('Atendemos obras e reformas do bairro há 20 anos.'),
  },
  beleza: {
    id: 'beleza',
    version: 1,
    label: 'Beleza & Cosméticos',
    segments: 'Cosméticos, cuidados e acessórios',
    description: 'Linhas e coleções organizadas, variantes de cor/volume claras e kits de rotina.',
    strengths: ['Linhas como coleções', 'Kits de rotina com brinde', 'Cor e volume visíveis'],
    niches: ['BEAUTY'],
    sample: 'beleza',
    altSamples: [],
    preset: 'BOTANICA',
    altPresets: ['BOUTIQUE', 'SOFT_STUDIO'],
    layout: { header: 'centered', mobileNav: 'bottom', cart: 'drawer', density: 'regular' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: [...BASE_PAY, 'online_demo'],
    coupons: [WELCOME],
    fit: { collections: 'recommended', combos: 'recommended', carousel: 'recommended' },
    home: () => [
      makeSection('hero', { variant: 'split', headline: 'Rotina simples, resultado bonito.', subheadline: 'Linhas para cabelo, pele e maquiagem.', primary: cta('Ver produtos', { type: 'open-catalog' }), secondary: null }),
      makeSection('collections', { title: 'Linhas', layout: 'tiles' }),
      makeSection('carousel', { title: 'Queridinhos', source: 'featured', card: 'large', perView: 4, aspect: 'square' }),
      makeSection('combos', { title: 'Kits de rotina', subtitle: 'Com brinde', layout: 'cards' }),
      makeSection('product-grid', { title: 'Todos', card: 'large', columnsMobile: 2, columnsDesktop: 4, groupByCategory: true }),
    ],
    campaign: () => [makeSection('combos', { title: 'Kits de presente', layout: 'wide' })],
    about: aboutPage('Cosméticos selecionados, sem promessas milagrosas.'),
  },
  'servicos-agenda': {
    id: 'servicos-agenda',
    version: 1,
    label: 'Serviços & Agenda',
    segments: 'Profissionais e negócios por agendamento',
    description: 'Catálogo de serviços com duração e preço. A pessoa escolhe e sugere um horário; a confirmação é pelo WhatsApp.',
    strengths: ['Duração e preço indicativo', 'Escolha de profissional (demonstração)', 'Solicitação de horário pronta para a agenda'],
    niches: ['PROFESSIONAL', 'MAINTENANCE', 'BEAUTY'],
    sample: 'servicos',
    altSamples: [],
    preset: 'PRISMA',
    altPresets: ['MINIMAL', 'BOTANICA'],
    layout: { header: 'compact', mobileNav: 'bottom', cart: 'drawer', density: 'regular' },
    flow: 'booking',
    vocabulary: { cart: 'Sua solicitação', checkout: 'Revisar solicitação', confirm: 'Solicitar horário pelo WhatsApp', add: 'Escolher' },
    fulfillment: ['booking'],
    payments: ['pix', 'cash', 'card_on_delivery'],
    coupons: [WELCOME],
    fit: { booking: 'essential', faq: 'optional', combos: 'unavailable', search: 'unavailable', carousel: 'unavailable' },
    home: () => [
      makeSection('hero', { variant: 'minimal', headline: 'Agende em poucos toques.', subheadline: 'Escolha o serviço e sugira o melhor horário.', primary: cta('Agendar horário', { type: 'booking' }, { icon: 'calendar' }), secondary: null }),
      makeSection('product-grid', { title: 'Serviços', card: 'service', columnsMobile: 1, columnsDesktop: 2, groupByCategory: true, showDescription: true }),
      makeSection('booking'),
      makeSection('info', { showPickup: false, showDelivery: false, showPrep: false, layout: 'inline' }),
    ],
    campaign: () => [makeSection('hero', { variant: 'banner', headline: 'Semana da noiva', primary: cta('Agendar', { type: 'booking' }, { icon: 'calendar' }) })],
    about: aboutPage('Atendimento com hora marcada, sem espera.'),
  },
  essencial: {
    id: 'essencial',
    version: 1,
    label: 'Catálogo Essencial',
    segments: 'Negócio generalista / mini loja',
    description: 'O mínimo que vende: categorias, produtos, detalhe e sacola. Publica em poucos passos.',
    strengths: ['Poucas seções, nada a configurar', 'Funciona para qualquer catálogo pequeno', 'Pedido direto no WhatsApp'],
    niches: ['GENERAL_STORE'],
    sample: 'essencial',
    altSamples: ['mercado'],
    preset: 'MINIMAL',
    altPresets: ['PRISMA', 'LITORAL'],
    layout: { header: 'compact', mobileNav: 'drawer', cart: 'floating', density: 'regular' },
    flow: 'cart',
    vocabulary: CART_WORDS,
    fulfillment: ['pickup', 'delivery'],
    payments: BASE_PAY,
    coupons: [WELCOME],
    fit: {},
    home: () => [
      makeSection('hero', { variant: 'compact', headline: 'Nossos produtos', subheadline: 'Escolha e finalize pelo WhatsApp.', showImage: false, primary: cta('Ver tudo', { type: 'open-catalog' }), secondary: null }),
      makeSection('category-nav', { variant: 'chips', sticky: false, showIcons: false }),
      makeSection('product-grid', { title: 'Produtos', card: 'compact', columnsMobile: 2, columnsDesktop: 3, groupByCategory: false }),
      makeSection('whatsapp-float'),
    ],
    campaign: () => [makeSection('promo', { style: 'ticket' }), makeSection('product-grid', { source: 'promo' })],
    about: aboutPage('Um negócio pequeno, com atendimento de perto.'),
  },
}

export function fitFor(templateId: TemplateId, kind: SectionKind): Fit {
  return STORE_TEMPLATES[templateId].fit[kind] ?? DEFAULT_FIT[kind]
}

/* ---------- Recommendation (deterministic, explainable) ---------- */

export interface TemplateRecommendation {
  templateId: TemplateId
  reason: string
}

const BY_NICHE: Partial<Record<BusinessNiche, TemplateRecommendation[]>> = {
  BURGER: [{ templateId: 'menu-express', reason: 'Você vende lanches: combos e adicionar em um toque aceleram o pedido.' }],
  RESTAURANT: [
    { templateId: 'menu-editorial', reason: 'Restaurantes vendem pela descrição do prato e pelo horário de atendimento.' },
    { templateId: 'menu-express', reason: 'Se o forte é delivery rápido, o menu com combos funciona melhor.' },
  ],
  CAFE: [{ templateId: 'cafe-padaria', reason: 'Cafés vendem por categoria rápida e repetição de pedido.' }],
  BAKERY: [
    { templateId: 'confeitaria-atelier', reason: 'Você trabalha com encomendas: o configurador organiza tamanho, sabor e prazo.' },
    { templateId: 'doceria-pronta', reason: 'Se vende o que está pronto hoje, cards compactos e caixas sortidas.' },
    { templateId: 'cafe-padaria', reason: 'Padaria com balcão e café: fornadas do dia e kits.' },
  ],
  GENERAL_STORE: [
    { templateId: 'mercado', reason: 'Catálogo amplo pede busca e departamentos, não banners.' },
    { templateId: 'essencial', reason: 'Se o catálogo é pequeno, o modelo essencial publica em minutos.' },
  ],
  CONSTRUCTION: [{ templateId: 'construcao', reason: 'Ferragens precisam de ficha técnica e orçamento por quantidade.' }],
  FASHION: [{ templateId: 'boutique', reason: 'Moda vende por foto, coleção e tamanho/cor claros.' }],
  BEAUTY: [
    { templateId: 'beleza', reason: 'Cosméticos se organizam por linha, cor e volume.' },
    { templateId: 'servicos-agenda', reason: 'Se o forte é atendimento no salão, a agenda vem primeiro.' },
  ],
  PROFESSIONAL: [{ templateId: 'servicos-agenda', reason: 'Serviços com duração e preço indicativo, solicitando horário.' }],
  MAINTENANCE: [
    { templateId: 'servicos-agenda', reason: 'Visitas e manutenções são agendadas.' },
    { templateId: 'construcao', reason: 'Se vende peças, a ficha técnica ajuda o cliente a acertar.' },
  ],
}

export function recommendTemplates(input: { niche: BusinessNiche | null; businessType: BusinessType | null; operationModes?: OperationMode[] }): TemplateRecommendation[] {
  let list = (input.niche && BY_NICHE[input.niche]) || []
  if (!list.length) {
    list =
      input.businessType === 'FOOD'
        ? [{ templateId: 'menu-express', reason: 'Para comida, combos e sacola fixa funcionam bem.' }]
        : input.businessType === 'SERVICES'
          ? [{ templateId: 'servicos-agenda', reason: 'Serviços pedem duração, preço e horário.' }]
          : [
              { templateId: 'essencial', reason: 'Um catálogo objetivo para começar sem configurar muito.' },
              { templateId: 'artesanal', reason: 'Se você personaliza produtos, os campos de personalização ajudam.' },
            ]
  }
  if (input.niche === 'BEAUTY' && input.operationModes?.includes('ON_SITE') && !input.operationModes.includes('ONLINE')) list = [...list].reverse()
  const seen = new Set<TemplateId>()
  return list.filter((r) => (seen.has(r.templateId) ? false : (seen.add(r.templateId), true)))
}
