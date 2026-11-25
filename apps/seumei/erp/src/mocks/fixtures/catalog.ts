import type { Category, Ingredient, Member, Product, Recipe, Supplier, Unit } from '../types'

/** Fictitious team. Names are invented. */
export const MEMBERS: Omit<Member, 'lastActiveAt'>[] = [
  { id: 'mbr_marina', name: 'Marina Couto', email: 'marina@fornalha.demo', role: 'owner', status: 'active', extraCapabilities: [] },
  { id: 'mbr_rafael', name: 'Rafael Lima', email: 'rafael@fornalha.demo', role: 'manager', status: 'active', extraCapabilities: [] },
  { id: 'mbr_juliana', name: 'Juliana Prado', email: 'juliana@fornalha.demo', role: 'cashier', status: 'active', extraCapabilities: ['customers.manage'] },
  { id: 'mbr_diego', name: 'Diego Santos', email: 'diego@fornalha.demo', role: 'kitchen', status: 'active', extraCapabilities: [] },
  { id: 'mbr_bia', name: 'Bia Ferreira', email: 'bia@fornalha.demo', role: 'attendant', status: 'active', extraCapabilities: [] },
  { id: 'mbr_tomas', name: 'Tomás Alves', email: 'tomas@fornalha.demo', role: 'stock', status: 'invited', extraCapabilities: [] },
]

export const CATEGORIES: Category[] = [
  { id: 'cat_cafes', name: 'Cafés', color: 1 },
  { id: 'cat_geladas', name: 'Bebidas geladas', color: 3 },
  { id: 'cat_paes', name: 'Pães', color: 1 },
  { id: 'cat_salgados', name: 'Salgados', color: 4 },
  { id: 'cat_rotisseria', name: 'Rotisseria', color: 4 },
  { id: 'cat_sanduiches', name: 'Sanduíches', color: 2 },
  { id: 'cat_doces', name: 'Doces', color: 5 },
  { id: 'cat_bolos', name: 'Bolos inteiros', color: 5 },
  { id: 'cat_combos', name: 'Combos', color: 2 },
]

export const SUPPLIERS: Omit<Supplier, 'createdAt'>[] = [
  { id: 'sup_graos', name: 'Grãos da Serra Torrefação', contactName: 'Helena Rocha', phone: '(11) 98123-4410', email: 'pedidos@graosdaserra.demo', document: '21.304.556/0001-10', categories: ['Café'], leadDays: 3, paymentTerms: '28 dias', notes: 'Torra média, entrega às terças.', active: true },
  { id: 'sup_laticinios', name: 'Laticínios Vale Verde', contactName: 'Otávio Nunes', phone: '(11) 97765-1022', email: 'comercial@valeverde.demo', document: '08.778.120/0001-45', categories: ['Laticínios'], leadDays: 1, paymentTerms: '14 dias', notes: 'Entrega diária até 7h.', active: true },
  { id: 'sup_atacado', name: 'Atacadão Central Paulista', contactName: 'Sandra Melo', phone: '(11) 3344-9080', email: 'vendas@centralpaulista.demo', document: '45.120.889/0001-03', categories: ['Secos', 'Embalagens'], leadDays: 2, paymentTerms: 'Boleto 21 dias', notes: '', active: true },
  { id: 'sup_hortifruti', name: 'Hortifrúti Dona Cida', contactName: 'Aparecida Souza', phone: '(11) 96610-7781', email: 'donacida@hortifruti.demo', document: '33.901.442/0001-71', categories: ['Hortifrúti'], leadDays: 1, paymentTerms: 'Pix na entrega', notes: 'Cotação por WhatsApp.', active: true },
  { id: 'sup_aves', name: 'Granja Bom Galo', contactName: 'Mauro Teixeira', phone: '(11) 98450-3361', email: 'pedidos@bomgalo.demo', document: '19.660.204/0001-58', categories: ['Carnes'], leadDays: 2, paymentTerms: '7 dias', notes: 'Frango resfriado, mínimo 20 kg.', active: true },
  { id: 'sup_embalagens', name: 'EmbalaFácil', contactName: 'Pedro Arantes', phone: '(11) 3221-4500', email: 'atendimento@embalafacil.demo', document: '27.554.018/0001-90', categories: ['Embalagens'], leadDays: 5, paymentTerms: '30 dias', notes: '', active: true },
  { id: 'sup_bebidas', name: 'Distribuidora Rio Claro', contactName: 'Lúcia Andrade', phone: '(11) 3901-2277', email: 'pedidos@rioclaro.demo', document: '11.209.873/0001-26', categories: ['Bebidas'], leadDays: 2, paymentTerms: '21 dias', notes: 'Inativo desde a troca de fornecedor de água.', active: false },
]

export type IngredientSeed = Omit<Ingredient, 'createdAt' | 'updatedAt' | 'active'> & { endRatio: number }

/** `endRatio` = desired final balance / minimum, so the seed lands on realistic alerts. */
export const INGREDIENTS: IngredientSeed[] = [
  { id: 'ing_cafe', name: 'Café em grãos', code: 'CAF-01', unit: 'kg', minimum: 3, costCents: 9800, supplierId: 'sup_graos', group: 'Café', endRatio: 0.7 },
  { id: 'ing_leite', name: 'Leite integral', code: 'LAT-01', unit: 'L', minimum: 24, costCents: 549, supplierId: 'sup_laticinios', group: 'Laticínios', endRatio: 1.6 },
  { id: 'ing_manteiga', name: 'Manteiga sem sal', code: 'LAT-02', unit: 'kg', minimum: 3, costCents: 5200, supplierId: 'sup_laticinios', group: 'Laticínios', endRatio: 1.9 },
  { id: 'ing_queijo', name: 'Queijo muçarela', code: 'LAT-03', unit: 'kg', minimum: 4, costCents: 4290, supplierId: 'sup_laticinios', group: 'Laticínios', endRatio: 0.55 },
  { id: 'ing_creme', name: 'Creme de leite fresco', code: 'LAT-04', unit: 'L', minimum: 4, costCents: 1890, supplierId: 'sup_laticinios', group: 'Laticínios', endRatio: 2.2 },
  { id: 'ing_condensado', name: 'Leite condensado 395 g', code: 'LAT-05', unit: 'un', minimum: 12, costCents: 690, supplierId: 'sup_atacado', group: 'Secos', endRatio: 1.4 },
  { id: 'ing_farinha', name: 'Farinha de trigo', code: 'SEC-01', unit: 'kg', minimum: 10, costCents: 520, supplierId: 'sup_atacado', group: 'Secos', endRatio: 2.4 },
  { id: 'ing_acucar', name: 'Açúcar refinado', code: 'SEC-02', unit: 'kg', minimum: 5, costCents: 480, supplierId: 'sup_atacado', group: 'Secos', endRatio: 2.8 },
  { id: 'ing_chocolate', name: 'Chocolate meio amargo', code: 'SEC-03', unit: 'kg', minimum: 2, costCents: 6400, supplierId: 'sup_atacado', group: 'Secos', endRatio: 1.2 },
  { id: 'ing_cacau', name: 'Cacau em pó 50%', code: 'SEC-04', unit: 'kg', minimum: 1, costCents: 4200, supplierId: 'sup_atacado', group: 'Secos', endRatio: 1.8 },
  { id: 'ing_polvilho', name: 'Polvilho azedo', code: 'SEC-05', unit: 'kg', minimum: 4, costCents: 1290, supplierId: 'sup_atacado', group: 'Secos', endRatio: 0 },
  { id: 'ing_ovos', name: 'Ovos', code: 'HOR-01', unit: 'un', minimum: 60, costCents: 85, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 1.3 },
  { id: 'ing_tomate', name: 'Tomate', code: 'HOR-02', unit: 'kg', minimum: 3, costCents: 790, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 1.1 },
  { id: 'ing_alface', name: 'Alface crespa', code: 'HOR-03', unit: 'un', minimum: 6, costCents: 350, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 0.5 },
  { id: 'ing_batata', name: 'Batata asterix', code: 'HOR-04', unit: 'kg', minimum: 10, costCents: 590, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 1.5 },
  { id: 'ing_laranja', name: 'Laranja pera', code: 'HOR-05', unit: 'kg', minimum: 15, costCents: 390, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 0.8 },
  { id: 'ing_cenoura', name: 'Cenoura', code: 'HOR-06', unit: 'kg', minimum: 4, costCents: 450, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 2 },
  { id: 'ing_palmito', name: 'Palmito pupunha', code: 'HOR-07', unit: 'kg', minimum: 2, costCents: 4900, supplierId: 'sup_hortifruti', group: 'Hortifrúti', endRatio: 1.7 },
  { id: 'ing_frango', name: 'Frango inteiro resfriado', code: 'CAR-01', unit: 'kg', minimum: 18, costCents: 1390, supplierId: 'sup_aves', group: 'Carnes', endRatio: 1.25 },
  { id: 'ing_presunto', name: 'Presunto cozido', code: 'CAR-02', unit: 'kg', minimum: 3, costCents: 3590, supplierId: 'sup_atacado', group: 'Frios', endRatio: 2.1 },
  { id: 'ing_massa', name: 'Massa folhada', code: 'SEC-06', unit: 'kg', minimum: 2, costCents: 2800, supplierId: 'sup_atacado', group: 'Secos', endRatio: 1.5 },
  { id: 'ing_pao_forma', name: 'Pão de forma artesanal', code: 'PAD-01', unit: 'un', minimum: 8, costCents: 1290, supplierId: 'sup_atacado', group: 'Padaria', endRatio: 1.25 },
  { id: 'ing_copo', name: 'Copo 300 ml biodegradável', code: 'EMB-01', unit: 'un', minimum: 300, costCents: 22, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 0.9 },
  { id: 'ing_emb_frango', name: 'Embalagem térmica frango', code: 'EMB-02', unit: 'un', minimum: 30, costCents: 140, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 2.3 },
  { id: 'ing_laranja_garrafa', name: 'Garrafa 500 ml PET', code: 'EMB-03', unit: 'un', minimum: 40, costCents: 65, supplierId: 'sup_embalagens', group: 'Embalagens', endRatio: 1.5 },
]

export const UNIT_LABEL: Record<Unit, string> = { kg: 'kg', g: 'g', L: 'L', ml: 'ml', un: 'un' }

export type ProductSeed = Omit<Product, 'createdAt' | 'updatedAt' | 'revision' | 'image'> & { image?: string | null }

const v = (id: string, name: string, priceCents: number, sku: string, stock: number | null = null) => ({ id, name, priceCents, sku, stock, available: true })

export const PRODUCTS: ProductSeed[] = [
  { id: 'prd_espresso', name: 'Espresso', description: 'Dose curta, grão da casa torrado na Serra.', categoryId: 'cat_cafes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_espresso', 'Único', 700, 'CAF-ESP')], tags: ['quente'], favorite: true, prepMinutes: 2 },
  { id: 'prd_cappuccino', name: 'Cappuccino', description: 'Espresso, leite vaporizado e cacau.', categoryId: 'cat_cafes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_cap_p', 'Pequeno', 950, 'CAF-CAP-P'), v('var_cap_m', 'Médio', 1200, 'CAF-CAP-M'), v('var_cap_g', 'Grande', 1450, 'CAF-CAP-G')], tags: ['quente', 'mais vendido'], favorite: true, prepMinutes: 4 },
  { id: 'prd_latte', name: 'Latte', description: 'Espresso duplo com bastante leite.', categoryId: 'cat_cafes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_latte_m', 'Médio', 1250, 'CAF-LAT-M'), v('var_latte_g', 'Grande', 1500, 'CAF-LAT-G')], tags: ['quente'], favorite: true, prepMinutes: 4 },
  { id: 'prd_mocha', name: 'Mocha', description: 'Espresso, chocolate meio amargo e leite.', categoryId: 'cat_cafes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_mocha_m', 'Médio', 1400, 'CAF-MOC-M')], tags: ['quente'], favorite: false, prepMinutes: 5 },
  { id: 'prd_coado', name: 'Café coado', description: 'Passado na hora, no filtro de papel.', categoryId: 'cat_cafes', status: 'active', type: 'prepared', channels: ['counter'], variants: [v('var_coado_p', 'Pequeno', 600, 'CAF-COA-P'), v('var_coado_g', 'Grande', 800, 'CAF-COA-G')], tags: ['quente'], favorite: true, prepMinutes: 3 },
  { id: 'prd_coldbrew', name: 'Cold brew', description: 'Extração a frio por 16 horas.', categoryId: 'cat_geladas', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_cold_m', 'Médio', 1300, 'GEL-CBR-M')], tags: ['gelado'], favorite: false, prepMinutes: 2 },
  { id: 'prd_suco', name: 'Suco de laranja', description: 'Espremido na hora, sem açúcar.', categoryId: 'cat_geladas', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_suco_300', '300 ml', 900, 'GEL-SUC-300'), v('var_suco_500', '500 ml', 1300, 'GEL-SUC-500')], tags: ['gelado', 'natural'], favorite: true, prepMinutes: 3 },
  { id: 'prd_agua', name: 'Água mineral', description: 'Sem gás, 500 ml.', categoryId: 'cat_geladas', status: 'active', type: 'resale', channels: ['counter', 'online'], variants: [v('var_agua', '500 ml', 400, 'REV-AGU', 46)], tags: ['revenda'], favorite: false, prepMinutes: 0 },
  { id: 'prd_refri', name: 'Refrigerante lata', description: 'Lata 350 ml, sabores variados.', categoryId: 'cat_geladas', status: 'active', type: 'resale', channels: ['counter'], variants: [v('var_refri', '350 ml', 650, 'REV-REF', 4)], tags: ['revenda'], favorite: false, prepMinutes: 0 },
  { id: 'prd_chapa', name: 'Pão na chapa', description: 'Pão de forma artesanal com manteiga na chapa.', categoryId: 'cat_paes', status: 'active', type: 'prepared', channels: ['counter'], variants: [v('var_chapa', 'Único', 650, 'PAO-CHA')], tags: ['café da manhã'], favorite: true, prepMinutes: 4 },
  { id: 'prd_croissant', name: 'Croissant de manteiga', description: 'Massa folhada laminada na casa.', categoryId: 'cat_paes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_croissant', 'Único', 900, 'PAO-CRO')], tags: ['fornada'], favorite: true, prepMinutes: 1 },
  { id: 'prd_paodequeijo', name: 'Pão de queijo', description: 'Polvilho azedo e queijo, receita mineira.', categoryId: 'cat_paes', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_pdq_un', 'Unidade', 350, 'PAO-PDQ-1'), v('var_pdq_6', 'Porção 6 un', 1800, 'PAO-PDQ-6')], tags: ['fornada', 'mais vendido'], favorite: true, prepMinutes: 1 },
  { id: 'prd_coxinha', name: 'Coxinha de frango', description: 'Massa de batata e recheio cremoso.', categoryId: 'cat_salgados', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_coxinha', 'Único', 850, 'SAL-COX')], tags: [], favorite: true, prepMinutes: 2 },
  { id: 'prd_empada', name: 'Empada de palmito', description: 'Massa amanteigada e palmito pupunha.', categoryId: 'cat_salgados', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_empada', 'Único', 900, 'SAL-EMP')], tags: ['vegetariano'], favorite: false, prepMinutes: 2 },
  { id: 'prd_quiche', name: 'Quiche lorraine', description: 'Fatia generosa com creme e presunto.', categoryId: 'cat_salgados', status: 'active', type: 'prepared', channels: ['counter'], variants: [v('var_quiche', 'Fatia', 1400, 'SAL-QUI')], tags: [], favorite: false, prepMinutes: 3 },
  { id: 'prd_frango', name: 'Frango assado', description: 'Temperado na véspera, assado na brasa.', categoryId: 'cat_rotisseria', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_frango_int', 'Inteiro', 6490, 'ROT-FRA-1'), v('var_frango_meio', 'Meio', 3690, 'ROT-FRA-05')], tags: ['domingo', 'mais vendido'], favorite: true, prepMinutes: 8 },
  { id: 'prd_batata', name: 'Batata rústica', description: 'Assada com alecrim e páprica.', categoryId: 'cat_rotisseria', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_batata', 'Porção', 1800, 'ROT-BAT')], tags: ['acompanhamento'], favorite: false, prepMinutes: 6 },
  { id: 'prd_farofa', name: 'Farofa da casa', description: 'Farofa na manteiga com ovos.', categoryId: 'cat_rotisseria', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_farofa', 'Porção', 1200, 'ROT-FAR')], tags: ['acompanhamento'], favorite: false, prepMinutes: 3 },
  { id: 'prd_misto', name: 'Misto quente', description: 'Pão de forma, presunto e muçarela.', categoryId: 'cat_sanduiches', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_misto', 'Único', 1400, 'SAN-MIS')], tags: [], favorite: true, prepMinutes: 5 },
  { id: 'prd_sand_frango', name: 'Sanduíche de frango', description: 'Frango desfiado, tomate e alface.', categoryId: 'cat_sanduiches', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_sand_frango', 'Único', 2400, 'SAN-FRA')], tags: [], favorite: false, prepMinutes: 7 },
  { id: 'prd_bauru', name: 'Bauru', description: 'Presunto, muçarela, tomate e orégano.', categoryId: 'cat_sanduiches', status: 'active', type: 'prepared', channels: ['counter'], variants: [v('var_bauru', 'Único', 2200, 'SAN-BAU')], tags: [], favorite: false, prepMinutes: 7 },
  { id: 'prd_brigadeiro', name: 'Brigadeiro', description: 'Chocolate meio amargo e granulado belga.', categoryId: 'cat_doces', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_brig_un', 'Unidade', 450, 'DOC-BRI-1'), v('var_brig_cx', 'Caixa 6 un', 2400, 'DOC-BRI-6')], tags: [], favorite: false, prepMinutes: 1 },
  { id: 'prd_bolo_fatia', name: 'Bolo de cenoura', description: 'Fatia com cobertura de chocolate.', categoryId: 'cat_doces', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_bolo_fatia', 'Fatia', 1100, 'DOC-BOL-F')], tags: [], favorite: true, prepMinutes: 1 },
  { id: 'prd_brownie', name: 'Brownie', description: 'Denso, com castanhas.', categoryId: 'cat_doces', status: 'active', type: 'prepared', channels: ['counter', 'online'], variants: [v('var_brownie', 'Único', 1200, 'DOC-BRO')], tags: [], favorite: false, prepMinutes: 1 },
  { id: 'prd_bolo_inteiro', name: 'Bolo de cenoura inteiro', description: 'Sob encomenda com 24 horas de antecedência. Serve 12.', categoryId: 'cat_bolos', status: 'active', type: 'prepared', channels: ['online'], variants: [v('var_bolo_int', 'Inteiro', 6800, 'BOL-CEN')], tags: ['encomenda'], favorite: false, prepMinutes: 60 },
  { id: 'prd_combo_manha', name: 'Combo café da manhã', description: 'Café coado pequeno e pão na chapa.', categoryId: 'cat_combos', status: 'active', type: 'combo', channels: ['counter'], variants: [v('var_combo_manha', 'Único', 1100, 'CMB-MAN')], tags: ['combo'], favorite: true, prepMinutes: 4 },
  { id: 'prd_combo_domingo', name: 'Combo domingo', description: 'Frango inteiro, batata rústica e farofa.', categoryId: 'cat_combos', status: 'active', type: 'combo', channels: ['counter', 'online'], variants: [v('var_combo_dom', 'Único', 8490, 'CMB-DOM')], tags: ['combo', 'domingo'], favorite: false, prepMinutes: 10 },
  { id: 'prd_kombucha', name: 'Kombucha de gengibre', description: 'Em teste com fornecedor local.', categoryId: 'cat_geladas', status: 'draft', type: 'resale', channels: [], variants: [v('var_kombucha', '300 ml', 1600, 'REV-KOM', 0)], tags: ['novidade'], favorite: false, prepMinutes: 0 },
  { id: 'prd_torta_limao', name: 'Torta de limão', description: 'Saiu do cardápio de inverno.', categoryId: 'cat_doces', status: 'archived', type: 'prepared', channels: [], variants: [v('var_torta', 'Fatia', 1300, 'DOC-TOR')], tags: [], favorite: false, prepMinutes: 1 },
]

type R = [ingredientId: string, quantity: number]
const recipe = (productId: string, variantId: string, items: R[], yieldN = 1): Omit<Recipe, 'updatedAt' | 'revision'> => ({
  id: `rcp_${variantId.slice(4)}`,
  productId,
  variantId,
  items: items.map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
  yield: yieldN,
})

/** Quantities per portion in the ingredient unit. */
export const RECIPES = [
  recipe('prd_espresso', 'var_espresso', [['ing_cafe', 0.009], ['ing_copo', 1]]),
  recipe('prd_cappuccino', 'var_cap_p', [['ing_cafe', 0.009], ['ing_leite', 0.12], ['ing_cacau', 0.002], ['ing_copo', 1]]),
  recipe('prd_cappuccino', 'var_cap_m', [['ing_cafe', 0.014], ['ing_leite', 0.18], ['ing_cacau', 0.003], ['ing_copo', 1]]),
  recipe('prd_cappuccino', 'var_cap_g', [['ing_cafe', 0.018], ['ing_leite', 0.25], ['ing_cacau', 0.004], ['ing_copo', 1]]),
  recipe('prd_latte', 'var_latte_m', [['ing_cafe', 0.018], ['ing_leite', 0.22], ['ing_copo', 1]]),
  recipe('prd_latte', 'var_latte_g', [['ing_cafe', 0.018], ['ing_leite', 0.3], ['ing_copo', 1]]),
  recipe('prd_mocha', 'var_mocha_m', [['ing_cafe', 0.014], ['ing_leite', 0.18], ['ing_chocolate', 0.025], ['ing_copo', 1]]),
  recipe('prd_coado', 'var_coado_p', [['ing_cafe', 0.012], ['ing_copo', 1]]),
  recipe('prd_coado', 'var_coado_g', [['ing_cafe', 0.02], ['ing_copo', 1]]),
  recipe('prd_coldbrew', 'var_cold_m', [['ing_cafe', 0.03], ['ing_copo', 1]]),
  recipe('prd_suco', 'var_suco_300', [['ing_laranja', 0.6], ['ing_laranja_garrafa', 1]]),
  recipe('prd_suco', 'var_suco_500', [['ing_laranja', 1], ['ing_laranja_garrafa', 1]]),
  recipe('prd_chapa', 'var_chapa', [['ing_pao_forma', 0.15], ['ing_manteiga', 0.015]]),
  recipe('prd_croissant', 'var_croissant', [['ing_massa', 0.07], ['ing_manteiga', 0.02], ['ing_ovos', 0.2]]),
  recipe('prd_paodequeijo', 'var_pdq_un', [['ing_polvilho', 0.02], ['ing_queijo', 0.012], ['ing_ovos', 0.15], ['ing_leite', 0.01]]),
  recipe('prd_paodequeijo', 'var_pdq_6', [['ing_polvilho', 0.12], ['ing_queijo', 0.072], ['ing_ovos', 0.9], ['ing_leite', 0.06]]),
  recipe('prd_coxinha', 'var_coxinha', [['ing_frango', 0.06], ['ing_farinha', 0.04], ['ing_batata', 0.03], ['ing_creme', 0.01]]),
  recipe('prd_empada', 'var_empada', [['ing_palmito', 0.035], ['ing_farinha', 0.04], ['ing_manteiga', 0.02], ['ing_ovos', 0.2]]),
  recipe('prd_quiche', 'var_quiche', [['ing_massa', 0.05], ['ing_creme', 0.05], ['ing_presunto', 0.03], ['ing_ovos', 0.6], ['ing_queijo', 0.02]]),
  recipe('prd_frango', 'var_frango_int', [['ing_frango', 1.6], ['ing_emb_frango', 1]]),
  recipe('prd_frango', 'var_frango_meio', [['ing_frango', 0.8], ['ing_emb_frango', 1]]),
  recipe('prd_batata', 'var_batata', [['ing_batata', 0.45], ['ing_manteiga', 0.01]]),
  recipe('prd_farofa', 'var_farofa', [['ing_farinha', 0.12], ['ing_manteiga', 0.03], ['ing_ovos', 1]]),
  recipe('prd_misto', 'var_misto', [['ing_pao_forma', 0.15], ['ing_presunto', 0.05], ['ing_queijo', 0.05], ['ing_manteiga', 0.008]]),
  recipe('prd_sand_frango', 'var_sand_frango', [['ing_pao_forma', 0.15], ['ing_frango', 0.12], ['ing_tomate', 0.05], ['ing_alface', 0.12], ['ing_creme', 0.015]]),
  recipe('prd_bauru', 'var_bauru', [['ing_pao_forma', 0.15], ['ing_presunto', 0.06], ['ing_queijo', 0.06], ['ing_tomate', 0.05]]),
  recipe('prd_brigadeiro', 'var_brig_un', [['ing_condensado', 0.05], ['ing_chocolate', 0.006], ['ing_manteiga', 0.002]]),
  recipe('prd_brigadeiro', 'var_brig_cx', [['ing_condensado', 0.3], ['ing_chocolate', 0.036], ['ing_manteiga', 0.012]]),
  recipe('prd_bolo_fatia', 'var_bolo_fatia', [['ing_cenoura', 0.025], ['ing_farinha', 0.025], ['ing_acucar', 0.02], ['ing_ovos', 0.33], ['ing_chocolate', 0.008]]),
  recipe('prd_brownie', 'var_brownie', [['ing_chocolate', 0.03], ['ing_manteiga', 0.015], ['ing_acucar', 0.02], ['ing_ovos', 0.5], ['ing_farinha', 0.01]]),
  recipe('prd_bolo_inteiro', 'var_bolo_int', [['ing_cenoura', 0.3], ['ing_farinha', 0.3], ['ing_acucar', 0.25], ['ing_ovos', 4], ['ing_chocolate', 0.1]]),
  recipe('prd_combo_manha', 'var_combo_manha', [['ing_cafe', 0.012], ['ing_copo', 1], ['ing_pao_forma', 0.15], ['ing_manteiga', 0.015]]),
  recipe('prd_combo_domingo', 'var_combo_dom', [['ing_frango', 1.6], ['ing_emb_frango', 1], ['ing_batata', 0.45], ['ing_farinha', 0.12], ['ing_manteiga', 0.04], ['ing_ovos', 1]]),
]

export const CUSTOMERS = [
  { id: 'cus_ana', name: 'Ana Beatriz Moreira', phone: '(11) 98877-1201', email: 'ana.moreira@email.demo', consent: true, channel: 'whatsapp', stage: 'loyal', tags: ['café diário', 'vip'] },
  { id: 'cus_bruno', name: 'Bruno Carvalho', phone: '(11) 97712-4433', email: null, consent: null, channel: 'whatsapp', stage: 'active', tags: ['rotisseria'] },
  { id: 'cus_carla', name: 'Carla Menezes', phone: '(11) 99102-7788', email: 'carla.m@email.demo', consent: false, channel: 'email', stage: 'active', tags: [] },
  { id: 'cus_daniel', name: 'Daniel Okamoto', phone: '(11) 98234-5612', email: 'daniel.oka@email.demo', consent: true, channel: 'email', stage: 'loyal', tags: ['encomendas'] },
  { id: 'cus_eduarda', name: 'Eduarda Lins', phone: '(11) 96655-3409', email: null, consent: null, channel: 'phone', stage: 'new', tags: [] },
  { id: 'cus_felipe', name: 'Felipe Duarte', phone: '(11) 95544-9011', email: 'felipe.d@email.demo', consent: true, channel: 'whatsapp', stage: 'at_risk', tags: ['domingo'] },
  { id: 'cus_gabriela', name: 'Gabriela Torres', phone: null, email: 'gabi.torres@email.demo', consent: true, channel: 'email', stage: 'active', tags: ['online'] },
  { id: 'cus_henrique', name: 'Henrique Batista', phone: '(11) 99876-2210', email: null, consent: false, channel: 'none', stage: 'inactive', tags: [] },
  { id: 'cus_isabela', name: 'Isabela Rocha', phone: '(11) 98100-6655', email: 'isa.rocha@email.demo', consent: true, channel: 'whatsapp', stage: 'loyal', tags: ['café diário'] },
  { id: 'cus_joao', name: 'João Pedro Albuquerque', phone: '(11) 97433-0081', email: null, consent: null, channel: 'whatsapp', stage: 'new', tags: [] },
  { id: 'cus_karina', name: 'Karina Fujita', phone: '(11) 96021-3390', email: 'karina.f@email.demo', consent: true, channel: 'email', stage: 'active', tags: ['vegetariana'] },
  { id: 'cus_leo', name: 'Leonardo Vasconcelos', phone: '(11) 99543-7720', email: null, consent: null, channel: 'phone', stage: 'at_risk', tags: ['rotisseria'] },
  { id: 'cus_mariana', name: 'Mariana Peixoto', phone: '(11) 98890-1145', email: 'mari.peixoto@email.demo', consent: false, channel: 'email', stage: 'active', tags: [] },
  { id: 'cus_nicolas', name: 'Nicolas Ferraz', phone: '(11) 97001-4567', email: 'nicolas.f@email.demo', consent: true, channel: 'whatsapp', stage: 'new', tags: ['online'] },
  { id: 'cus_olivia', name: 'Olívia Campos', phone: '(11) 95678-0012', email: null, consent: null, channel: 'whatsapp', stage: 'active', tags: ['domingo'] },
  { id: 'cus_paulo', name: 'Paulo Sérgio Ramos', phone: '(11) 99012-3344', email: 'paulo.ramos@email.demo', consent: true, channel: 'phone', stage: 'loyal', tags: ['encomendas', 'vip'] },
  { id: 'cus_renata', name: 'Renata Guimarães', phone: '(11) 98455-6677', email: 'renata.g@email.demo', consent: null, channel: 'email', stage: 'new', tags: [] },
  { id: 'cus_samuel', name: 'Samuel Teixeira', phone: '(11) 96789-2233', email: null, consent: false, channel: 'none', stage: 'inactive', tags: [] },
  { id: 'cus_ana_dup', name: 'Ana B. Moreira', phone: '(11) 98877-1201', email: null, consent: false, channel: 'whatsapp', stage: 'new', tags: [] },
] as const
