import type {
  BusinessNiche,
  BusinessType,
  Currency,
  Language,
  ModuleKey,
  OperationMode,
  OperationType,
  Priority,
  Routine,
  StepContext,
  StepId,
} from './contracts'

export const SCENES: Record<StepId, { rail: string; title: string; lead: string }> = {
  IDENTITY: { rail: 'Identidade', title: 'Vamos começar a definir a sua identidade', lead: 'Seu letreiro se monta enquanto você digita.' },
  BUSINESS: { rail: 'Negócio', title: 'O que seu negócio faz?', lead: 'Montamos as ferramentas certas.' },
  OPERATION: { rail: 'Operação', title: 'Onde você atende?', lead: 'Marque todos que valem hoje.' },
  LOCALIZATION: { rail: 'Cidade', title: 'Em que cidade você está?', lead: 'Com isso, o resto se monta.' },
  MODULES: { rail: 'Módulos', title: 'Do que sua empresa precisa?', lead: 'Já marcamos o recomendado.' },
  INTEGRATIONS: { rail: 'Integrações', title: 'Integrações do seu negócio', lead: 'Conecte as ferramentas que já usa ou deseja usar.' },
  APPS: { rail: 'Apps', title: 'Quais apps vão junto?', lead: 'O ERP é a base e já vem incluído. Os outros você adiciona agora ou quando quiser.' },
  APPEARANCE: { rail: 'Ambiente', title: 'Como quer trabalhar todo dia?', lead: 'Densidade das telas. O tema você já escolheu na identidade.' },
  STORE: { rail: 'Presença', title: 'Como o cliente te encontra?', lead: 'Nome e endereço da loja.' },
  STORE_LOOK: { rail: 'Vitrine', title: 'Vamos vestir sua loja.', lead: 'Vale só para a loja pública.' },
  PLAN: { rail: 'Plano', title: 'Qual plano faz sentido agora?', lead: 'Comece grátis. Mude quando quiser.' },
  REVIEW: { rail: 'Revisão', title: 'Tudo certo para abrir?', lead: 'Toque em um bloco para ajustar.' },
}

/** Identity is one question per screen: name, then logo, then brand color. */
export const IDENTITY_PARTS = [
  { title: 'Vamos começar a definir a sua identidade', lead: 'Seu letreiro se monta enquanto você digita.' },
  { title: 'Qual o estilo da sua marca?', lead: 'Cada tema traz cores, letras e formas que combinam. Veste o sistema inteiro.' },
] as const

export const CONTEXTS: Record<StepContext, { label: string; question: string }> = {
  COMPANY: { label: 'Empresa', question: 'Quem é você e como trabalha' },
  STORE: { label: 'Loja', question: 'Como você aparece para o cliente' },
  ACTIVATION: { label: 'Ativação', question: 'Plano e revisão' },
}

export const BUSINESS_TYPES: Record<BusinessType, { label: string; hint: string }> = {
  FOOD: { label: 'Alimentação', hint: 'Restaurante, café, padaria' },
  RETAIL: { label: 'Comércio', hint: 'Loja, moda, materiais' },
  SERVICES: { label: 'Serviços', hint: 'Beleza, reparos, consultoria' },
  OTHER: { label: 'Outro', hint: 'Um pouco de cada' },
}

export const NICHES: Record<BusinessNiche, string> = {
  RESTAURANT: 'Restaurante',
  BURGER: 'Hamburgueria',
  CAFE: 'Café ou lanchonete',
  BAKERY: 'Padaria ou doceria',
  GENERAL_STORE: 'Loja ou varejo geral',
  CONSTRUCTION: 'Material de construção',
  FASHION: 'Moda e acessórios',
  PROFESSIONAL: 'Profissional ou consultoria',
  MAINTENANCE: 'Manutenção e reparos',
  BEAUTY: 'Beleza e bem-estar',
}

export const OPERATION_MODES: Record<OperationMode, { label: string; hint: string }> = {
  PHYSICAL: { label: 'No meu espaço', hint: 'Loja, salão ou balcão' },
  ONLINE: { label: 'Pela internet', hint: 'Pedidos online e WhatsApp' },
  ON_SITE: { label: 'Vou até o cliente', hint: 'Na casa ou na empresa dele' },
}

export const PRIORITIES: Record<Priority, { label: string; hint: string }> = {
  SALES: { label: 'Vendas', hint: 'Vender mais rápido' },
  MONEY: { label: 'Dinheiro', hint: 'Caixa, entradas e saídas' },
  STOCK: { label: 'Estoque', hint: 'Nunca faltar produto' },
  CUSTOMERS: { label: 'Clientes', hint: 'Fazer voltar a comprar' },
  SCHEDULE: { label: 'Agenda', hint: 'Horários marcados' },
}

export const ROUTINES: Record<Routine, { label: string; hint: string }> = {
  SOLO: { label: 'Sozinho(a)', hint: 'Faço tudo eu mesmo' },
  TEAM: { label: 'Com equipe', hint: 'Mais gente usando' },
  HIGH_VOLUME: { label: 'Muitos pedidos', hint: 'Movimento o dia todo' },
  MADE_TO_ORDER: { label: 'Por encomenda', hint: 'Faço sob pedido' },
}

/** Legacy labels, kept for v2 readers. */
export const OPERATION_TYPES: Record<OperationType, { label: string; hint: string }> = {
  PHYSICAL_STORE: { label: 'Porta aberta', hint: 'Clientes vêm até o meu espaço' },
  ONLINE_STORE: { label: 'Pela internet', hint: 'Vendo e entrego a partir do online' },
  SERVICE: { label: 'Sob atendimento', hint: 'Vou até o cliente ou atendo com hora marcada' },
  HYBRID: { label: 'Um pouco de tudo', hint: 'Mais de um canal' },
}

/** O7: labels match the module registry names (menu, Configurações → Módulos, montagem). Guarded by a test. */
export const MODULES: Record<ModuleKey, { label: string; hint: string }> = {
  catalog: { label: 'Catálogo', hint: 'Produtos, preços e fotos' },
  orders: { label: 'Vendas', hint: 'Balcão, pedidos, caixa e status do dia' },
  stock: { label: 'Estoque', hint: 'Saldo, movimentações e reposição' },
  restaurant: { label: 'Cozinha e produção', hint: 'Fichas técnicas, cozinha e salão' },
  customers: { label: 'Clientes', hint: 'Quem compra de você' },
  finance: { label: 'Financeiro', hint: 'Entradas, saídas e caixa' },
  store: { label: 'Loja online', hint: 'Sua vitrine pública no SeuMei' },
}

export const CURRENCIES: Record<Currency, string> = {
  BRL: 'Real brasileiro',
  USD: 'Dólar americano',
  EUR: 'Euro',
}

export const LANGUAGES: Record<Language, { label: string; short: string }> = {
  'pt-BR': { label: 'Português (Brasil)', short: 'PT' },
  'en-US': { label: 'English (US)', short: 'EN' },
  es: { label: 'Español', short: 'ES' },
}

export const TIMEZONES = [
  { id: 'America/Sao_Paulo', label: 'Brasília (GMT-3)' },
  { id: 'America/Manaus', label: 'Manaus (GMT-4)' },
  { id: 'America/Rio_Branco', label: 'Rio Branco (GMT-5)' },
  { id: 'America/Noronha', label: 'Fernando de Noronha (GMT-2)' },
] as const

export const COUNTRIES = { BR: 'Brasil' } as const

export const SIMPLE_MODE_NOTICE = 'Modo simples: só o essencial agora.'
