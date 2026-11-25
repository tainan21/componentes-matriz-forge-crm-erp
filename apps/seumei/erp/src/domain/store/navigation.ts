import type { OrderFlow, TemplateId } from './templates'

/**
 * Store bottom menu. Every template has one on mobile; what changes is *where it goes*.
 * Food: cardápio · combos · promoções · clube, sacola no topo. Services: serviços · agendar.
 * Destinations are a closed list (no free URLs): each one maps to a real store view.
 */

export const NAV_DESTINATIONS = ['home', 'catalog', 'search', 'combos', 'promos', 'club', 'booking', 'quote', 'about', 'campaign', 'whatsapp', 'cart'] as const
export type NavDestination = (typeof NAV_DESTINATIONS)[number]

export type NavStyle = 'bar' | 'floating' | 'center'
export type CartPlacement = 'top' | 'bottom'

export interface StoreNavItem {
  id: string
  to: NavDestination
  label: string
  enabled: boolean
}

export interface StoreNavConfig {
  style: NavStyle
  /** `top`: sacola no cabeçalho (padrão de comida). `bottom`: sacola como item do menu. */
  cart: CartPlacement
  showLabels: boolean
  items: StoreNavItem[]
}

export const NAV_MIN = 2
export const NAV_MAX = 5

export const DESTINATION_META: Record<NavDestination, { label: string; description: string; flows?: OrderFlow[] }> = {
  home: { label: 'Início', description: 'A página inicial montada no editor.' },
  catalog: { label: 'Produtos', description: 'Catálogo completo com categorias e busca.' },
  search: { label: 'Buscar', description: 'Abre a busca direto no campo de texto.' },
  combos: { label: 'Combos', description: 'Só os combos e kits, com escolhas.' },
  promos: { label: 'Promoções', description: 'Ofertas e cupons ativos num só lugar.' },
  club: { label: 'Clube', description: 'Programa de fidelidade com selos e benefícios. Opcional.' },
  booking: { label: 'Agendar', description: 'Escolher serviço, dia e horário.', flows: ['booking'] },
  quote: { label: 'Orçamento', description: 'Montar a lista e pedir orçamento.', flows: ['quote'] },
  about: { label: 'Sobre', description: 'História, endereço e horários.' },
  campaign: { label: 'Campanha', description: 'A página de campanha do momento.' },
  whatsapp: { label: 'WhatsApp', description: 'Abre a conversa com a loja.' },
  cart: { label: 'Sacola', description: 'Itens escolhidos e revisão do pedido.' },
}

export function isDestinationAvailable(to: NavDestination, flow: OrderFlow): boolean {
  const flows = DESTINATION_META[to].flows
  return !flows || flows.includes(flow)
}

const item = (to: NavDestination, label?: string, enabled = true): StoreNavItem => ({ id: `nav-${to}`, to, label: label ?? DESTINATION_META[to].label, enabled })

/** Defaults per template family: the navigation a customer of that segment expects. */
export function defaultNav(templateId: TemplateId): StoreNavConfig {
  switch (templateId) {
    case 'menu-express':
    case 'doceria-pronta':
      return { style: 'bar', cart: 'top', showLabels: true, items: [item('catalog', 'Cardápio'), item('combos'), item('promos'), item('club', 'Clube', false)] }
    case 'menu-editorial':
      return { style: 'floating', cart: 'top', showLabels: true, items: [item('home'), item('catalog', 'Cardápio'), item('promos', 'Da casa'), item('about', 'A casa')] }
    case 'cafe-padaria':
      return { style: 'center', cart: 'top', showLabels: true, items: [item('home'), item('catalog', 'Cardápio'), item('combos'), item('promos'), item('club', 'Clube')] }
    case 'confeitaria-atelier':
    case 'artesanal':
      return { style: 'floating', cart: 'top', showLabels: true, items: [item('home'), item('catalog', 'Encomendas'), item('about', 'Ateliê'), item('whatsapp', 'Conversar')] }
    case 'mercado':
      return { style: 'bar', cart: 'bottom', showLabels: true, items: [item('home'), item('catalog', 'Corredores'), item('search'), item('promos', 'Ofertas'), item('cart', 'Carrinho')] }
    case 'boutique':
      return { style: 'floating', cart: 'top', showLabels: false, items: [item('home'), item('catalog', 'Coleção'), item('search'), item('campaign', 'Lookbook', false)] }
    case 'construcao':
      return { style: 'bar', cart: 'bottom', showLabels: true, items: [item('catalog', 'Produtos'), item('search'), item('quote', 'Orçamento'), item('whatsapp', 'Vendedor')] }
    case 'beleza':
      return { style: 'center', cart: 'bottom', showLabels: true, items: [item('home'), item('catalog', 'Produtos'), item('cart'), item('promos', 'Kits'), item('club', 'Clube')] }
    case 'servicos-agenda':
      return { style: 'center', cart: 'top', showLabels: true, items: [item('home'), item('catalog', 'Serviços'), item('booking'), item('about', 'Equipe'), item('whatsapp', 'Contato')] }
    default:
      return { style: 'bar', cart: 'top', showLabels: true, items: [item('home'), item('catalog'), item('promos'), item('whatsapp')] }
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function sanitizeNav(raw: unknown, templateId: TemplateId): StoreNavConfig {
  const base = defaultNav(templateId)
  if (!isObj(raw)) return base
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((x): x is Record<string, unknown> => isObj(x) && typeof x.to === 'string' && (NAV_DESTINATIONS as readonly string[]).includes(x.to))
        .slice(0, 8)
        .map((x) => ({ id: typeof x.id === 'string' ? x.id : `nav-${x.to}`, to: x.to as NavDestination, label: typeof x.label === 'string' ? x.label.slice(0, 14) : DESTINATION_META[x.to as NavDestination].label, enabled: x.enabled !== false }))
    : base.items
  return {
    style: raw.style === 'floating' || raw.style === 'center' || raw.style === 'bar' ? raw.style : base.style,
    cart: raw.cart === 'bottom' || raw.cart === 'top' ? raw.cart : base.cart,
    showLabels: raw.showLabels !== false,
    items: items.length >= NAV_MIN ? items : base.items,
  }
}

/** What actually renders: enabled, available for this flow, capped. The cart item follows `cart`. */
export function visibleNavItems(nav: StoreNavConfig, flow: OrderFlow): StoreNavItem[] {
  // An emptied label (mid-edit in the Studio) renders as the destination's name instead of a blank tab.
  const out = nav.items
    .filter((i) => i.enabled && isDestinationAvailable(i.to, flow) && (i.to !== 'cart' || nav.cart === 'bottom'))
    .map((i) => (i.label.trim() ? i : { ...i, label: DESTINATION_META[i.to].label }))
  if (nav.cart !== 'bottom') return out.slice(0, NAV_MAX)
  // With the bag in the menu it must survive the cap: the customer can never lose the way to checkout.
  const cart = out.find((i) => i.to === 'cart') ?? { id: 'nav-cart-auto', to: 'cart' as const, label: DESTINATION_META.cart.label, enabled: true }
  const capped = out.filter((i) => i !== cart).slice(0, NAV_MAX - 1)
  const at = out.indexOf(cart)
  capped.splice(at >= 0 ? Math.min(at, capped.length) : capped.length, 0, cart)
  return capped
}

export function newNavItem(to: NavDestination): StoreNavItem {
  return { ...item(to), id: `nav-${to}-${Date.now().toString(36)}` }
}
