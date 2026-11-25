import type { CategoryIcon, OptionGroup, StoreCatalog, StoreOption, StoreProduct } from './catalog'

/**
 * Demonstration catalogs per segment, used ONLY to explore templates in the Store Studio
 * ("ver com produtos de exemplo"). Fictitious names and prices. They are never written to the
 * ERP and never become ERP orders — the company catalog always comes from the ERP mock.
 */

export type SampleId =
  | 'burger'
  | 'pizza'
  | 'restaurant'
  | 'cafe'
  | 'confeitaria'
  | 'doceria'
  | 'mercado'
  | 'moda'
  | 'artesanal'
  | 'construcao'
  | 'beleza'
  | 'servicos'
  | 'essencial'

const o = (id: string, label: string, priceCents = 0): StoreOption => ({ id, label, priceCents })
const g = (id: string, label: string, min: number, max: number, options: StoreOption[]): OptionGroup => ({ id, label, min, max, options })
const p = (x: Partial<StoreProduct> & Pick<StoreProduct, 'id' | 'name' | 'categoryId' | 'priceCents'>): StoreProduct => ({
  kind: 'product',
  description: '',
  image: null,
  available: true,
  variants: [],
  optionGroups: [],
  tags: [],
  ...x,
})
const sizes = (prefix: string, labels: string[], base: number, step = 0, off: string[] = []) =>
  labels.map((l, i) => ({ id: `${prefix}-${l.toLowerCase().replace(/\s+/g, '')}`, label: l, priceCents: base + i * step, available: !off.includes(l) }))
const cat = (id: string, name: string, icon: CategoryIcon) => ({ id, name, icon })

const BURGER_EXTRAS = g('extras', 'Adicionais', 0, 4, [o('bacon', 'Bacon', 500), o('cheddar', 'Cheddar extra', 400), o('ovo', 'Ovo', 300), o('cebola', 'Cebola caramelizada', 350)])
const POINT = g('ponto', 'Ponto da carne', 1, 1, [o('mal', 'Mal passado'), o('ao', 'Ao ponto'), o('bem', 'Bem passado')])

export const SAMPLE_CATALOGS: Record<SampleId, StoreCatalog> = {
  burger: {
    id: 'burger',
    label: 'Hamburgueria (exemplo)',
    source: 'sample',
    categories: [cat('combos', 'Combos', 'gift'), cat('burgers', 'Burgers', 'burger'), cat('porcoes', 'Porções', 'utensils'), cat('bebidas', 'Bebidas', 'drink')],
    products: [
      p({ id: 'b-combo-classico', kind: 'combo', name: 'Combo Clássico', description: 'Burger à escolha + acompanhamento + bebida.', categoryId: 'combos', priceCents: 4290, compareAtCents: 4890, tags: ['mais pedido'], combo: { slots: [
        { id: 'burger', label: 'Burger', choices: [o('smash', 'Smash duplo'), o('cheddar', 'Cheddar bacon', 400), o('veg', 'Veggie de grão-de-bico')] },
        { id: 'side', label: 'Acompanhamento', choices: [o('fritas', 'Fritas'), o('rustica', 'Batata rústica', 300), o('onion', 'Onion rings', 500)] },
        { id: 'drink', label: 'Bebida', choices: [o('refri', 'Refrigerante lata'), o('suco', 'Suco natural', 300), o('agua', 'Água')] },
      ] }, optionGroups: [BURGER_EXTRAS] }),
      p({ id: 'b-combo-dupla', kind: 'combo', name: 'Combo Dupla', description: 'Dois burgers, fritas grande e duas bebidas.', categoryId: 'combos', priceCents: 7990, combo: { slots: [
        { id: 'b1', label: '1º burger', choices: [o('smash', 'Smash duplo'), o('cheddar', 'Cheddar bacon', 400)] },
        { id: 'b2', label: '2º burger', choices: [o('smash', 'Smash duplo'), o('cheddar', 'Cheddar bacon', 400), o('veg', 'Veggie')] },
        { id: 'drinks', label: 'Bebidas', choices: [o('refri', '2 refrigerantes'), o('suco', '2 sucos', 600)] },
      ] } }),
      p({ id: 'b-smash', name: 'Smash duplo', description: 'Dois blends de 90 g, queijo prato e molho da casa.', categoryId: 'burgers', priceCents: 3290, tags: ['mais pedido'], optionGroups: [POINT, BURGER_EXTRAS] }),
      p({ id: 'b-cheddar', name: 'Cheddar bacon', description: 'Blend 160 g, cheddar cremoso e bacon crocante.', categoryId: 'burgers', priceCents: 3690, optionGroups: [POINT, BURGER_EXTRAS] }),
      p({ id: 'b-veg', name: 'Veggie', description: 'Hambúrguer de grão-de-bico, rúcula e maionese verde.', categoryId: 'burgers', priceCents: 3190, tags: ['vegetariano'], optionGroups: [BURGER_EXTRAS] }),
      p({ id: 'b-fritas', name: 'Fritas', description: 'Porção com páprica.', categoryId: 'porcoes', priceCents: 1490, variantLabel: 'Tamanho', variants: sizes('fr', ['Média', 'Grande'], 1490, 600) }),
      p({ id: 'b-onion', name: 'Onion rings', description: '12 anéis empanados.', categoryId: 'porcoes', priceCents: 1890, available: false }),
      p({ id: 'b-refri', name: 'Refrigerante lata', categoryId: 'bebidas', priceCents: 690, variantLabel: 'Sabor', variants: sizes('rf', ['Cola', 'Guaraná', 'Limão'], 690) }),
      p({ id: 'b-milk', name: 'Milkshake', description: '400 ml.', categoryId: 'bebidas', priceCents: 1890, variantLabel: 'Sabor', variants: sizes('mk', ['Chocolate', 'Morango', 'Ovomaltine'], 1890, 0, ['Morango']) }),
    ],
  },
  pizza: {
    id: 'pizza',
    label: 'Pizzaria (exemplo)',
    source: 'sample',
    categories: [cat('salgadas', 'Pizzas salgadas', 'pizza'), cat('doces', 'Pizzas doces', 'cake'), cat('combos', 'Combos', 'gift'), cat('bebidas', 'Bebidas', 'drink')],
    products: [
      p({ id: 'z-marg', name: 'Margherita', description: 'Molho de tomate, muçarela, manjericão.', categoryId: 'salgadas', priceCents: 4990, variantLabel: 'Tamanho', variants: sizes('mg', ['Média', 'Grande', 'Família'], 4990, 1200), tags: ['clássica'],
        optionGroups: [g('borda', 'Borda', 0, 1, [o('catupiry', 'Catupiry', 900), o('cheddar', 'Cheddar', 900)]), g('meia', 'Meio a meio (opcional)', 0, 1, [o('calab', 'Calabresa'), o('port', 'Portuguesa', 500), o('4q', 'Quatro queijos', 800)])] }),
      p({ id: 'z-calab', name: 'Calabresa', description: 'Calabresa fatiada, cebola e azeitona.', categoryId: 'salgadas', priceCents: 4790, variantLabel: 'Tamanho', variants: sizes('cb', ['Média', 'Grande', 'Família'], 4790, 1200), tags: ['mais pedida'],
        optionGroups: [g('borda', 'Borda', 0, 1, [o('catupiry', 'Catupiry', 900), o('cheddar', 'Cheddar', 900)])] }),
      p({ id: 'z-4q', name: 'Quatro queijos', description: 'Muçarela, provolone, parmesão e gorgonzola.', categoryId: 'salgadas', priceCents: 5690, variantLabel: 'Tamanho', variants: sizes('4q', ['Média', 'Grande', 'Família'], 5690, 1300) }),
      p({ id: 'z-choc', name: 'Chocolate com morango', categoryId: 'doces', priceCents: 3290, variantLabel: 'Tamanho', variants: sizes('ch', ['Brotinho', 'Média'], 3290, 1200) }),
      p({ id: 'z-combo', kind: 'combo', name: 'Combo Família', description: 'Pizza família + pizza doce brotinho + refrigerante 2 L.', categoryId: 'combos', priceCents: 9990, compareAtCents: 11480, combo: { slots: [
        { id: 'salgada', label: 'Pizza família', choices: [o('marg', 'Margherita'), o('calab', 'Calabresa'), o('4q', 'Quatro queijos', 800)] },
        { id: 'doce', label: 'Brotinho doce', choices: [o('choc', 'Chocolate com morango'), o('banana', 'Banana com canela')] },
        { id: 'refri', label: 'Refrigerante 2 L', choices: [o('cola', 'Cola'), o('guar', 'Guaraná')] },
      ] } }),
      p({ id: 'z-refri', name: 'Refrigerante 2 L', categoryId: 'bebidas', priceCents: 1290, variantLabel: 'Sabor', variants: sizes('r2', ['Cola', 'Guaraná'], 1290) }),
    ],
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurante (exemplo)',
    source: 'sample',
    categories: [cat('dia', 'Prato do dia', 'utensils'), cat('principais', 'Principais', 'utensils'), cat('entradas', 'Entradas', 'leaf'), cat('sobremesas', 'Sobremesas', 'cake')],
    products: [
      p({ id: 'r-dia', name: 'Moqueca de peixe', description: 'Peixe branco no leite de coco e dendê, arroz, pirão e farofa. Serve 1.', categoryId: 'dia', priceCents: 5890, tags: ['só hoje'], stockNote: 'Restam 6 porções hoje (exemplo)', optionGroups: [g('acomp', 'Troque o acompanhamento', 0, 1, [o('salada', 'Salada no lugar do pirão'), o('arroz-int', 'Arroz integral')])] }),
      p({ id: 'r-bife', name: 'Bife à parmegiana', description: 'Contrafilé empanado, molho de tomate e muçarela gratinada. Com arroz e fritas.', categoryId: 'principais', priceCents: 4990, optionGroups: [g('ponto', 'Ponto', 1, 1, [o('ao', 'Ao ponto'), o('bem', 'Bem passado')])] }),
      p({ id: 'r-risoto', name: 'Risoto de cogumelos', description: 'Arbóreo, shiitake e parmesão.', categoryId: 'principais', priceCents: 5290, tags: ['vegetariano'] }),
      p({ id: 'r-frango', name: 'Frango grelhado', description: 'Peito grelhado com legumes salteados.', categoryId: 'principais', priceCents: 3990, variantLabel: 'Porção', variants: sizes('fg', ['Individual', 'Para dois'], 3990, 3000) }),
      p({ id: 'r-bolinho', name: 'Bolinho de bacalhau', description: '8 unidades.', categoryId: 'entradas', priceCents: 3290 }),
      p({ id: 'r-pudim', name: 'Pudim de leite', categoryId: 'sobremesas', priceCents: 1490 }),
    ],
  },
  cafe: {
    id: 'cafe',
    label: 'Café & padaria (exemplo)',
    source: 'sample',
    categories: [cat('cafes', 'Cafés', 'coffee'), cat('paes', 'Pães', 'bread'), cat('salgados', 'Salgados', 'bread'), cat('doces', 'Doces', 'cake'), cat('kits', 'Café da manhã', 'gift')],
    products: [
      p({ id: 'c-coado', name: 'Café coado', description: 'Grão do Sul de Minas, torra média.', categoryId: 'cafes', priceCents: 690, tags: ['mais pedido'], variantLabel: 'Tamanho', variants: sizes('cd', ['Pequeno', 'Médio', 'Grande'], 690, 250),
        optionGroups: [g('leite', 'Leite', 0, 1, [o('integral', 'Integral'), o('aveia', 'Aveia', 250), o('sem-lac', 'Sem lactose', 150)]), g('extra', 'Extras', 0, 2, [o('shot', 'Shot extra', 350), o('canela', 'Canela')])] }),
      p({ id: 'c-cappu', name: 'Cappuccino', categoryId: 'cafes', priceCents: 1190, variantLabel: 'Tamanho', variants: sizes('cp', ['Médio', 'Grande'], 1190, 300), optionGroups: [g('leite', 'Leite', 1, 1, [o('integral', 'Integral'), o('aveia', 'Aveia', 250)])] }),
      p({ id: 'c-pao', name: 'Pão de fermentação natural', description: 'Saído do forno às 7h.', categoryId: 'paes', priceCents: 2290, stockNote: 'Fornada das 7h (exemplo)' }),
      p({ id: 'c-queijo', name: 'Pão de queijo', categoryId: 'salgados', priceCents: 590, unit: 'unidade', tags: ['quentinho'] }),
      p({ id: 'c-croissant', name: 'Croissant de manteiga', categoryId: 'doces', priceCents: 1290 }),
      p({ id: 'c-kit', kind: 'combo', name: 'Café da manhã para dois', description: '2 cafés, 2 pães de queijo, 1 croissant e suco.', categoryId: 'kits', priceCents: 4490, compareAtCents: 4980, combo: { slots: [
        { id: 'bebida', label: 'Cafés', choices: [o('coado', '2 coados'), o('cappu', '2 cappuccinos', 900)] },
        { id: 'suco', label: 'Suco', choices: [o('laranja', 'Laranja'), o('verde', 'Verde', 300)] },
      ] } }),
    ],
  },
  confeitaria: {
    id: 'confeitaria',
    label: 'Confeitaria por encomenda (exemplo)',
    source: 'sample',
    categories: [cat('bolos', 'Bolos de festa', 'cake'), cat('mini', 'Docinhos', 'candy'), cat('kits', 'Kits festa', 'gift')],
    products: [
      p({ id: 'cf-bolo', name: 'Bolo de festa', description: 'Massa amanteigada, dois recheios e cobertura à escolha.', categoryId: 'bolos', priceCents: 14900, leadTimeDays: 3, variantLabel: 'Tamanho', variants: sizes('bl', ['15 fatias', '25 fatias', '40 fatias'], 14900, 8000),
        optionGroups: [
          g('massa', 'Massa', 1, 1, [o('baunilha', 'Baunilha'), o('choc', 'Chocolate'), o('red', 'Red velvet', 2000)]),
          g('recheio', 'Recheios (até 2)', 1, 2, [o('brig', 'Brigadeiro'), o('ninho', 'Ninho com morango', 1500), o('doce', 'Doce de leite'), o('maracuja', 'Mousse de maracujá')]),
          g('cobertura', 'Cobertura', 1, 1, [o('chantilly', 'Chantininho'), o('ganache', 'Ganache', 2500), o('pasta', 'Pasta americana', 4000)]),
        ],
        personalization: { label: 'Texto no bolo', placeholder: 'Ex.: Feliz 30 anos, Ana!', maxLength: 40, required: false } }),
      p({ id: 'cf-naked', name: 'Naked cake com frutas', description: 'Camadas aparentes e frutas da estação.', categoryId: 'bolos', priceCents: 18900, leadTimeDays: 4, tags: ['casamento'], personalization: { label: 'Recado para o cartão', placeholder: 'Opcional', maxLength: 60, required: false } }),
      p({ id: 'cf-brig', name: 'Brigadeiro gourmet', description: 'Cento.', categoryId: 'mini', priceCents: 16000, leadTimeDays: 2, unit: 'cento', optionGroups: [g('sabor', 'Sabores (até 3)', 1, 3, [o('trad', 'Tradicional'), o('pist', 'Pistache', 2000), o('ninho', 'Ninho'), o('cafe', 'Café')])] }),
      p({ id: 'cf-kit', kind: 'combo', name: 'Kit festa 20 pessoas', description: 'Bolo 25 fatias + 100 docinhos + 50 salgados.', categoryId: 'kits', priceCents: 52900, leadTimeDays: 5, combo: { slots: [
        { id: 'bolo', label: 'Sabor do bolo', choices: [o('brig', 'Brigadeiro'), o('ninho', 'Ninho com morango', 2000)] },
        { id: 'doce', label: 'Docinhos', choices: [o('trad', 'Tradicionais'), o('gourmet', 'Gourmet', 4000)] },
      ] }, personalization: { label: 'Tema da festa', placeholder: 'Ex.: Fundo do mar', maxLength: 50, required: true } }),
    ],
  },
  doceria: {
    id: 'doceria',
    label: 'Doceria pronta-entrega (exemplo)',
    source: 'sample',
    categories: [cat('hoje', 'Prontos hoje', 'candy'), cat('kits', 'Kits e caixas', 'gift'), cat('fatias', 'Fatias', 'cake')],
    products: [
      p({ id: 'd-cx6', kind: 'combo', name: 'Caixa com 6 brigadeiros', categoryId: 'kits', priceCents: 3000, tags: ['presente'], combo: { slots: [{ id: 'mix', label: 'Mix', choices: [o('trad', 'Tradicional'), o('sortido', 'Sortido'), o('gourmet', 'Gourmet', 600)] }] } }),
      p({ id: 'd-cx12', kind: 'combo', name: 'Caixa com 12 brigadeiros', categoryId: 'kits', priceCents: 5600, compareAtCents: 6000, combo: { slots: [{ id: 'mix', label: 'Mix', choices: [o('trad', 'Tradicional'), o('sortido', 'Sortido'), o('gourmet', 'Gourmet', 1200)] }] } }),
      p({ id: 'd-brownie', name: 'Brownie', categoryId: 'hoje', priceCents: 900, stockNote: 'Restam 8 hoje (exemplo)', tags: ['mais pedido'] }),
      p({ id: 'd-cookie', name: 'Cookie', categoryId: 'hoje', priceCents: 700, variantLabel: 'Sabor', variants: sizes('ck', ['Gotas', 'Red velvet', 'Nutella'], 700, 0, ['Nutella']) }),
      p({ id: 'd-pudim', name: 'Pudim individual', categoryId: 'hoje', priceCents: 1200 }),
      p({ id: 'd-fatia', name: 'Fatia de torta', categoryId: 'fatias', priceCents: 1600, variantLabel: 'Sabor', variants: sizes('ft', ['Limão', 'Holandesa', 'Banoffee'], 1600) }),
    ],
  },
  mercado: {
    id: 'mercado',
    label: 'Mercado de bairro (exemplo)',
    source: 'sample',
    categories: [cat('hortifruti', 'Hortifruti', 'apple'), cat('mercearia', 'Mercearia', 'basket'), cat('bebidas', 'Bebidas', 'drink'), cat('limpeza', 'Limpeza', 'droplet'), cat('ofertas', 'Ofertas', 'percent')],
    products: [
      p({ id: 'm-banana', name: 'Banana prata', categoryId: 'hortifruti', priceCents: 699, unit: 'kg' }),
      p({ id: 'm-tomate', name: 'Tomate italiano', categoryId: 'hortifruti', priceCents: 899, unit: 'kg' }),
      p({ id: 'm-alface', name: 'Alface crespa', categoryId: 'hortifruti', priceCents: 349, unit: 'unidade' }),
      p({ id: 'm-arroz', name: 'Arroz agulhinha tipo 1', categoryId: 'mercearia', priceCents: 2690, compareAtCents: 2990, unit: 'pacote 5 kg', tags: ['oferta'] }),
      p({ id: 'm-feijao', name: 'Feijão carioca', categoryId: 'mercearia', priceCents: 849, unit: 'pacote 1 kg' }),
      p({ id: 'm-cafe', name: 'Café torrado e moído', categoryId: 'mercearia', priceCents: 1890, unit: '500 g' }),
      p({ id: 'm-oleo', name: 'Óleo de soja', categoryId: 'mercearia', priceCents: 799, unit: '900 ml' }),
      p({ id: 'm-leite', name: 'Leite integral', categoryId: 'bebidas', priceCents: 549, unit: '1 L', stockNote: 'Limite de 12 por pedido (exemplo)' }),
      p({ id: 'm-agua', name: 'Água mineral', categoryId: 'bebidas', priceCents: 1290, unit: 'fardo 12 × 500 ml' }),
      p({ id: 'm-deterg', name: 'Detergente neutro', categoryId: 'limpeza', priceCents: 299, unit: '500 ml' }),
      p({ id: 'm-sabao', name: 'Sabão em pó', categoryId: 'limpeza', priceCents: 1990, compareAtCents: 2390, unit: '1,6 kg', tags: ['oferta'] }),
      p({ id: 'm-papel', name: 'Papel higiênico folha dupla', categoryId: 'limpeza', priceCents: 2290, unit: '12 rolos', available: false }),
    ],
  },
  moda: {
    id: 'moda',
    label: 'Boutique de moda (exemplo)',
    source: 'sample',
    categories: [cat('novidades', 'Novidades', 'sparkles'), cat('vestidos', 'Vestidos', 'shirt'), cat('basicos', 'Básicos', 'shirt'), cat('acessorios', 'Acessórios', 'gem')],
    products: [
      p({ id: 'f-vestido', name: 'Vestido midi linho', description: 'Linho com viscose, alças finas, forro.', categoryId: 'vestidos', priceCents: 28900, tags: ['coleção verão'], variantLabel: 'Tamanho', variants: sizes('vm', ['P', 'M', 'G', 'GG'], 28900, 0, ['GG']),
        optionGroups: [g('cor', 'Cor', 1, 1, [o('areia', 'Areia'), o('oliva', 'Oliva'), o('preto', 'Preto')])], stockNote: 'Poucas peças no M (exemplo)' }),
      p({ id: 'f-camisa', name: 'Camisa de seda', categoryId: 'novidades', priceCents: 24900, variantLabel: 'Tamanho', variants: sizes('cs', ['P', 'M', 'G'], 24900), optionGroups: [g('cor', 'Cor', 1, 1, [o('off', 'Off-white'), o('azul', 'Azul-noite')])] }),
      p({ id: 'f-tshirt', name: 'T-shirt algodão pima', categoryId: 'basicos', priceCents: 8900, variantLabel: 'Tamanho', variants: sizes('ts', ['P', 'M', 'G', 'GG'], 8900), optionGroups: [g('cor', 'Cor', 1, 1, [o('branco', 'Branco'), o('preto', 'Preto'), o('mescla', 'Mescla')])] }),
      p({ id: 'f-kit', kind: 'combo', name: 'Kit 3 t-shirts', description: 'Escolha as três cores.', categoryId: 'basicos', priceCents: 22900, compareAtCents: 26700, combo: { slots: [
        { id: 'c1', label: '1ª peça', choices: [o('branco', 'Branco'), o('preto', 'Preto'), o('mescla', 'Mescla')] },
        { id: 'c2', label: '2ª peça', choices: [o('branco', 'Branco'), o('preto', 'Preto'), o('mescla', 'Mescla')] },
        { id: 'c3', label: '3ª peça', choices: [o('branco', 'Branco'), o('preto', 'Preto'), o('mescla', 'Mescla')] },
      ] }, variantLabel: 'Tamanho', variants: sizes('kt', ['P', 'M', 'G'], 22900) }),
      p({ id: 'f-bolsa', name: 'Bolsa tiracolo couro', categoryId: 'acessorios', priceCents: 32900, optionGroups: [g('cor', 'Cor', 1, 1, [o('caramelo', 'Caramelo'), o('preta', 'Preta')])] }),
      p({ id: 'f-brinco', name: 'Brinco argola dourada', categoryId: 'acessorios', priceCents: 7900 }),
    ],
  },
  artesanal: {
    id: 'artesanal',
    label: 'Ateliê de personalizados (exemplo)',
    source: 'sample',
    categories: [cat('presentes', 'Presentes', 'gift'), cat('casa', 'Casa', 'leaf'), cat('festa', 'Lembrancinhas', 'sparkles')],
    products: [
      p({ id: 'a-caneca', name: 'Caneca personalizada', description: 'Cerâmica 325 ml, impressão com nome ou frase.', categoryId: 'presentes', priceCents: 4900, leadTimeDays: 5, optionGroups: [g('cor', 'Cor da alça', 1, 1, [o('branca', 'Branca'), o('preta', 'Preta'), o('rosa', 'Rosa')])],
        personalization: { label: 'Nome ou frase', placeholder: 'Ex.: Melhor mãe do mundo', maxLength: 30, required: true } }),
      p({ id: 'a-quadro', name: 'Quadro bordado à mão', description: 'Bastidor de 20 cm com nome e flores.', categoryId: 'casa', priceCents: 12900, leadTimeDays: 10, personalization: { label: 'Nome bordado', placeholder: 'Ex.: Helena', maxLength: 20, required: true },
        optionGroups: [g('linha', 'Cor das flores', 1, 1, [o('lavanda', 'Lavanda'), o('terra', 'Terrosas'), o('colorido', 'Colorido')])] }),
      p({ id: 'a-lembr', name: 'Lembrancinha de maternidade', description: 'Pedido mínimo 20 unidades.', categoryId: 'festa', priceCents: 890, unit: 'unidade (mín. 20)', leadTimeDays: 15, personalization: { label: 'Nome do bebê e data', placeholder: 'Ex.: Theo · 12/03', maxLength: 30, required: true } }),
      p({ id: 'a-vela', name: 'Vela aromática', categoryId: 'casa', priceCents: 5900, variantLabel: 'Aroma', variants: sizes('vl', ['Lavanda', 'Capim-limão', 'Baunilha'], 5900) }),
    ],
  },
  construcao: {
    id: 'construcao',
    label: 'Casa & construção (exemplo)',
    source: 'sample',
    categories: [cat('ferramentas', 'Ferramentas', 'hammer'), cat('hidraulica', 'Hidráulica', 'droplet'), cat('eletrica', 'Elétrica', 'wrench'), cat('basicos', 'Material básico', 'package')],
    products: [
      p({ id: 'k-furadeira', name: 'Furadeira de impacto 650 W', categoryId: 'ferramentas', priceCents: 28900, attributes: [{ label: 'Potência', value: '650 W' }, { label: 'Mandril', value: '13 mm' }, { label: 'Tensão', value: '127 V / 220 V' }], variantLabel: 'Tensão', variants: sizes('fu', ['127 V', '220 V'], 28900) }),
      p({ id: 'k-trena', name: 'Trena emborrachada 5 m', categoryId: 'ferramentas', priceCents: 2990, attributes: [{ label: 'Comprimento', value: '5 m' }, { label: 'Largura da fita', value: '19 mm' }] }),
      p({ id: 'k-tubo', name: 'Tubo PVC soldável', categoryId: 'hidraulica', priceCents: 2490, unit: 'barra 6 m', attributes: [{ label: 'Norma', value: 'NBR 5648' }], variantLabel: 'Bitola', variants: sizes('tb', ['20 mm', '25 mm', '32 mm', '50 mm'], 2490, 900) }),
      p({ id: 'k-joelho', name: 'Joelho 90° soldável', categoryId: 'hidraulica', priceCents: 190, unit: 'unidade', variantLabel: 'Bitola', variants: sizes('jo', ['20 mm', '25 mm', '32 mm'], 190, 60) }),
      p({ id: 'k-cabo', name: 'Cabo flexível 2,5 mm²', categoryId: 'eletrica', priceCents: 23900, unit: 'rolo 100 m', attributes: [{ label: 'Isolação', value: '750 V' }, { label: 'Norma', value: 'NBR NM 247-3' }], variantLabel: 'Cor', variants: sizes('cb', ['Azul', 'Preto', 'Verde', 'Vermelho'], 23900) }),
      p({ id: 'k-cimento', name: 'Cimento CP II 50 kg', categoryId: 'basicos', priceCents: 3890, unit: 'saco', stockNote: 'Acima de 20 sacos: peça orçamento (exemplo)' }),
      p({ id: 'k-areia', name: 'Areia média lavada', categoryId: 'basicos', priceCents: 0, unit: 'm³', tags: ['sob orçamento'], description: 'Preço conforme quantidade e entrega. Solicite orçamento.' }),
    ],
  },
  beleza: {
    id: 'beleza',
    label: 'Beleza & cosméticos (exemplo)',
    source: 'sample',
    categories: [cat('cabelo', 'Cabelo', 'droplet'), cat('pele', 'Pele', 'leaf'), cat('maquiagem', 'Maquiagem', 'sparkles'), cat('kits', 'Kits', 'gift')],
    products: [
      p({ id: 'e-shampoo', name: 'Shampoo reconstrução', description: 'Linha Raiz. Sem sulfatos.', categoryId: 'cabelo', priceCents: 5900, variantLabel: 'Volume', variants: sizes('sh', ['250 ml', '500 ml'], 5900, 3000), tags: ['linha Raiz'] }),
      p({ id: 'e-mascara', name: 'Máscara nutrição', description: 'Linha Raiz.', categoryId: 'cabelo', priceCents: 7900, tags: ['linha Raiz'] }),
      p({ id: 'e-serum', name: 'Sérum vitamina C 10%', description: 'Linha Luz. Uso diurno com protetor solar.', categoryId: 'pele', priceCents: 11900, tags: ['linha Luz'] }),
      p({ id: 'e-batom', name: 'Batom matte', categoryId: 'maquiagem', priceCents: 4900, variantLabel: 'Cor', variants: sizes('bt', ['Nude', 'Rosé', 'Vermelho', 'Vinho'], 4900, 0, ['Vinho']) }),
      p({ id: 'e-kit', kind: 'combo', name: 'Kit rotina Raiz', description: 'Shampoo + máscara + óleo finalizador.', categoryId: 'kits', priceCents: 16900, compareAtCents: 19700, combo: { slots: [
        { id: 'shampoo', label: 'Shampoo', choices: [o('250', '250 ml'), o('500', '500 ml', 3000)] },
        { id: 'brinde', label: 'Brinde', choices: [o('necessaire', 'Nécessaire'), o('touca', 'Touca de cetim')] },
      ] } }),
    ],
  },
  servicos: {
    id: 'servicos',
    label: 'Serviços com agenda (exemplo)',
    source: 'sample',
    categories: [cat('cabelo', 'Cabelo', 'scissors'), cat('unhas', 'Unhas', 'sparkles'), cat('estetica', 'Estética', 'leaf'), cat('pacotes', 'Pacotes', 'gift')],
    products: [
      p({ id: 's-corte', kind: 'service', name: 'Corte feminino', description: 'Lavagem, corte e finalização.', categoryId: 'cabelo', priceCents: 9000, durationMin: 60 }),
      p({ id: 's-escova', kind: 'service', name: 'Escova modelada', categoryId: 'cabelo', priceCents: 6000, durationMin: 45, optionGroups: [g('comp', 'Comprimento', 1, 1, [o('curto', 'Curto'), o('medio', 'Médio', 1000), o('longo', 'Longo', 2000)])] }),
      p({ id: 's-mao', kind: 'service', name: 'Manicure', categoryId: 'unhas', priceCents: 3500, durationMin: 40 }),
      p({ id: 's-gel', kind: 'service', name: 'Alongamento em gel', categoryId: 'unhas', priceCents: 16000, durationMin: 120 }),
      p({ id: 's-limpeza', kind: 'service', name: 'Limpeza de pele', categoryId: 'estetica', priceCents: 14000, durationMin: 75 }),
      p({ id: 's-noiva', kind: 'service', name: 'Dia da noiva', description: 'Penteado, maquiagem e unhas. Agendamento com antecedência.', categoryId: 'pacotes', priceCents: 89000, durationMin: 300, leadTimeDays: 30 }),
    ],
  },
  essencial: {
    id: 'essencial',
    label: 'Mini loja (exemplo)',
    source: 'sample',
    categories: [cat('destaques', 'Destaques', 'sparkles'), cat('papelaria', 'Papelaria', 'package'), cat('presentes', 'Presentes', 'gift')],
    products: [
      p({ id: 'g-caderno', name: 'Caderno universitário', categoryId: 'papelaria', priceCents: 2490, variantLabel: 'Matérias', variants: sizes('cd', ['1 matéria', '10 matérias'], 2490, 1500) }),
      p({ id: 'g-caneta', name: 'Kit canetas coloridas', categoryId: 'papelaria', priceCents: 1990 }),
      p({ id: 'g-garrafa', name: 'Garrafa térmica 500 ml', categoryId: 'destaques', priceCents: 6990, tags: ['mais vendido'], variantLabel: 'Cor', variants: sizes('gt', ['Preta', 'Verde', 'Areia'], 6990) }),
      p({ id: 'g-vela', name: 'Vela perfumada', categoryId: 'presentes', priceCents: 3990 }),
      p({ id: 'g-kit', kind: 'combo', name: 'Kit volta às aulas', description: 'Caderno + canetas + garrafa.', categoryId: 'destaques', priceCents: 10990, compareAtCents: 11470, combo: { slots: [{ id: 'cor', label: 'Cor da garrafa', choices: [o('preta', 'Preta'), o('verde', 'Verde'), o('areia', 'Areia')] }] } }),
    ],
  },
}

export const SAMPLE_ORDER = Object.keys(SAMPLE_CATALOGS) as SampleId[]
