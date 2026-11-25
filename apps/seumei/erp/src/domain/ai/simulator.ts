import type { AiApproval, AiContextRef, AiResult, AiRun, AiStep, AiToolId } from './contracts'

/**
 * Local simulator for the Assistente SeuMei. Reads a small, already-derived view of the demo
 * data (built by the screen) and answers with deterministic rules — no model, API or network.
 * Every answer says so; side effects are only proposed (approval) and run by the host.
 */

export interface AiData {
  now: number
  areas: { sales: boolean; stock: boolean; crm: boolean; finance: boolean; catalog: boolean }
  orders: { totalCents: number; createdAt: string; canceled: boolean; simulated: boolean; items: { name: string; quantity: number; cents: number }[] }[]
  lowStock: { name: string; balance: number; minimum: number; unit: string; coverageDays: number | null }[]
  customers: { id: string; name: string; lastOrderAt: string | null; orderCount: number; totalCents: number }[]
  dues: { description: string; amountCents: number; dueDate: string; kind: 'in' | 'out' }[]
  margins: { name: string; priceCents: number; costCents: number }[]
}

export interface AiReply {
  text: string
  run: AiRun
}

export interface AiInsight {
  id: string
  tone: 'warning' | 'danger' | 'success' | 'info'
  title: string
  detail: string
  prompt: string
  href: string
}

const DAY = 86_400_000
/** A regular who has not come back for this long is worth a call. */
const LAPSED_DAYS = 14
const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (n: number) => `${n.toFixed(0)}%`
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

type Intent = Exclude<AiToolId, 'crm.createTask'> | 'help'

const INTENTS: { intent: Intent; pattern: RegExp }[] = [
  { intent: 'catalog.top', pattern: /mais vendid|campe|top \d|ranking|best ?seller/ },
  { intent: 'customers.reactivation', pattern: /client\w* (sumid|inativ|parad|afastad)|reativ|voltar a comprar|nao volta|sumiram/ },
  { intent: 'stock.health', pattern: /estoque|acaband|falt|ruptura|repor|comprar insumo|insumo|ingrediente/ },
  { intent: 'finance.dues', pattern: /conta|pagar|receber|venc|boleto|financeir|caixa|fluxo/ },
  { intent: 'catalog.margins', pattern: /margem|lucro|markup|preco|precific|custo/ },
  { intent: 'sales.summary', pattern: /venda|vendi|fatur|receita|ticket|resultado|como (foi|esta)|resumo/ },
]

export function detectIntent(prompt: string): Intent {
  const t = normalize(prompt)
  return INTENTS.find((i) => i.pattern.test(t))?.intent ?? 'help'
}

const AREA_OF: Record<Exclude<Intent, 'help'>, keyof AiData['areas']> = {
  'sales.summary': 'sales',
  'catalog.top': 'sales',
  'stock.health': 'stock',
  'customers.reactivation': 'crm',
  'finance.dues': 'finance',
  'catalog.margins': 'catalog',
}

const AREA_LABEL: Record<keyof AiData['areas'], string> = { sales: 'Vendas', stock: 'Estoque', crm: 'Clientes', finance: 'Financeiro', catalog: 'Catálogo' }

let stepSeq = 0
const step = (label: string, tool: AiToolId | null, status: AiStep['status'] = 'done'): AiStep => ({ id: `st_${++stepSeq}`, label, tool, status })

const confirmedOrders = (d: AiData, sinceMs: number) => d.orders.filter((o) => !o.canceled && !o.simulated && Date.parse(o.createdAt) >= sinceMs)

function salesSummary(d: AiData): AiReply {
  const week = confirmedOrders(d, d.now - 7 * DAY)
  const prev = d.orders.filter((o) => !o.canceled && !o.simulated && Date.parse(o.createdAt) >= d.now - 14 * DAY && Date.parse(o.createdAt) < d.now - 7 * DAY)
  const today = confirmedOrders(d, d.now - (d.now % DAY))
  const total = week.reduce((a, o) => a + o.totalCents, 0)
  const prevTotal = prev.reduce((a, o) => a + o.totalCents, 0)
  const ticket = week.length ? Math.round(total / week.length) : 0
  const delta = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null
  const trend = delta === null ? 'Sem semana anterior para comparar.' : delta >= 0 ? `Alta de ${pct(delta)} sobre a semana anterior.` : `Queda de ${pct(Math.abs(delta))} sobre a semana anterior.`
  const context: AiContextRef[] = [{ kind: 'orders', label: 'Pedidos dos últimos 14 dias', count: week.length + prev.length, href: '/erp/orders' }]
  return {
    text: week.length ? `Nos últimos 7 dias foram ${week.length} pedidos confirmados, somando ${brl(total)}. ${trend}` : 'Ainda não há pedidos confirmados nos últimos 7 dias. Simulações não entram na conta.',
    run: {
      steps: [step('Li os pedidos dos últimos 14 dias', 'sales.summary'), step('Descartei cancelados e simulações', null), step('Comparei com a semana anterior', null)],
      context,
      results: [
        {
          kind: 'metrics',
          items: [
            { label: 'Faturamento (7 dias)', value: brl(total), tone: 'neutral' },
            { label: 'Pedidos', value: String(week.length), tone: 'neutral' },
            { label: 'Ticket médio', value: brl(ticket), tone: 'neutral' },
            { label: 'Hoje', value: brl(today.reduce((a, o) => a + o.totalCents, 0)), tone: 'neutral' },
            ...(delta === null ? [] : [{ label: 'Variação', value: `${delta >= 0 ? '+' : '−'}${pct(Math.abs(delta))}`, tone: delta >= 0 ? ('success' as const) : ('danger' as const) }]),
          ],
        },
      ],
      followUps: ['Quais produtos mais venderam?', 'Tem conta vencendo?'],
    },
  }
}

function topProducts(d: AiData): AiReply {
  const by = new Map<string, { qty: number; cents: number }>()
  for (const o of confirmedOrders(d, d.now - 30 * DAY))
    for (const it of o.items) {
      const cur = by.get(it.name) ?? { qty: 0, cents: 0 }
      by.set(it.name, { qty: cur.qty + it.quantity, cents: cur.cents + it.cents })
    }
  const rows = [...by.entries()].sort((a, b) => b[1].cents - a[1].cents).slice(0, 6)
  return {
    text: rows.length ? `${rows[0][0]} lidera o faturamento dos últimos 30 dias. Veja o ranking:` : 'Ainda não há vendas confirmadas para montar o ranking.',
    run: {
      steps: [step('Somei itens vendidos em 30 dias', 'catalog.top'), step('Ordenei por faturamento', null)],
      context: [{ kind: 'orders', label: 'Pedidos dos últimos 30 dias', count: confirmedOrders(d, d.now - 30 * DAY).length, href: '/erp/orders' }],
      results: rows.length ? [{ kind: 'table', columns: ['Produto', 'Unidades', 'Faturamento'], rows: rows.map(([n, v]) => [n, String(v.qty), brl(v.cents)]), href: '/erp/reports' }] : [],
      followUps: ['Qual a margem desses produtos?', 'Como foram as vendas da semana?'],
    },
  }
}

function stockHealth(d: AiData): AiReply {
  const rows = [...d.lowStock].sort((a, b) => (a.coverageDays ?? 99) - (b.coverageDays ?? 99)).slice(0, 8)
  return {
    text: rows.length ? `${rows.length} ${rows.length === 1 ? 'item está' : 'itens estão'} abaixo do mínimo. Os mais urgentes primeiro:` : 'Nenhum item abaixo do mínimo agora. Bom sinal.',
    run: {
      steps: [step('Calculei saldo e consumo médio de 14 dias', 'stock.health'), step('Filtrei itens abaixo do mínimo', null), step('Ordenei pela cobertura em dias', null)],
      context: [{ kind: 'ingredients', label: 'Itens de estoque', count: d.lowStock.length, href: '/erp/stock' }],
      results: rows.length
        ? [{ kind: 'table', columns: ['Item', 'Saldo', 'Mínimo', 'Cobertura'], rows: rows.map((r) => [r.name, `${r.balance} ${r.unit}`, `${r.minimum} ${r.unit}`, r.coverageDays === null ? '—' : `${r.coverageDays.toFixed(1).replace('.', ',')} dias`]), href: '/erp/stock-intelligence' }]
        : [],
      followUps: ['Quais produtos mais venderam?', 'Clientes sumidos para reativar'],
    },
  }
}

function reactivation(d: AiData): AiReply {
  const cutoff = d.now - LAPSED_DAYS * DAY
  const gone = d.customers
    .filter((c) => c.orderCount >= 2 && c.lastOrderAt && Date.parse(c.lastOrderAt) < cutoff)
    .sort((a, b) => b.totalCents - a.totalCents)
    .slice(0, 6)
  const approval: AiApproval | undefined = gone.length
    ? {
        tool: 'crm.createTask',
        title: `Criar ${Math.min(3, gone.length)} tarefa${gone.length > 1 ? 's' : ''} de reativação`,
        detail: `Uma tarefa para amanhã em Relacionamento para cada um: ${gone
          .slice(0, 3)
          .map((c) => c.name)
          .join(', ')}. Nenhuma mensagem é enviada.`,
        payload: Object.fromEntries(gone.slice(0, 3).map((c) => [c.id, c.name])),
        status: 'pending',
      }
    : undefined
  return {
    text: gone.length ? `${gone.length} clientes recorrentes não compram há mais de ${LAPSED_DAYS} dias. Quer que eu crie tarefas para falar com os principais?` : `Nenhum cliente recorrente sumido há mais de ${LAPSED_DAYS} dias.`,
    run: {
      steps: [step('Agrupei pedidos por cliente', 'customers.reactivation'), step(`Separei quem comprou 2+ vezes e parou há ${LAPSED_DAYS}+ dias`, null), step('Ordenei por valor já gasto', null)],
      context: [{ kind: 'customers', label: 'Clientes com histórico', count: d.customers.length, href: '/erp/customers' }],
      results: gone.length ? [{ kind: 'table', columns: ['Cliente', 'Pedidos', 'Total gasto', 'Última compra'], rows: gone.map((c) => [c.name, String(c.orderCount), brl(c.totalCents), c.lastOrderAt ? fmtDate(c.lastOrderAt) : '—']), href: '/erp/customers/loyalty' }] : [],
      approval,
      followUps: ['Como foram as vendas da semana?'],
    },
  }
}

function dues(d: AiData): AiReply {
  const horizon = d.now + 7 * DAY
  const rows = d.dues.filter((x) => Date.parse(x.dueDate) <= horizon).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const overdue = rows.filter((x) => Date.parse(x.dueDate) < d.now)
  const out = rows.filter((x) => x.kind === 'out').reduce((a, x) => a + x.amountCents, 0)
  const inn = rows.filter((x) => x.kind === 'in').reduce((a, x) => a + x.amountCents, 0)
  return {
    text: rows.length ? `Até ${fmtDate(new Date(horizon).toISOString())}: ${brl(out)} a pagar e ${brl(inn)} a receber.${overdue.length ? ` ${overdue.length} já ${overdue.length === 1 ? 'venceu' : 'venceram'}.` : ''}` : 'Nada vence nos próximos 7 dias.',
    run: {
      steps: [step('Li lançamentos pendentes e agendados', 'finance.dues'), step('Filtrei vencimentos até 7 dias', null)],
      context: [{ kind: 'finance', label: 'Lançamentos em aberto', count: d.dues.length, href: '/erp/finance' }],
      results: rows.length
        ? [
            {
              kind: 'metrics',
              items: [
                { label: 'A pagar (7 dias)', value: brl(out), tone: out > inn ? 'warning' : 'neutral' },
                { label: 'A receber (7 dias)', value: brl(inn), tone: 'neutral' },
                { label: 'Vencidos', value: String(overdue.length), tone: overdue.length ? 'danger' : 'success' },
              ],
            },
            { kind: 'table', columns: ['Vencimento', 'Descrição', 'Valor'], rows: rows.slice(0, 8).map((x) => [fmtDate(x.dueDate), x.description, `${x.kind === 'out' ? '−' : '+'}${brl(x.amountCents)}`]), href: '/erp/finance' },
          ]
        : [],
      followUps: ['Como foram as vendas da semana?'],
    },
  }
}

function margins(d: AiData): AiReply {
  const rows = d.margins
    .filter((m) => m.priceCents > 0)
    .map((m) => ({ ...m, margin: ((m.priceCents - m.costCents) / m.priceCents) * 100 }))
    .sort((a, b) => a.margin - b.margin)
    .slice(0, 6)
  const weak = rows.filter((r) => r.margin < 50)
  return {
    text: rows.length ? (weak.length ? `${weak.length} produto${weak.length > 1 ? 's têm' : ' tem'} margem bruta abaixo de 50%. Vale revisar o preço no Estúdio de preços.` : 'Todos os produtos com ficha técnica têm margem bruta acima de 50%.') : 'Nenhum produto com custo calculado. Monte fichas técnicas para eu analisar margens.',
    run: {
      steps: [step('Calculei custo pelas fichas técnicas', 'catalog.margins'), step('Comparei com o preço de venda', null)],
      context: [{ kind: 'products', label: 'Produtos com ficha técnica', count: d.margins.length, href: '/erp/pricing' }],
      results: rows.length ? [{ kind: 'table', columns: ['Produto', 'Preço', 'Custo', 'Margem'], rows: rows.map((r) => [r.name, brl(r.priceCents), brl(r.costCents), pct(r.margin)]), href: '/erp/pricing' }] : [],
      followUps: ['Quais produtos mais venderam?'],
    },
  }
}

function help(): AiReply {
  return {
    text: 'Posso responder sobre vendas, produtos mais vendidos, estoque baixo, contas a vencer, margens e clientes para reativar. Tente uma das sugestões.',
    run: {
      steps: [step('Não reconheci o pedido; listei o que sei fazer', null, 'skipped')],
      context: [],
      results: [],
      followUps: ['Como foram as vendas da semana?', 'O que está acabando no estoque?', 'Tem conta vencendo?'],
    },
  }
}

const HANDLERS: Record<Exclude<Intent, 'help'>, (d: AiData) => AiReply> = {
  'sales.summary': salesSummary,
  'catalog.top': topProducts,
  'stock.health': stockHealth,
  'customers.reactivation': reactivation,
  'finance.dues': dues,
  'catalog.margins': margins,
}

export function simulate(prompt: string, data: AiData): AiReply {
  const intent = detectIntent(prompt)
  if (intent === 'help') return help()
  const area = AREA_OF[intent]
  if (!data.areas[area])
    return {
      text: `A área ${AREA_LABEL[area]} não está ativa nesta empresa, então não tenho dados para isso. Ative em Configurações → Módulos.`,
      run: { steps: [step(`Verifiquei a área ${AREA_LABEL[area]}`, intent, 'skipped')], context: [], results: [], followUps: ['Como foram as vendas da semana?'] },
    }
  return HANDLERS[intent](data)
}

/** First words of the first question, for the history list. */
export function titleFrom(prompt: string): string {
  const t = prompt.trim().replace(/\s+/g, ' ')
  return t.length > 48 ? `${t.slice(0, 47)}…` : t || 'Nova conversa'
}

/** Proactive, rule-based signals shown on Início/Dashboard and in the assistant home. */
export function insightsFrom(d: AiData): AiInsight[] {
  const out: AiInsight[] = []
  if (d.areas.stock) {
    const critical = d.lowStock.filter((i) => i.coverageDays !== null && i.coverageDays < 2)
    if (d.lowStock.length)
      out.push({
        id: 'stock',
        tone: critical.length ? 'danger' : 'warning',
        title: critical.length ? `${critical.length} ${critical.length === 1 ? 'item acaba' : 'itens acabam'} em menos de 2 dias` : `${d.lowStock.length} itens abaixo do mínimo`,
        detail: d.lowStock
          .slice(0, 3)
          .map((i) => i.name)
          .join(', '),
        prompt: 'O que está acabando no estoque?',
        href: '/erp/stock-intelligence',
      })
  }
  if (d.areas.finance) {
    const overdue = d.dues.filter((x) => Date.parse(x.dueDate) < d.now)
    if (overdue.length)
      out.push({ id: 'dues', tone: 'danger', title: `${overdue.length} ${overdue.length === 1 ? 'conta vencida' : 'contas vencidas'}`, detail: brl(overdue.reduce((a, x) => a + x.amountCents, 0)) + ' em aberto', prompt: 'Tem conta vencendo?', href: '/erp/finance' })
  }
  if (d.areas.crm) {
    const gone = d.customers.filter((c) => c.orderCount >= 2 && c.lastOrderAt && Date.parse(c.lastOrderAt) < d.now - LAPSED_DAYS * DAY)
    if (gone.length) out.push({ id: 'crm', tone: 'info', title: `${gone.length} clientes recorrentes sumiram`, detail: `Sem compra há mais de ${LAPSED_DAYS} dias`, prompt: 'Clientes sumidos para reativar', href: '/erp/customers/loyalty' })
  }
  if (d.areas.catalog) {
    const weak = d.margins.filter((m) => m.priceCents > 0 && (m.priceCents - m.costCents) / m.priceCents < 0.5)
    if (weak.length) out.push({ id: 'margin', tone: 'warning', title: `${weak.length} produtos com margem abaixo de 50%`, detail: weak.slice(0, 2).map((m) => m.name).join(', '), prompt: 'Qual a margem dos meus produtos?', href: '/erp/pricing' })
  }
  if (d.areas.sales) {
    const week = confirmedOrders(d, d.now - 7 * DAY)
    const prev = d.orders.filter((o) => !o.canceled && !o.simulated && Date.parse(o.createdAt) >= d.now - 14 * DAY && Date.parse(o.createdAt) < d.now - 7 * DAY)
    const a = week.reduce((s, o) => s + o.totalCents, 0)
    const b = prev.reduce((s, o) => s + o.totalCents, 0)
    if (b > 0) {
      const delta = ((a - b) / b) * 100
      out.push({ id: 'sales', tone: delta >= 0 ? 'success' : 'warning', title: delta >= 0 ? `Vendas ${pct(delta)} acima da semana passada` : `Vendas ${pct(Math.abs(delta))} abaixo da semana passada`, detail: `${brl(a)} em 7 dias`, prompt: 'Como foram as vendas da semana?', href: '/erp/reports' })
    }
  }
  return out.slice(0, 4)
}
