/** Demonstration data. Neutral business vocabulary: the library never owns product rules. */

export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const brlCompact = (n: number) => (n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl(n))
export const num = (n: number) => n.toLocaleString('pt-BR')

export const WEEK = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

export const REVENUE = [8200, 9100, 8700, 10400, 11800, 12600, 11900, 13400, 14100, 13800, 15200, 16900]
export const REVENUE_PREV = [7600, 8300, 8100, 8900, 9700, 10100, 10600, 11200, 11800, 12400, 12900, 13500]
export const COSTS = [5100, 5400, 5300, 6000, 6600, 6900, 6700, 7100, 7400, 7300, 7900, 8400]

export const DAILY_ORDERS = [42, 51, 47, 63, 71, 88, 54]
export const DAILY_TICKETS = [3, 5, 2, 6, 4, 7, 3]

export const CHANNELS = [
  { id: 'loja', label: 'Loja física', value: 46 },
  { id: 'online', label: 'Loja online', value: 28 },
  { id: 'whats', label: 'WhatsApp', value: 18 },
  { id: 'apps', label: 'Apps de entrega', value: 8 },
]

export const TOP_ITEMS = [
  { id: 'a', label: 'Kit Essencial', sublabel: '312 vendas', value: 18400 },
  { id: 'b', label: 'Assinatura Mensal', sublabel: '128 ativas', value: 14100 },
  { id: 'c', label: 'Pacote Premium', sublabel: '64 vendas', value: 9800 },
  { id: 'd', label: 'Serviço Avulso', sublabel: '201 atendimentos', value: 7300 },
  { id: 'e', label: 'Acessórios', sublabel: '540 itens', value: 4200 },
]

export const HEAT_ROWS = ['Manhã', 'Tarde', 'Noite']
export const HEAT_VALUES = [
  [12, 18, 15, 20, 26, 34, 10],
  [22, 25, 28, 30, 38, 46, 21],
  [8, 10, 9, 14, 22, 30, 12],
]

export interface DemoRecord {
  id: string
  code: string
  customer: string
  status: 'pago' | 'pendente' | 'atrasado' | 'rascunho'
  channel: string
  total: number
  date: string
}

export const RECORDS: DemoRecord[] = [
  { id: '1', code: '#1048', customer: 'Helena Prado', status: 'pago', channel: 'Loja online', total: 489, date: '14 nov' },
  { id: '2', code: '#1047', customer: 'Rafael Nogueira', status: 'pendente', channel: 'WhatsApp', total: 1290, date: '14 nov' },
  { id: '3', code: '#1046', customer: 'Studio Bambu', status: 'pago', channel: 'Loja física', total: 3420, date: '13 nov' },
  { id: '4', code: '#1045', customer: 'Marina Costa', status: 'atrasado', channel: 'Loja online', total: 215, date: '12 nov' },
  { id: '5', code: '#1044', customer: 'Café Aurora', status: 'pago', channel: 'Apps de entrega', total: 860, date: '12 nov' },
  { id: '6', code: '#1043', customer: 'João Batista', status: 'rascunho', channel: 'Loja física', total: 145, date: '11 nov' },
  { id: '7', code: '#1042', customer: 'Lúcia Ferraz', status: 'pago', channel: 'WhatsApp', total: 712, date: '11 nov' },
  { id: '8', code: '#1041', customer: 'Oficina Norte', status: 'pendente', channel: 'Loja física', total: 2380, date: '10 nov' },
]

export const STATUS_META: Record<DemoRecord['status'], { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  pago: { label: 'Pago', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  atrasado: { label: 'Atrasado', tone: 'danger' },
  rascunho: { label: 'Rascunho', tone: 'neutral' },
}

export interface DemoProduct {
  id: string
  name: string
  category: 'Cafés' | 'Padaria' | 'Doces' | 'Presentes'
  price: number
  was?: number
  image?: string
  note: string
  rating: number
  tag?: string
}

export const PRODUCTS: DemoProduct[] = [
  { id: 'p1', name: 'Café especial 250g', category: 'Cafés', price: 39, was: 46, image: '/matrizlib/product-coffee.png', note: 'Chocolate e caramelo', rating: 4.9, tag: 'Mais vendido' },
  { id: 'p2', name: 'Croissant de manteiga', category: 'Padaria', price: 9, image: '/matrizlib/product-croissant.png', note: 'Fermentação de 36h', rating: 4.8 },
  { id: 'p3', name: 'Bolo de cenoura', category: 'Doces', price: 42, image: '/matrizlib/product-cake.png', note: 'Cobertura de chocolate', rating: 4.7, tag: 'Novo' },
  { id: 'p4', name: 'Caixa café da manhã', category: 'Presentes', price: 129, image: '/matrizlib/product-kit.png', note: 'Café, geleia e biscoitos', rating: 5 },
  { id: 'p5', name: 'Espresso duplo', category: 'Cafés', price: 8, note: 'Extração de 30s', rating: 4.6 },
  { id: 'p6', name: 'Pão de fermentação natural', category: 'Padaria', price: 24, note: 'Casca crocante', rating: 4.9 },
  { id: 'p7', name: 'Cookie de cacau', category: 'Doces', price: 7, note: 'Com flor de sal', rating: 4.5 },
  { id: 'p8', name: 'Cappuccino', category: 'Cafés', price: 12, note: 'Leite vaporizado', rating: 4.7 },
]

export const TEAM = ['Helena Prado', 'Rafael Nogueira', 'Marina Costa', 'João Batista', 'Lúcia Ferraz']
