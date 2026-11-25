import { fixedExpenses, recipe, v } from './shared'
import type { SeedPack } from './types'

const sizes = (base: string, sku: string, priceCents: number, stock: [number, number, number, number]) =>
  (['P', 'M', 'G', 'GG'] as const).map((s, i) => v(`var_${base}_${s.toLowerCase()}`, s, priceCents, `${sku}-${s}`, stock[i]))

/** Embalagem padrão de toda venda: sacola + papel de seda + etiqueta. */
const bag = (productId: string, variantId: string) => recipe(productId, variantId, [['ing_sacola', 1], ['ing_seda', 1], ['ing_tag', 1]])

const PRODUCTS: SeedPack['products'] = [
  { id: 'prd_camiseta', name: 'Camiseta básica algodão', description: 'Malha penteada 30.1, corte reto.', categoryId: 'cat_camisetas', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('cam', 'CAM-BAS', 7900, [8, 14, 11, 3]), tags: ['mais vendido'], favorite: true, prepMinutes: 0 },
  { id: 'prd_regata', name: 'Regata canelada', description: 'Ribana com elastano.', categoryId: 'cat_camisetas', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('reg', 'REG-CAN', 5900, [6, 9, 2, 0]), tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_jeans', name: 'Calça jeans reta', description: 'Denim 100% algodão, lavagem média.', categoryId: 'cat_calcas', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('jea', 'CAL-JEA', 18900, [4, 7, 6, 2]), tags: ['mais vendido'], favorite: true, prepMinutes: 0 },
  { id: 'prd_alfaiataria', name: 'Calça alfaiataria', description: 'Cintura alta, tecido com caimento.', categoryId: 'cat_calcas', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('alf', 'CAL-ALF', 21900, [3, 5, 4, 1]), tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_vestido', name: 'Vestido midi floral', description: 'Viscose estampada, alça regulável.', categoryId: 'cat_vestidos', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('ves', 'VES-MID', 24900, [2, 4, 3, 1]), tags: ['coleção verão'], favorite: true, prepMinutes: 0 },
  { id: 'prd_jaqueta', name: 'Jaqueta jeans', description: 'Oversized, botões metálicos.', categoryId: 'cat_casacos', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: sizes('jaq', 'JAQ-JEA', 29900, [1, 3, 2, 0]), tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_bolsa', name: 'Bolsa tiracolo couro', description: 'Couro legítimo, alça ajustável.', categoryId: 'cat_acessorios', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_bolsa_car', 'Caramelo', 25900, 'ACE-BOL-CAR', 5), v('var_bolsa_pre', 'Preta', 25900, 'ACE-BOL-PRE', 7)], tags: [], favorite: true, prepMinutes: 0 },
  { id: 'prd_cinto', name: 'Cinto de couro', description: 'Fivela dourada.', categoryId: 'cat_acessorios', status: 'active', type: 'resale', channels: ['counter'], variants: [v('var_cinto', 'Único', 8900, 'ACE-CIN', 12)], tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_kit', name: 'Kit 3 camisetas', description: 'Três camisetas básicas, cores sortidas.', categoryId: 'cat_camisetas', status: 'active', type: 'combo', channels: ['counter', 'online'], variants: [v('var_kit', 'Sortido', 19900, 'KIT-CAM3')], tags: ['combo'], favorite: false, prepMinutes: 0 },
  { id: 'prd_trico', name: 'Suéter de tricô', description: 'Coleção de inverno em pré-venda.', categoryId: 'cat_casacos', status: 'draft', type: 'resale', channels: [], variants: sizes('tri', 'SUE-TRI', 22900, [0, 0, 0, 0]), tags: ['novidade'], favorite: false, prepMinutes: 0 },
  { id: 'prd_short', name: 'Short de linho', description: 'Saiu da coleção passada.', categoryId: 'cat_calcas', status: 'archived', type: 'resale', channels: [], variants: [v('var_short', 'M', 12900, 'SHO-LIN', 0)], tags: [], favorite: false, prepMinutes: 0 },
]

export const FASHION_PACK: SeedPack = {
  profile: 'fashion',
  categories: [
    { id: 'cat_camisetas', name: 'Camisetas e regatas', color: 1 },
    { id: 'cat_calcas', name: 'Calças e shorts', color: 2 },
    { id: 'cat_vestidos', name: 'Vestidos', color: 5 },
    { id: 'cat_casacos', name: 'Casacos', color: 4 },
    { id: 'cat_acessorios', name: 'Acessórios', color: 3 },
  ],
  suppliers: [
    { id: 'sup_confeccao', name: 'Confecções Bom Retiro', contactName: 'Helena Rocha', phone: '(11) 98123-4410', email: 'pedidos@bomretiro.demo', document: '21.304.556/0001-10', categories: ['Roupas'], leadDays: 10, paymentTerms: '30/60 dias', notes: 'Pedido mínimo de 12 peças por modelo.', active: true },
    { id: 'sup_couro', name: 'Ateliê Couro Fino', contactName: 'Otávio Nunes', phone: '(11) 97765-1022', email: 'comercial@courofino.demo', document: '08.778.120/0001-45', categories: ['Acessórios'], leadDays: 15, paymentTerms: '28 dias', notes: '', active: true },
    { id: 'sup_embalagens', name: 'EmbalaFácil', contactName: 'Pedro Arantes', phone: '(11) 3221-4500', email: 'atendimento@embalafacil.demo', document: '27.554.018/0001-90', categories: ['Embalagens'], leadDays: 5, paymentTerms: '30 dias', notes: 'Sacolas com logo, mínimo 500.', active: true },
  ],
  ingredients: [
    { id: 'ing_sacola', name: 'Sacola kraft com logo', code: 'EMB-01', unit: 'un', minimum: 150, costCents: 180, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 0.6 },
    { id: 'ing_seda', name: 'Papel de seda', code: 'EMB-02', unit: 'un', minimum: 200, costCents: 12, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 1.8 },
    { id: 'ing_tag', name: 'Tag de preço', code: 'ETQ-01', unit: 'un', minimum: 300, costCents: 8, supplierId: 'sup_embalagens', group: 'Etiquetas', endRatio: 1.3 },
    { id: 'ing_caixa', name: 'Caixa para presente', code: 'EMB-03', unit: 'un', minimum: 40, costCents: 390, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 0 },
    { id: 'ing_cabide', name: 'Cabide de veludo', code: 'LOJ-01', unit: 'un', minimum: 60, costCents: 450, supplierId: 'sup_embalagens', group: 'Loja', endRatio: 1.4 },
    { id: 'ing_lacre', name: 'Lacre de segurança', code: 'LOJ-02', unit: 'un', minimum: 200, costCents: 25, supplierId: 'sup_embalagens', group: 'Loja', endRatio: 2.2 },
  ],
  products: PRODUCTS,
  recipes: PRODUCTS.filter((p) => p.status === 'active').flatMap((p) => p.variants.map((va) => bag(p.id, va.id))),
  weights: { prd_camiseta: 9, prd_jeans: 7, prd_regata: 5, prd_vestido: 5, prd_kit: 3, prd_bolsa: 3, prd_cinto: 2, prd_alfaiataria: 3, prd_jaqueta: 2 },
  purchases: [
    { id: 'pur_2401', sup: 'sup_embalagens', status: 'received', day: -26, expect: -21, items: [['ing_sacola', 500], ['ing_seda', 1000], ['ing_tag', 1000]] },
    { id: 'pur_2402', sup: 'sup_embalagens', status: 'received', day: -15, expect: -10, items: [['ing_cabide', 60], ['ing_lacre', 500]] },
    { id: 'pur_2403', sup: 'sup_embalagens', status: 'partial', day: -6, expect: -1, items: [['ing_sacola', 400]], recv: 0.5, note: 'Fornecedor entregou 200 sacolas. Restante na próxima semana.' },
    { id: 'pur_2404', sup: 'sup_embalagens', status: 'draft', day: 0, expect: 5, items: [['ing_caixa', 80], ['ing_seda', 500]] },
    { id: 'pur_2405', sup: 'sup_embalagens', status: 'canceled', day: -11, expect: -6, items: [['ing_cabide', 40]] },
  ],
  losses: [['ing_sacola', 12, 'Rasgaram no estoque úmido', -5]],
  count: {
    applied: [
      { ingredientId: 'ing_tag', expected: 520, counted: 500, lot: null },
      { ingredientId: 'ing_cabide', expected: 84, counted: 86, lot: null },
      { ingredientId: 'ing_lacre', expected: 440, counted: 440, lot: null },
    ],
    openName: 'Estoque do provador · sexta',
    open: ['ing_sacola', 'ing_seda', 'ing_caixa', 'ing_cabide'],
  },
  stockRules: {
    alert: ['Alerta crítico de sacolas', 'ing_sacola'],
    forecast: ['Previsão de Dia das Mães para caixas', 'ing_caixa'],
    packaging: ['Alerta de papel de seda', 'ing_seda'],
  },
  production: [],
  notifications: ({ at, minsAgo }) => [
    { id: 'ntf_1', kind: 'stock', severity: 'critical', title: 'Caixas para presente zeradas', body: 'Vendas para presente ficam sem embalagem. Há uma compra em rascunho.', at: minsAgo(35), read: false, href: '/erp/stock/ing_caixa' },
    { id: 'ntf_4', kind: 'stock', severity: 'warning', title: 'Sacolas com logo abaixo do limite', body: 'Saldo cobre cerca de 4 dias de vendas (estimativa).', at: at(-1, 19), read: false, href: '/erp/stock/ing_sacola' },
    { id: 'ntf_10', kind: 'stock', severity: 'warning', title: 'Regata canelada GG esgotada', body: 'Grade incompleta: P, M e G ainda têm peças.', at: at(-1, 16), read: false, href: '/erp/products/prd_regata' },
  ],
  fixedExpenses: fixedExpenses(['Manutenção do ar-condicionado', 28000], ['Comissão da maquininha', 41000]),
  priceChange: { productId: 'prd_jeans', label: 'Calça jeans reta', detail: 'R$ 179,00 → R$ 189,00' },
  recipeEdit: null,
  archived: { id: 'prd_short', label: 'Short de linho' },
  draftProductName: 'Suéter de tricô',
  orderNotes: ['Embalar para presente', 'Trocar etiqueta de preço', 'Reservar até sábado', 'Cliente vai provar o M também'],
  customerNotes: ['Veste M em camisetas e 38 em calças. Gosta de peças neutras.', 'Reclamou da fila do provador no sábado. Ofereci atendimento com hora marcada.'],
  tasks: { daniel: 'Avisar que a jaqueta G chegou', felipe: 'Convidar para a pré-venda de inverno', leo: 'Enviar mensagem de retorno', paulo: 'Agradecer pela compra de presentes' },
  campaigns: [
    ['Nova coleção de verão', 'Apresentar os vestidos da estação', 'Clientes com consentimento · compram vestidos'],
    ['Pré-venda de inverno', 'Validar a grade antes de comprar', 'Seguidores + clientes com consentimento'],
    ['Queima de estoque', 'Girar peças paradas há 90 dias', 'Clientes da loja física'],
    ['Dia das Mães', 'Vendas para presente', 'Clientes com e-mail e consentimento'],
    ['Retire na loja', 'Migrar pedidos do WhatsApp para a loja online', 'Todos os visitantes da loja'],
  ],
  legalName: 'Fornalha Moda Ltda. (fictícia)',
}
