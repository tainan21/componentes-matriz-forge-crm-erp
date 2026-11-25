import { fixedExpenses, recipe, v } from './shared'
import type { SeedPack } from './types'

const PRODUCTS: SeedPack['products'] = [
  { id: 'prd_caderno', name: 'Caderno universitário', description: '10 matérias, 200 folhas.', categoryId: 'cat_papelaria', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_caderno', 'Único', 3290, 'PAP-CAD', 34)], tags: ['mais vendido'], favorite: true, prepMinutes: 0 },
  { id: 'prd_caneta', name: 'Caneta esferográfica', description: 'Caixa com 12 unidades.', categoryId: 'cat_papelaria', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_caneta_az', 'Azul', 2190, 'PAP-CAN-AZ', 18), v('var_caneta_pr', 'Preta', 2190, 'PAP-CAN-PR', 3)], tags: [], favorite: true, prepMinutes: 0 },
  { id: 'prd_pilha', name: 'Pilha alcalina AA', description: 'Cartela com 4.', categoryId: 'cat_utilidades', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_pilha', 'Cartela 4 un', 1890, 'UTI-PIL', 40)], tags: ['mais vendido'], favorite: true, prepMinutes: 0 },
  { id: 'prd_lampada', name: 'Lâmpada LED 9 W', description: 'Luz branca, bivolt.', categoryId: 'cat_utilidades', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_lampada', 'Unidade', 1290, 'UTI-LAM', 26)], tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_fita', name: 'Fita adesiva larga', description: '48 mm × 50 m.', categoryId: 'cat_utilidades', status: 'active', type: 'resale', channels: ['counter'], variants: [v('var_fita', 'Rolo', 990, 'UTI-FIT', 22)], tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_garrafa', name: 'Garrafa térmica 500 ml', description: 'Inox, mantém por 12 h.', categoryId: 'cat_casa', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_garrafa_pr', 'Preta', 7990, 'CAS-GAR-PR', 6), v('var_garrafa_vd', 'Verde', 7990, 'CAS-GAR-VD', 2)], tags: [], favorite: true, prepMinutes: 0 },
  { id: 'prd_organizador', name: 'Caixa organizadora 20 L', description: 'Plástico transparente com tampa.', categoryId: 'cat_casa', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_organizador', 'Único', 4590, 'CAS-ORG', 11)], tags: [], favorite: false, prepMinutes: 0 },
  { id: 'prd_copia', name: 'Cópia e impressão', description: 'Preto e branco, por página.', categoryId: 'cat_servicos', status: 'active', type: 'prepared', channels: ['counter'], variants: [v('var_copia', 'Página', 50, 'SRV-COP')], tags: ['serviço'], favorite: true, prepMinutes: 1 },
  { id: 'prd_kit_escolar', name: 'Kit escolar básico', description: 'Caderno, canetas e pilhas para a calculadora.', categoryId: 'cat_papelaria', status: 'active', type: 'combo', channels: ['counter', 'online'], variants: [v('var_kit_escolar', 'Kit', 6990, 'KIT-ESC')], tags: ['combo'], favorite: false, prepMinutes: 0 },
  { id: 'prd_agenda', name: 'Agenda 2027', description: 'Chega em dezembro.', categoryId: 'cat_papelaria', status: 'draft', type: 'resale', channels: [], variants: [v('var_agenda', 'Único', 3990, 'PAP-AGE', 0)], tags: ['novidade'], favorite: false, prepMinutes: 0 },
  { id: 'prd_cd', name: 'CD virgem', description: 'Sem procura.', categoryId: 'cat_utilidades', status: 'archived', type: 'resale', channels: [], variants: [v('var_cd', 'Unidade', 290, 'UTI-CD', 0)], tags: [], favorite: false, prepMinutes: 0 },
]

export const OTHER_PACK: SeedPack = {
  profile: 'other',
  categories: [
    { id: 'cat_papelaria', name: 'Papelaria', color: 1 },
    { id: 'cat_utilidades', name: 'Utilidades', color: 3 },
    { id: 'cat_casa', name: 'Casa e organização', color: 2 },
    { id: 'cat_servicos', name: 'Serviços', color: 4 },
  ],
  suppliers: [
    { id: 'sup_atacado', name: 'Atacadão Central Paulista', contactName: 'Sandra Melo', phone: '(11) 3344-9080', email: 'vendas@centralpaulista.demo', document: '45.120.889/0001-03', categories: ['Diversos'], leadDays: 2, paymentTerms: 'Boleto 21 dias', notes: '', active: true },
    { id: 'sup_embalagens', name: 'EmbalaFácil', contactName: 'Pedro Arantes', phone: '(11) 3221-4500', email: 'atendimento@embalafacil.demo', document: '27.554.018/0001-90', categories: ['Embalagens'], leadDays: 5, paymentTerms: '30 dias', notes: '', active: true },
  ],
  ingredients: [
    { id: 'ing_sacola', name: 'Sacola plástica média', code: 'EMB-01', unit: 'un', minimum: 300, costCents: 9, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 1.2 },
    { id: 'ing_bobina', name: 'Bobina de papel térmico', code: 'SUP-01', unit: 'un', minimum: 10, costCents: 390, supplierId: 'sup_atacado', group: 'Suprimentos', endRatio: 0.5 },
    { id: 'ing_etiqueta', name: 'Etiqueta de preço', code: 'SUP-02', unit: 'un', minimum: 500, costCents: 2, supplierId: 'sup_atacado', group: 'Suprimentos', endRatio: 1.6 },
    { id: 'ing_papel', name: 'Papel A4 (resma)', code: 'SUP-03', unit: 'un', minimum: 6, costCents: 2990, supplierId: 'sup_atacado', group: 'Suprimentos', endRatio: 0 },
    { id: 'ing_toner', name: 'Toner da copiadora', code: 'SUP-04', unit: 'un', minimum: 2, costCents: 18900, supplierId: 'sup_atacado', group: 'Suprimentos', endRatio: 1.5 },
  ],
  products: PRODUCTS,
  recipes: [
    ...PRODUCTS.filter((p) => p.status === 'active' && p.type !== 'prepared').flatMap((p) => p.variants.map((va) => recipe(p.id, va.id, [['ing_sacola', 1], ['ing_bobina', 0.01]]))),
    recipe('prd_copia', 'var_copia', [['ing_papel', 0.002], ['ing_toner', 0.0002]]),
  ],
  weights: { prd_pilha: 7, prd_caderno: 6, prd_caneta: 6, prd_copia: 8, prd_lampada: 4, prd_fita: 4, prd_garrafa: 3, prd_organizador: 2, prd_kit_escolar: 2 },
  purchases: [
    { id: 'pur_2401', sup: 'sup_atacado', status: 'received', day: -22, expect: -20, items: [['ing_bobina', 20], ['ing_etiqueta', 2000], ['ing_papel', 10], ['ing_toner', 3]] },
    { id: 'pur_2402', sup: 'sup_embalagens', status: 'received', day: -12, expect: -7, items: [['ing_sacola', 1000]] },
    { id: 'pur_2403', sup: 'sup_atacado', status: 'partial', day: -4, expect: -2, items: [['ing_bobina', 20]], recv: 0.5, note: 'Fornecedor entregou 10 bobinas. Restante na segunda.' },
    { id: 'pur_2404', sup: 'sup_atacado', status: 'draft', day: 0, expect: 2, items: [['ing_papel', 10]] },
  ],
  losses: [['ing_papel', 1, 'Resma molhada', -5]],
  count: {
    applied: [
      { ingredientId: 'ing_etiqueta', expected: 1300, counted: 1250, lot: null },
      { ingredientId: 'ing_toner', expected: 2, counted: 3, lot: null },
    ],
    openName: 'Depósito · sexta',
    open: ['ing_sacola', 'ing_bobina', 'ing_papel'],
  },
  stockRules: {
    alert: ['Alerta crítico de bobina térmica', 'ing_bobina'],
    forecast: ['Previsão de volta às aulas para papel', 'ing_papel'],
    packaging: ['Alerta de sacolas', 'ing_sacola'],
  },
  production: [],
  notifications: ({ at, minsAgo }) => [
    { id: 'ntf_1', kind: 'stock', severity: 'critical', title: 'Papel A4 zerado', body: 'O serviço de cópias para hoje. Há uma compra em rascunho.', at: minsAgo(35), read: false, href: '/erp/stock/ing_papel' },
    { id: 'ntf_4', kind: 'stock', severity: 'warning', title: 'Bobina térmica abaixo do limite', body: 'Saldo cobre cerca de 3 dias de vendas (estimativa).', at: at(-1, 19), read: false, href: '/erp/stock/ing_bobina' },
    { id: 'ntf_10', kind: 'stock', severity: 'warning', title: 'Caneta preta: restam 3 caixas', body: 'Revenda com estoque por variante.', at: at(-1, 16), read: false, href: '/erp/products/prd_caneta' },
  ],
  fixedExpenses: fixedExpenses(['Manutenção da copiadora', 26000], ['Comissão da maquininha', 22000]),
  priceChange: { productId: 'prd_pilha', label: 'Pilha alcalina AA', detail: 'R$ 17,90 → R$ 18,90' },
  recipeEdit: null,
  archived: { id: 'prd_cd', label: 'CD virgem' },
  draftProductName: 'Agenda 2027',
  orderNotes: ['Separar para retirada', 'Embalar para presente', 'Nota com CPF', 'Cliente volta às 17h'],
  customerNotes: ['Compra material escolar para os dois filhos todo início de semestre.', 'Reclamou da fila na volta às aulas. Ofereci separar a lista com antecedência.'],
  tasks: { daniel: 'Avisar que a agenda 2027 chegou', felipe: 'Convidar para separar a lista escolar', leo: 'Enviar mensagem de retorno', paulo: 'Agradecer pela compra da empresa' },
  campaigns: [
    ['Lista escolar separada', 'Antecipar a volta às aulas', 'Clientes com consentimento · pais'],
    ['Semana da casa organizada', 'Vender organizadores', 'Seguidores + clientes com consentimento'],
    ['Cópias com desconto', 'Ocupar o balcão no meio da tarde', 'Clientes do balcão'],
    ['Presentes de fim de ano', 'Vender garrafas e kits', 'Clientes com e-mail e consentimento'],
    ['Retire na loja', 'Migrar pedidos do WhatsApp para a loja online', 'Todos os visitantes da loja'],
  ],
  legalName: 'Fornalha Comércio Ltda. (fictícia)',
}
