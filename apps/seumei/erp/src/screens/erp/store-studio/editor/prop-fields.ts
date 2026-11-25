import type { SectionKind } from '@/domain/store/sections'

/**
 * Editable surface of each section kind. Only what helps sell is exposed; there is no free CSS.
 * The properties panel renders these generically and writes back into the typed props.
 */
type Opt = { value: string; label: string }
type Props = Record<string, unknown>

export type FieldSpec = { key: string; label: string; hint?: string; when?: (p: Props) => boolean } & (
  | { type: 'text'; max: number }
  | { type: 'textarea'; max: number }
  | { type: 'select'; options: Opt[] }
  | { type: 'number'; options: number[] }
  | { type: 'limit' }
  | { type: 'switch' }
  | { type: 'category' }
  | { type: 'cta'; nullable?: boolean }
  | { type: 'coupon' }
  | { type: 'items'; fields: { key: string; label: string; multiline?: boolean; max: number }[]; maxItems: number }
)

const CARD: Opt[] = [
  { value: 'compact', label: 'Compacto (grade)' },
  { value: 'large', label: 'Grande com descrição' },
  { value: 'horizontal', label: 'Linha com foto (cardápio)' },
  { value: 'editorial', label: 'Editorial (foto em destaque)' },
  { value: 'technical', label: 'Técnico (atributos)' },
  { value: 'service', label: 'Serviço (duração)' },
]
const SOURCE: Opt[] = [
  { value: 'all', label: 'Todo o catálogo' },
  { value: 'featured', label: 'Destaques' },
  { value: 'available', label: 'Disponíveis agora' },
  { value: 'promo', label: 'Ofertas' },
  { value: 'combos', label: 'Combos e kits' },
  { value: 'category', label: 'Uma categoria' },
]
const isCategory = (p: Props) => p.source === 'category'

export const PROP_FIELDS: Record<SectionKind, FieldSpec[]> = {
  announcement: [
    { key: 'text', label: 'Texto', type: 'text', max: 80 },
    { key: 'tone', label: 'Destaque', type: 'select', options: [{ value: 'accent', label: 'Cor da marca' }, { value: 'inverse', label: 'Contraste' }, { value: 'surface', label: 'Discreto' }] },
  ],
  hero: [
    { key: 'variant', label: 'Formato', type: 'select', options: [{ value: 'split', label: 'Imagem ao lado' }, { value: 'banner', label: 'Banner com imagem de fundo' }, { value: 'editorial', label: 'Editorial (imagem grande)' }, { value: 'compact', label: 'Compacto' }, { value: 'minimal', label: 'Só texto' }] },
    { key: 'headline', label: 'Título', type: 'text', max: 70 },
    { key: 'subheadline', label: 'Subtítulo', type: 'textarea', max: 160 },
    { key: 'showImage', label: 'Mostrar imagem de destaque', type: 'switch', hint: 'A imagem vem do onboarding (Loja › capa). Sem capa, usamos a ilustração do tema.' },
    { key: 'showHours', label: 'Mostrar horário de hoje', type: 'switch', hint: 'Lido da operação da Loja.' },
    { key: 'primary', label: 'Botão principal', type: 'cta' },
    { key: 'secondary', label: 'Botão secundário', type: 'cta', nullable: true },
  ],
  'category-nav': [
    { key: 'variant', label: 'Formato', type: 'select', options: [{ value: 'chips', label: 'Chips roláveis' }, { value: 'tiles', label: 'Blocos com ícone' }, { value: 'list', label: 'Lista' }] },
    { key: 'sticky', label: 'Fixar no topo ao rolar', type: 'switch', when: (p) => p.variant === 'chips' },
    { key: 'showIcons', label: 'Mostrar ícones', type: 'switch' },
  ],
  search: [
    { key: 'placeholder', label: 'Texto de ajuda', type: 'text', max: 50 },
    { key: 'prominent', label: 'Busca em destaque', type: 'switch' },
    { key: 'showFilters', label: 'Atalhos de filtro (ofertas, disponíveis)', type: 'switch' },
  ],
  'product-grid': [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'source', label: 'Produtos', type: 'select', options: SOURCE },
    { key: 'categoryId', label: 'Categoria', type: 'category', when: isCategory },
    { key: 'card', label: 'Card', type: 'select', options: CARD },
    { key: 'columnsMobile', label: 'Colunas no celular', type: 'number', options: [1, 2] },
    { key: 'columnsDesktop', label: 'Colunas no computador', type: 'number', options: [2, 3, 4, 5] },
    { key: 'groupByCategory', label: 'Separar por categoria', type: 'switch', when: (p) => p.source === 'all' },
    { key: 'showDescription', label: 'Mostrar descrição', type: 'switch' },
    { key: 'limit', label: 'Quantidade', type: 'limit' },
  ],
  carousel: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'source', label: 'Produtos', type: 'select', options: SOURCE.filter((o) => o.value !== 'all') },
    { key: 'categoryId', label: 'Categoria', type: 'category', when: isCategory },
    { key: 'card', label: 'Card', type: 'select', options: CARD.filter((o) => o.value !== 'horizontal' && o.value !== 'technical') },
    { key: 'aspect', label: 'Proporção da foto', type: 'select', options: [{ value: 'square', label: 'Quadrada' }, { value: 'portrait', label: 'Retrato' }, { value: 'landscape', label: 'Paisagem' }] },
    { key: 'perView', label: 'Itens visíveis no computador', type: 'number', options: [2, 3, 4, 5] },
    { key: 'arrows', label: 'Setas', type: 'switch' },
    { key: 'dots', label: 'Indicadores', type: 'switch' },
    { key: 'autoplay', label: 'Avançar sozinho', type: 'switch', hint: 'Pausa ao passar o mouse, ao focar e para quem prefere menos movimento.' },
  ],
  combos: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'subtitle', label: 'Subtítulo', type: 'text', max: 80 },
    { key: 'layout', label: 'Formato', type: 'select', options: [{ value: 'wide', label: 'Faixas largas' }, { value: 'cards', label: 'Cards' }] },
  ],
  promo: [
    { key: 'text', label: 'Texto', type: 'text', max: 80 },
    { key: 'code', label: 'Cupom', type: 'coupon' },
    { key: 'style', label: 'Formato', type: 'select', options: [{ value: 'strip', label: 'Faixa' }, { value: 'ticket', label: 'Ticket' }] },
  ],
  collections: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'layout', label: 'Formato', type: 'select', options: [{ value: 'tiles', label: 'Blocos' }, { value: 'banners', label: 'Banners' }] },
  ],
  info: [
    { key: 'layout', label: 'Formato', type: 'select', options: [{ value: 'inline', label: 'Em linha' }, { value: 'cards', label: 'Cards' }] },
    { key: 'showHours', label: 'Horário', type: 'switch' },
    { key: 'showPickup', label: 'Retirada', type: 'switch', hint: 'Só aparece se a retirada estiver ligada na operação.' },
    { key: 'showDelivery', label: 'Entrega', type: 'switch', hint: 'Só aparece se a entrega estiver ligada na operação.' },
    { key: 'showPrep', label: 'Tempo de preparo', type: 'switch' },
  ],
  'cta-banner': [
    { key: 'headline', label: 'Título', type: 'text', max: 60 },
    { key: 'text', label: 'Texto', type: 'textarea', max: 140 },
    { key: 'cta', label: 'Botão', type: 'cta' },
  ],
  'whatsapp-float': [
    { key: 'label', label: 'Texto do botão', type: 'text', max: 20 },
    { key: 'position', label: 'Lado', type: 'select', options: [{ value: 'right', label: 'Direita' }, { value: 'left', label: 'Esquerda' }] },
  ],
  testimonials: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'items', label: 'Depoimentos', type: 'items', maxItems: 6, fields: [{ key: 'name', label: 'Nome', max: 40 }, { key: 'text', label: 'Depoimento', multiline: true, max: 200 }], hint: 'Use só depoimentos reais. Nomes com “exemplo” aparecem marcados na loja.' },
  ],
  about: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'text', label: 'Texto', type: 'textarea', max: 400 },
  ],
  faq: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'items', label: 'Perguntas', type: 'items', maxItems: 8, fields: [{ key: 'q', label: 'Pergunta', max: 90 }, { key: 'a', label: 'Resposta', multiline: true, max: 300 }] },
  ],
  booking: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'subtitle', label: 'Texto', type: 'textarea', max: 160 },
    { key: 'showProfessionals', label: 'Escolher profissional', type: 'switch', hint: 'Lista os profissionais ativos do ERP.' },
  ],
  quote: [
    { key: 'title', label: 'Título', type: 'text', max: 60 },
    { key: 'text', label: 'Texto', type: 'textarea', max: 200 },
    { key: 'cta', label: 'Botão', type: 'cta' },
  ],
  gallery: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'layout', label: 'Formato', type: 'select', options: [{ value: 'mosaic', label: 'Mosaico' }, { value: 'grid', label: 'Grade' }] },
  ],
  steps: [
    { key: 'title', label: 'Título', type: 'text', max: 50 },
    { key: 'items', label: 'Etapas', type: 'items', maxItems: 4, fields: [{ key: 'title', label: 'Etapa', max: 30 }, { key: 'text', label: 'Descrição', multiline: true, max: 120 }] },
  ],
}
