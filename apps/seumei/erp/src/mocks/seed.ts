import { seedCombos } from '@/domain/catalog/combos'
import { SEED_VERSION, type SeedProfile, seedProfileFor } from '@/domain/experience/seed-profile'
import type { BusinessNiche, BusinessType } from '@/domain/onboarding/contracts'
import { CUSTOMERS, MEMBERS } from './fixtures/catalog'
import { SEED_PACKS } from './fixtures/packs'
import { NEW_NOTIFICATION_CHANNELS, createOpsSeed } from './seed-ops'
import type {
  AppNotification,
  AuditEntry,
  CashSession,
  Customer,
  ErpState,
  FinanceEntry,
  Ingredient,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  Purchase,
  Recipe,
  StockMovement,
} from './types'

/** v4: agenda, delivery, salão, locais, dispositivos e integrações (additive; v3 is migrated). */
export const SCHEMA_VERSION = 4

export interface SeedOptions {
  /** Onboarding niche: picks a plausible service catalog for the agenda. */
  niche?: BusinessNiche | null
  businessType?: BusinessType | null
  /** Explicit override; otherwise picked by `seedProfileFor` from type + niche. */
  profile?: SeedProfile
}

/** No profile info at all (tests, legacy callers) keeps the original café demo. */
export function resolveSeedProfile(opts: SeedOptions = {}): SeedProfile {
  if (opts.profile) return opts.profile
  if (!opts.niche && !opts.businessType) return 'cafe'
  return seedProfileFor({ businessType: opts.businessType ?? 'OTHER', niche: opts.niche ?? null })
}

/** Deterministic PRNG so the same anchor always yields the same company history. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d

/**
 * Builds the demo company history relative to `now` (America/Sao_Paulo, UTC-3, no DST).
 * Today's orders sit in the last hours before `now`, so kitchen/pickup queues are always live.
 */
export function createSeed(nowMs: number = Date.now(), opts: SeedOptions = {}): ErpState {
  const rnd = mulberry32(20261106)
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)]
  const now = new Date(nowMs)
  const sp = new Date(nowMs - 3 * 3600_000)
  const y = sp.getUTCFullYear()
  const mo = sp.getUTCMonth()
  const d = sp.getUTCDate()
  /** ISO for local SP day offset + hh:mm. */
  const at = (day: number, h: number, m = 0) => new Date(Date.UTC(y, mo, d + day, h + 3, m)).toISOString()
  const minsAgo = (m: number) => new Date(nowMs - m * 60_000).toISOString()
  const iso = (ms: number) => new Date(ms).toISOString()
  const created = at(-60, 9)

  const profile = resolveSeedProfile(opts)
  const pack = SEED_PACKS[profile]

  const products: Product[] = pack.products.map((p) => ({ ...p, image: p.image ?? null, revision: 1, createdAt: created, updatedAt: at(-3, 10) }))
  const recipes: Recipe[] = pack.recipes.map((r) => ({ ...r, revision: 1, updatedAt: at(-12, 15) }))
  const recipeByVariant = new Map(recipes.map((r) => [r.variantId, r]))

  /* ---------- Orders ---------- */
  const sellable = products.filter((p) => p.status === 'active')
  const weights = pack.weights
  const weighted = sellable.flatMap((p) => Array(weights[p.id] ?? 1).fill(p) as Product[])
  const customers = CUSTOMERS.filter((c) => c.id !== 'cus_ana_dup')
  const methods: PaymentMethod[] = ['pix', 'pix', 'card', 'card', 'card', 'cash', 'voucher']
  const orders: Order[] = []
  let number = 1001

  const makeItems = (count: number): OrderItem[] => {
    const items: OrderItem[] = []
    for (let i = 0; i < count; i++) {
      const p = pick(weighted)
      const variant = pick(p.variants)
      const existing = items.find((it) => it.variantId === variant.id)
      if (existing) existing.quantity += 1
      else items.push({ productId: p.id, variantId: variant.id, quantity: rnd() < 0.2 ? 2 : 1, unitPriceCents: variant.priceCents })
    }
    return items
  }

  const pushOrder = (createdMs: number, status: OrderStatus, opts: { simulated?: boolean; canceled?: string; refunded?: boolean } = {}) => {
    const channel = rnd() < 0.62 ? 'counter' : rnd() < 0.7 ? 'online' : 'phone'
    const hasCustomer = channel !== 'counter' || rnd() < 0.35
    const c = hasCustomer ? pick(customers) : null
    const items = makeItems(1 + Math.floor(rnd() * 3.2))
    const method = pick(methods)
    const createdAt = iso(createdMs)
    const readyAt = ['ready', 'completed'].includes(status) ? iso(createdMs + (6 + rnd() * 10) * 60_000) : null
    const completedAt = status === 'completed' ? iso(createdMs + (14 + rnd() * 14) * 60_000) : null
    const paid = status !== 'canceled' && (status !== 'pending' || channel === 'online')
    const timeline: Order['timeline'] = [{ at: createdAt, text: channel === 'online' ? 'Pedido recebido pela loja online' : 'Pedido registrado no balcão', actorId: channel === 'online' ? null : pick(['mbr_juliana', 'mbr_bia']) }]
    if (paid) timeline.push({ at: createdAt, text: `Pagamento ${method === 'cash' ? 'em dinheiro' : method === 'pix' ? 'via Pix' : method === 'card' ? 'no cartão' : 'com vale'} confirmado`, actorId: null, tone: 'success' })
    if (['preparing', 'ready', 'completed'].includes(status)) timeline.push({ at: iso(createdMs + 60_000), text: 'Enviado para a cozinha', actorId: 'mbr_diego', tone: 'info' })
    if (readyAt) timeline.push({ at: readyAt, text: 'Pronto para retirada', actorId: 'mbr_diego', tone: 'success' })
    if (completedAt) timeline.push({ at: completedAt, text: 'Entregue ao cliente', actorId: 'mbr_bia', tone: 'success' })
    if (opts.canceled) timeline.push({ at: iso(createdMs + 5 * 60_000), text: `Cancelado: ${opts.canceled}`, actorId: 'mbr_rafael', tone: 'danger' })
    if (opts.refunded) timeline.push({ at: iso(createdMs + 40 * 60_000), text: 'Estorno registrado', actorId: 'mbr_rafael', tone: 'warning' })
    orders.push({
      id: `ord_${number}`,
      number,
      channel,
      fulfillment: channel === 'online' ? (rnd() < 0.85 ? 'pickup' : 'delivery') : rnd() < 0.55 ? 'dine_in' : 'pickup',
      status,
      payment: { method, status: opts.refunded ? 'refunded' : paid ? 'paid' : 'pending', paidAt: paid ? createdAt : null },
      customerId: c?.id ?? null,
      customerName: c?.name ?? null,
      items,
      discountCents: rnd() < 0.08 ? 200 : 0,
      simulated: Boolean(opts.simulated),
      notes: rnd() < 0.12 ? pick(pack.orderNotes) : '',
      priority: rnd() < 0.08,
      createdAt,
      updatedAt: completedAt ?? readyAt ?? createdAt,
      readyAt,
      calledAt: status === 'ready' && rnd() < 0.5 ? iso(createdMs + 16 * 60_000) : null,
      completedAt,
      canceledReason: opts.canceled ?? null,
      timeline,
    })
    number++
  }

  for (let day = -29; day <= -1; day++) {
    const weekday = new Date(Date.UTC(y, mo, d + day)).getUTCDay()
    const count = weekday === 0 ? 7 : weekday === 6 ? 6 : 3 + Math.floor(rnd() * 3)
    for (let i = 0; i < count; i++) {
      const hour = 7 + Math.floor(rnd() * 12)
      const ms = Date.parse(at(day, hour, Math.floor(rnd() * 60)))
      const r = rnd()
      if (r < 0.05) pushOrder(ms, 'canceled', { canceled: pick(['Cliente desistiu', 'Item indisponível', 'Pagamento recusado']) })
      else if (r < 0.08) pushOrder(ms, 'completed', { refunded: true })
      else pushOrder(ms, 'completed', { simulated: day >= -6 && rnd() < 0.14 })
    }
  }
  // Today: a live queue anchored to "now".
  const today: [number, OrderStatus, boolean?][] = [
    [190, 'completed'], [170, 'completed'], [150, 'completed'], [128, 'completed'], [104, 'completed', true], [86, 'completed'],
    [62, 'ready'], [48, 'ready'], [36, 'preparing'], [27, 'preparing'], [19, 'preparing'], [12, 'confirmed'], [7, 'pending'], [3, 'pending', true],
  ]
  for (const [m, status, simulated] of today) pushOrder(nowMs - m * 60_000, status, { simulated })

  /* ---------- Customers (derived from orders + one manual + one duplicate) ---------- */
  const firstOrderAt = new Map<string, string>()
  for (const o of orders) if (o.customerId && !firstOrderAt.has(o.customerId)) firstOrderAt.set(o.customerId, o.createdAt)
  const custList: Customer[] = CUSTOMERS.map((c, i) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    consent: { marketing: c.consent, updatedAt: c.consent === null ? null : at(-20 + i, 11), source: c.consent === null ? null : c.consent ? 'Aceite no checkout da loja' : 'Recusou no balcão' },
    preferredChannel: c.channel,
    stage: c.stage,
    tags: [...c.tags],
    notes:
      c.id === 'cus_ana'
        ? [{ id: 'note_1', at: at(-4, 9), text: pack.customerNotes[0], actorId: 'mbr_juliana' }]
        : c.id === 'cus_felipe'
          ? [{ id: 'note_2', at: at(-15, 13), text: pack.customerNotes[1], actorId: 'mbr_rafael' }]
          : [],
    nextAction:
      c.id === 'cus_felipe'
        ? { text: pack.tasks.felipe, dueAt: at(1, 10) }
        : c.id === 'cus_daniel'
          ? { text: pack.tasks.daniel, dueAt: at(0, 17) }
          : c.id === 'cus_leo'
            ? { text: pack.tasks.leo, dueAt: at(-1, 15) }
            : null,
    source: c.id === 'cus_renata' ? 'manual' : c.id === 'cus_ana_dup' ? 'import' : 'order',
    createdAt: firstOrderAt.get(c.id) ?? at(-2, 10),
    mergedInto: null,
  }))

  /* ---------- Purchases ---------- */
  const ing = new Map(pack.ingredients.map((i) => [i.id, i]))
  const purchases: Purchase[] = pack.purchases.map((p) => {
    const items = p.items
      .filter(([, q]) => q > 0)
      .map(([ingredientId, quantity]) => ({
        ingredientId,
        quantity,
        unitCostCents: ing.get(ingredientId)!.costCents,
        received: p.status === 'received' ? quantity : p.status === 'partial' ? round(quantity * (p.recv ?? 0.5), 2) : 0,
      }))
    const history: Purchase['history'] = [{ at: at(p.day, 10), text: 'Compra criada a partir da lista de reposição', actorId: 'mbr_rafael' }]
    if (['ordered', 'partial', 'received'].includes(p.status)) history.push({ at: at(p.day, 11), text: 'Pedido enviado ao fornecedor', actorId: 'mbr_rafael' })
    if (p.status === 'partial') history.push({ at: at(p.expect, 8), text: 'Recebimento parcial: metade entregue, restante prometido', actorId: 'mbr_tomas' })
    if (p.status === 'received') history.push({ at: at(p.expect, 8), text: 'Recebido e conferido', actorId: 'mbr_rafael' })
    if (p.status === 'canceled') history.push({ at: at(p.day + 1, 9), text: 'Cancelada: fornecedor sem estoque', actorId: 'mbr_rafael' })
    return {
      id: p.id,
      code: `CP-${p.id.slice(4)}`,
      supplierId: p.sup,
      status: p.status,
      items,
      createdAt: at(p.day, 10),
      expectedAt: at(p.expect, 8),
      receivedAt: p.status === 'received' ? at(p.expect, 8) : null,
      notes: p.note ?? '',
      history,
    }
  })

  /* ---------- Stock movements: purchases + daily consumption + losses, tuned to end ratios ---------- */
  const movements: StockMovement[] = []
  let mv = 0
  const consumptionByIngredient = new Map<string, number>()
  const daily = new Map<string, Map<string, number>>()
  for (const o of orders) {
    if (o.status === 'canceled' || o.simulated) continue
    const dayKey = o.createdAt.slice(0, 10)
    for (const it of o.items) {
      const rec = recipeByVariant.get(it.variantId)
      if (!rec) continue
      for (const ri of rec.items) {
        const q = (ri.quantity * it.quantity) / rec.yield
        consumptionByIngredient.set(ri.ingredientId, (consumptionByIngredient.get(ri.ingredientId) ?? 0) + q)
        const m = daily.get(dayKey) ?? new Map<string, number>()
        m.set(ri.ingredientId, (m.get(ri.ingredientId) ?? 0) + q)
        daily.set(dayKey, m)
      }
    }
  }
  const purchaseIn = new Map<string, number>()
  for (const p of purchases)
    for (const it of p.items)
      if (it.received > 0) {
        purchaseIn.set(it.ingredientId, (purchaseIn.get(it.ingredientId) ?? 0) + it.received)
        movements.push({ id: `mov_${++mv}`, ingredientId: it.ingredientId, type: 'entry', quantity: it.received, reason: 'Recebimento de compra', at: p.receivedAt ?? p.expectedAt, actorId: 'mbr_rafael', ref: { kind: 'purchase', id: p.id, label: p.code } })
      }
  for (const [id, q, reason, day] of pack.losses)
    if (q > 0) movements.push({ id: `mov_${++mv}`, ingredientId: id, type: 'loss', quantity: -q, reason, note: 'Registrado no fechamento', at: at(day, 21), actorId: 'mbr_diego' })
  for (const [dayKey, m] of daily)
    for (const [ingredientId, q] of m)
      movements.push({ id: `mov_${++mv}`, ingredientId, type: 'consumption', quantity: -round(q), reason: 'Baixa diária de produção/vendas', at: `${dayKey}T23:30:00.000Z`, actorId: 'mbr_diego', ref: { kind: 'daily', id: dayKey, label: `Fechamento ${dayKey.split('-').reverse().slice(0, 2).join('/')}` } })
  // Count adjustment from the last applied count
  for (const line of pack.count.applied) {
    const diff = round(line.counted - line.expected, 3)
    if (diff !== 0) movements.push({ id: `mov_${++mv}`, ingredientId: line.ingredientId, type: 'adjustment', quantity: diff, reason: 'Reconciliação da contagem física', at: at(-7, 20), actorId: 'mbr_rafael', ref: { kind: 'count', id: 'cnt_01', label: 'Contagem semanal' } })
  }

  const ingredients: Ingredient[] = pack.ingredients.map(({ endRatio: _endRatio, ...i }) => ({ ...i, active: true, createdAt: created, updatedAt: at(-12, 10) }))
  for (const i of pack.ingredients) {
    const net = movements.filter((m) => m.ingredientId === i.id).reduce((a, m) => a + m.quantity, 0)
    const opening = round(Math.max(0, i.minimum * i.endRatio - net), 2)
    movements.push({ id: `mov_${++mv}`, ingredientId: i.id, type: 'entry', quantity: opening, reason: 'Saldo inicial (implantação)', at: at(-31, 8), actorId: 'mbr_marina', ref: { kind: 'import', id: 'imp_stock_0', label: 'Implantação' } })
  }
  movements.sort((a, b) => b.at.localeCompare(a.at))

  /* ---------- Finance ---------- */
  const finance: FinanceEntry[] = []
  let fe = 0
  const orderTotal = (o: Order) => o.items.reduce((a, it) => a + it.unitPriceCents * it.quantity, 0) - o.discountCents
  for (const o of orders) {
    if (o.payment.status === 'pending' || o.status === 'canceled') continue
    finance.push({
      id: `fin_${++fe}`,
      kind: 'receipt',
      description: `Recebimento pedido #${o.number}`,
      amountCents: orderTotal(o),
      status: o.simulated ? 'pending' : 'confirmed',
      source: { type: 'order', id: o.id },
      category: 'Vendas',
      competenceDate: o.createdAt,
      dueDate: null,
      paymentDate: o.payment.paidAt,
      method: o.payment.method,
      simulated: o.simulated,
      history: [{ at: o.createdAt, text: o.simulated ? 'Gerado por pedido de simulação — sem captura real' : 'Pagamento confirmado no pedido', actorId: null }],
    })
    if (o.payment.status === 'refunded')
      finance.push({
        id: `fin_${++fe}`,
        kind: 'refund',
        description: `Estorno pedido #${o.number}`,
        amountCents: orderTotal(o),
        status: 'confirmed',
        source: { type: 'return', id: o.id },
        category: 'Devoluções',
        competenceDate: o.createdAt,
        dueDate: null,
        paymentDate: o.updatedAt,
        method: o.payment.method,
        simulated: false,
        history: [{ at: o.updatedAt, text: 'Estorno registrado pelo gerente', actorId: 'mbr_rafael' }],
      })
  }
  for (const p of purchases) {
    if (p.status === 'draft' || p.status === 'canceled' || p.status === 'planned') continue
    const total = p.items.reduce((a, it) => a + it.unitCostCents * (p.status === 'ordered' ? it.quantity : it.received), 0)
    const supplier = pack.suppliers.find((s) => s.id === p.supplierId)!
    const due = Date.parse(p.expectedAt) + (supplier.leadDays + 14) * 86400_000
    const paid = due < nowMs
    finance.push({
      id: `fin_${++fe}`,
      kind: 'expense',
      description: `${supplier.name} · ${p.code}`,
      amountCents: total,
      status: p.status === 'ordered' ? 'scheduled' : paid ? 'confirmed' : 'pending',
      source: { type: 'purchase', id: p.id },
      category: 'Insumos',
      competenceDate: p.expectedAt,
      dueDate: iso(due),
      paymentDate: paid ? iso(due) : null,
      method: 'boleto',
      simulated: false,
      history: [{ at: p.createdAt, text: 'Lançado a partir da compra', actorId: 'mbr_rafael' }],
    })
  }
  const fixed = pack.fixedExpenses
  for (const [desc, cat, amount, day, status] of fixed)
    finance.push({
      id: `fin_${++fe}`,
      kind: 'expense',
      description: desc,
      amountCents: amount,
      status,
      source: { type: 'manual', id: null },
      category: cat,
      competenceDate: at(day, 9),
      dueDate: at(day, 9),
      paymentDate: status === 'confirmed' ? at(day, 9) : null,
      method: 'transfer',
      simulated: false,
      history: [{ at: at(Math.min(day, -1) - 1, 9), text: 'Lançamento manual', actorId: 'mbr_marina' }],
    })
  finance.push({
    id: `fin_${++fe}`,
    kind: 'receipt',
    description: 'Previsão de vendas da próxima semana',
    amountCents: 1_480_000,
    status: 'forecast',
    source: { type: 'manual', id: null },
    category: 'Vendas',
    competenceDate: at(7, 9),
    dueDate: null,
    paymentDate: null,
    method: null,
    simulated: false,
    history: [{ at: at(-1, 18), text: 'Projeção a partir da média das últimas 4 semanas', actorId: null }],
  })
  finance.sort((a, b) => b.competenceDate.localeCompare(a.competenceDate))

  /* ---------- Cash register ---------- */
  const cashToday = orders.filter((o) => o.createdAt >= at(0, 0) && o.payment.method === 'cash' && o.payment.status === 'paid' && !o.simulated)
  const cashSessions: CashSession[] = [
    {
      id: 'cx_hoje',
      openedAt: at(0, 6, 50),
      closedAt: null,
      openedBy: 'mbr_juliana',
      closedBy: null,
      openingCents: 20000,
      countedCents: null,
      status: 'open',
      movements: [
        ...cashToday.map((o, i) => ({ id: `cxm_${i}`, at: o.createdAt, type: 'sale' as const, amountCents: orderTotal(o), note: `Pedido #${o.number}`, orderId: o.id, actorId: 'mbr_juliana' })),
        { id: 'cxm_w1', at: minsAgo(95), type: 'withdrawal', amountCents: 5000, note: 'Troco para padaria vizinha', actorId: 'mbr_rafael' },
      ],
    },
    { id: 'cx_ontem', openedAt: at(-1, 6, 45), closedAt: at(-1, 20, 10), openedBy: 'mbr_juliana', closedBy: 'mbr_rafael', openingCents: 20000, countedCents: 61240, status: 'closed', movements: [{ id: 'cxm_y1', at: at(-1, 12), type: 'sale', amountCents: 41240, note: 'Vendas em dinheiro do dia', actorId: 'mbr_juliana' }] },
    { id: 'cx_anteontem', openedAt: at(-2, 6, 40), closedAt: at(-2, 20, 5), openedBy: 'mbr_bia', closedBy: 'mbr_rafael', openingCents: 20000, countedCents: 48890, status: 'closed', movements: [{ id: 'cxm_z1', at: at(-2, 12), type: 'sale', amountCents: 29390, note: 'Vendas em dinheiro do dia', actorId: 'mbr_bia' }] },
  ]

  /* ---------- Notifications & audit ---------- */
  const partial = purchases.find((p) => p.status === 'partial')
  const partialSupplier = pack.suppliers.find((s) => s.id === partial?.supplierId)
  const pendingUtility = fixed.at(-1)!
  const notifications: AppNotification[] = [
    ...pack.notifications({ at, minsAgo }),
    { id: 'ntf_2', kind: 'order', severity: 'warning', title: 'Pedido #' + (number - 5) + ' passou de 15 min em preparo', body: 'Considere avisar o cliente ou priorizar na cozinha.', at: minsAgo(14), read: false, href: '/erp/kitchen' },
    ...(partial
      ? [{ id: 'ntf_3', kind: 'purchase' as const, severity: 'info' as const, title: `Recebimento parcial de ${partialSupplier?.name ?? 'fornecedor'}`, body: partial.notes || 'Parte do pedido entregue.', at: at(-2, 8, 20), read: false, href: `/erp/purchases/${partial.id}` }]
      : []),
    { id: 'ntf_5', kind: 'team', severity: 'info', title: 'Convite pendente para Tomás Alves', body: 'Enviado há 3 dias. Você pode reenviar ou revogar.', at: at(-3, 10), read: true, href: '/erp/settings/team' },
    { id: 'ntf_6', kind: 'finance', severity: 'warning', title: `${pendingUtility[0]} vence em 2 dias`, body: `Lançamento pendente de ${(pendingUtility[2] / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`, at: at(-1, 9), read: true, href: '/erp/finance' },
    { id: 'ntf_7', kind: 'crm', severity: 'info', title: '3 clientes sem compra há 21 dias', body: 'Sugestão: campanha de retorno para quem deu consentimento.', at: at(-2, 15), read: true, href: '/erp/crm' },
    { id: 'ntf_9', kind: 'system', severity: 'info', title: 'Importação de clientes concluída com ressalvas', body: '12 aceitos, 2 ignorados por duplicidade, 1 rejeitado.', at: at(-6, 16), read: true, href: '/erp/imports' },
  ]

  const audit: AuditEntry[] = [
    { id: 'aud_1', at: minsAgo(40), actorId: 'mbr_rafael', action: 'Atualizou preço', entity: { type: 'Produto', id: pack.priceChange.productId, label: pack.priceChange.label }, detail: pack.priceChange.detail },
    { id: 'aud_2', at: minsAgo(120), actorId: 'mbr_juliana', action: 'Abriu caixa', entity: { type: 'Caixa', id: 'cx_hoje', label: 'Caixa de hoje' }, detail: 'Fundo de troco R$ 200,00' },
    { id: 'aud_3', at: at(-1, 20, 10), actorId: 'mbr_rafael', action: 'Fechou caixa', entity: { type: 'Caixa', id: 'cx_ontem', label: 'Caixa de ontem' }, detail: 'Diferença de R$ 0,00' },
    ...(partial ? [{ id: 'aud_4', at: at(-2, 8, 20), actorId: 'mbr_tomas', action: 'Registrou recebimento parcial', entity: { type: 'Compra', id: partial.id, label: partial.code }, detail: partial.notes || null }] : []),
    { id: 'aud_5', at: at(-3, 10), actorId: 'mbr_marina', action: 'Convidou pessoa', entity: { type: 'Equipe', id: 'mbr_tomas', label: 'Tomás Alves' }, detail: 'Papel: Estoque' },
    ...(pack.recipeEdit ? [{ id: 'aud_6', at: at(-4, 15), actorId: 'mbr_rafael', action: 'Editou ficha técnica', entity: { type: 'Receita', id: pack.recipeEdit.id, label: pack.recipeEdit.label }, detail: pack.recipeEdit.detail }] : []),
    { id: 'aud_7', at: at(-5, 11), actorId: 'mbr_marina', action: 'Alterou consentimento', entity: { type: 'Cliente', id: 'cus_ana', label: 'Ana Beatriz Moreira' }, detail: 'Marketing: desconhecido → sim (aceite registrado)' },
    { id: 'aud_8', at: at(-6, 16), actorId: 'mbr_marina', action: 'Importou clientes', entity: { type: 'Importação', id: 'imp_2', label: 'clientes-feira.csv' }, detail: '12 aceitos · 2 ignorados · 1 rejeitado' },
    { id: 'aud_9', at: at(-7, 20), actorId: 'mbr_rafael', action: 'Aplicou contagem', entity: { type: 'Contagem', id: 'cnt_01', label: 'Contagem semanal' }, detail: '2 divergências reconciliadas' },
    { id: 'aud_10', at: at(-9, 9), actorId: 'mbr_marina', action: 'Publicou alteração na loja', entity: { type: 'Loja', id: 'store', label: 'Fornalha' }, detail: 'Horário de domingo atualizado' },
    { id: 'aud_11', at: at(-12, 14), actorId: 'mbr_rafael', action: 'Arquivou produto', entity: { type: 'Produto', id: pack.archived.id, label: pack.archived.label }, detail: null },
    { id: 'aud_12', at: at(-14, 10), actorId: 'mbr_marina', action: 'Alterou papel', entity: { type: 'Equipe', id: 'mbr_juliana', label: 'Juliana Prado' }, detail: '+ customers.manage' },
  ]

  const birthdayOffsets = [0, 2, 5, 9, 18, -40]
  custList.forEach((c, i) => {
    const off = birthdayOffsets[i]
    if (off !== undefined) c.birthday = at(off, 12).slice(5, 10)
  })

  const ops = createOpsSeed({ nowMs, at, minsAgo, rnd: mulberry32(20261107), orders, customers: custList, niche: opts.niche })
  notifications.push(...ops.notifications)
  notifications.sort((a, b) => b.at.localeCompare(a.at))

  return {
    ...ops.slice,
    schema: SCHEMA_VERSION,
    seededAt: now.toISOString(),
    seed: { version: SEED_VERSION, profile },
    members: MEMBERS.map((m, i) => ({ ...m, lastActiveAt: m.status === 'invited' ? null : minsAgo(5 + i * 37), invitedAt: m.status === 'invited' ? at(-3, 10) : undefined })),
    currentMemberId: 'mbr_marina',
    categories: pack.categories.map((c) => ({ ...c })),
    products,
    recipes,
    ingredients,
    movements,
    suppliers: pack.suppliers.map((s) => ({ ...s, createdAt: created })),
    purchases,
    counts: [
      {
        id: 'cnt_01',
        name: 'Contagem semanal',
        status: 'applied',
        createdAt: at(-7, 18),
        appliedAt: at(-7, 20),
        actorId: 'mbr_rafael',
        lines: pack.count.applied.map((l) => ({ ...l })),
      },
      {
        id: 'cnt_02',
        name: pack.count.openName,
        status: 'open',
        createdAt: at(0, 7),
        appliedAt: null,
        actorId: 'mbr_tomas',
        lines: pack.count.open.map((id) => ({ ingredientId: id, expected: 0, counted: null, lot: null })),
      },
    ],
    stockRules: [
      { id: 'rul_1', name: 'Repor quando a cobertura cair abaixo de 3 dias', kind: 'reorder', ingredientId: null, coverageDays: 3, active: true, lastTriggeredAt: at(-1, 6) },
      { id: 'rul_2', name: pack.stockRules.alert[0], kind: 'alert', ingredientId: pack.stockRules.alert[1], coverageDays: 5, active: true, lastTriggeredAt: minsAgo(300) },
      { id: 'rul_3', name: pack.stockRules.forecast[0], kind: 'forecast', ingredientId: pack.stockRules.forecast[1], coverageDays: 2, active: true, lastTriggeredAt: at(-6, 18) },
      { id: 'rul_4', name: pack.stockRules.packaging[0], kind: 'alert', ingredientId: pack.stockRules.packaging[1], coverageDays: 7, active: false, lastTriggeredAt: null },
    ],
    stockHistory: [
      { id: 'sth_1', fileName: 'planilha-estoque-agosto.csv', period: 'Agosto', rows: 412, status: 'applied', at: at(-40, 10) },
      { id: 'sth_2', fileName: 'planilha-estoque-setembro.csv', period: 'Setembro', rows: 398, status: 'partial', at: at(-35, 10) },
      { id: 'sth_3', fileName: 'export-antigo.xls', period: '—', rows: 0, status: 'rejected', at: at(-34, 9) },
    ],
    production: pack.production.map(({ scheduled, started, finished, ...b }, i) => ({
      ...b,
      id: `prod_${i + 1}`,
      code: `LT-${scheduled[0] > 0 ? '0711' : '0611'}-${String(i + 1).padStart(2, '0')}`,
      scheduledFor: at(...scheduled),
      startedAt: typeof started === 'number' ? minsAgo(started) : started ? at(...started) : null,
      finishedAt: finished ? at(...finished) : null,
    })),
    orders: orders.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
    returns: [
      { id: 'ret_1', code: 'DV-031', orderId: orders.find((o) => o.payment.status === 'refunded')?.id ?? 'ord_1001', reason: 'Produto chegou frio', amountCents: 3690, status: 'refunded', restock: false, createdAt: at(-8, 14), resolvedAt: at(-8, 15), note: 'Estorno integral via Pix.' },
      { id: 'ret_2', code: 'DV-032', orderId: orders.filter((o) => o.status === 'completed' && !o.simulated).at(-20)?.id ?? 'ord_1002', reason: 'Item faltando no pedido', amountCents: 900, status: 'approved', restock: false, createdAt: at(-2, 12), resolvedAt: null, note: '' },
      { id: 'ret_3', code: 'DV-033', orderId: orders.filter((o) => o.status === 'completed' && !o.simulated).at(-8)?.id ?? 'ord_1003', reason: 'Cliente pediu troca de sabor', amountCents: 1200, status: 'requested', restock: false, createdAt: minsAgo(80), resolvedAt: null, note: '' },
      { id: 'ret_4', code: 'DV-030', orderId: orders.filter((o) => o.status === 'completed' && !o.simulated).at(-40)?.id ?? 'ord_1004', reason: 'Embalagem violada', amountCents: 6490, status: 'rejected', restock: false, createdAt: at(-15, 18), resolvedAt: at(-15, 19), note: 'Sem evidência; cliente recebeu cupom de cortesia.' },
    ],
    cashSessions,
    customers: custList,
    goals: [
      { id: 'goal_month', name: 'Faturamento do mês', metric: 'revenue', scope: { kind: 'company' }, period: 'month', target: 2_400_000, archived: false, createdAt: at(-20, 9), createdBy: 'mbr_marina' },
      { id: 'goal_week', name: 'Vendas da semana', metric: 'sales', scope: { kind: 'company' }, period: 'week', target: 120, archived: false, createdAt: at(-20, 9), createdBy: 'mbr_marina' },
      { id: 'goal_ticket', name: 'Ticket médio', metric: 'avg_ticket', scope: { kind: 'company' }, period: 'month', target: 4_800, archived: false, createdAt: at(-20, 9), createdBy: 'mbr_marina' },
    ],
    crmTasks: [
      { id: 'tsk_1', customerId: 'cus_daniel', title: pack.tasks.daniel, dueAt: at(0, 17), done: false, assigneeId: 'mbr_juliana' },
      { id: 'tsk_2', customerId: 'cus_felipe', title: pack.tasks.felipe, dueAt: at(1, 10), done: false, assigneeId: 'mbr_rafael' },
      { id: 'tsk_3', customerId: 'cus_leo', title: pack.tasks.leo, dueAt: at(-1, 15), done: false, assigneeId: 'mbr_juliana' },
      { id: 'tsk_4', customerId: 'cus_paulo', title: pack.tasks.paulo, dueAt: at(-3, 11), done: true, assigneeId: 'mbr_marina' },
      { id: 'tsk_5', customerId: null, title: 'Revisar lista de clientes sem consentimento registrado', dueAt: at(2, 9), done: false, assigneeId: 'mbr_marina' },
    ],
    campaigns: [
      { id: 'cmp_1', name: pack.campaigns[0][0], objective: pack.campaigns[0][1], channel: 'whatsapp', status: 'running', startAt: at(-6, 15), endAt: at(8, 18), audience: pack.campaigns[0][2], audienceSize: 6, planned: { reach: 6, budgetCents: 0, orders: 10 }, actual: { reach: 6, orders: 4, revenueCents: 7840 } },
      { id: 'cmp_2', name: pack.campaigns[1][0], objective: pack.campaigns[1][1], channel: 'instagram', status: 'scheduled', startAt: at(2, 9), endAt: at(2, 14), audience: pack.campaigns[1][2], audienceSize: 4, planned: { reach: 900, budgetCents: 15000, orders: 18 }, actual: null },
      { id: 'cmp_3', name: pack.campaigns[2][0], objective: pack.campaigns[2][1], channel: 'balcao', status: 'finished', startAt: at(-40, 7), endAt: at(-20, 11), audience: pack.campaigns[2][2], audienceSize: 0, planned: { reach: 300, budgetCents: 8000, orders: 60 }, actual: { reach: 260, orders: 41, revenueCents: 45100 } },
      { id: 'cmp_4', name: pack.campaigns[3][0], objective: pack.campaigns[3][1], channel: 'email', status: 'draft', startAt: at(20, 9), endAt: at(45, 18), audience: pack.campaigns[3][2], audienceSize: 5, planned: { reach: 5, budgetCents: 0, orders: 8 }, actual: null },
      { id: 'cmp_5', name: pack.campaigns[4][0], objective: pack.campaigns[4][1], channel: 'loja', status: 'paused', startAt: at(-14, 8), endAt: at(14, 20), audience: pack.campaigns[4][2], audienceSize: 0, planned: { reach: 1200, budgetCents: 0, orders: 30 }, actual: { reach: 410, orders: 9, revenueCents: 18260 } },
    ],
    automations: [
      { id: 'aut_1', name: 'Lista de reposição diária', description: 'Gera a lista de compras sugerida com base no limite mínimo.', trigger: 'Todo dia às 6h', action: 'Criar rascunho de compra por fornecedor', status: 'active', schedule: '06:00', lastRunAt: at(0, 6), runs: [{ id: 'r1', at: at(0, 6), result: 'success', note: '1 rascunho criado (Atacadão)' }, { id: 'r2', at: at(-1, 6), result: 'success', note: '1 rascunho criado (Grãos da Serra)' }, { id: 'r3', at: at(-2, 6), result: 'skipped', note: 'Nada abaixo do mínimo' }] },
      { id: 'aut_2', name: 'Aviso de pedido pronto', description: 'Avisa o cliente que o pedido está pronto para retirada.', trigger: 'Pedido muda para Pronto', action: 'Notificação no display e na loja', status: 'active', schedule: null, lastRunAt: minsAgo(48), runs: [{ id: 'r1', at: minsAgo(48), result: 'success', note: 'Display atualizado' }, { id: 'r2', at: minsAgo(62), result: 'success', note: 'Display atualizado' }] },
      { id: 'aut_3', name: 'Cliente sumido há 21 dias', description: 'Cria tarefa de retorno para clientes sem compra recente.', trigger: 'Semanal, segunda 9h', action: 'Criar tarefa no CRM (sem enviar mensagem)', status: 'active', schedule: 'seg 09:00', lastRunAt: at(-4, 9), runs: [{ id: 'r1', at: at(-4, 9), result: 'success', note: '3 tarefas criadas' }] },
      { id: 'aut_4', name: 'Fechamento de caixa', description: 'Lembra de fechar o caixa e registra divergências.', trigger: 'Todo dia às 20h', action: 'Notificar gerente', status: 'paused', schedule: '20:00', lastRunAt: at(-10, 20), runs: [{ id: 'r1', at: at(-10, 20), result: 'success', note: 'Lembrete enviado' }] },
      { id: 'aut_5', name: 'Sincronizar cardápio da loja', description: 'Publica disponibilidade dos produtos na loja online.', trigger: 'Quando um produto muda de disponibilidade', action: 'Atualizar prévia da loja (não publica)', status: 'error', schedule: null, lastRunAt: at(-1, 14), runs: [{ id: 'r1', at: at(-1, 14), result: 'failed', note: `Produto sem foto obrigatória: ${pack.draftProductName}` }, { id: 'r2', at: at(-2, 10), result: 'success', note: '2 produtos atualizados' }] },
    ],
    finance,
    combos: seedCombos(products),
    notifications,
    audit,
    imports: [
      { id: 'imp_1', entity: 'products', fileName: 'cardapio-inicial.csv', status: 'completed', accepted: 24, skipped: 0, rejected: 0, at: at(-60, 10), actorId: 'mbr_marina' },
      { id: 'imp_2', entity: 'customers', fileName: 'clientes-feira.csv', status: 'partial', accepted: 12, skipped: 2, rejected: 1, at: at(-6, 16), actorId: 'mbr_marina' },
      { id: 'imp_3', entity: 'stock_history', fileName: 'planilha-estoque-setembro.csv', status: 'partial', accepted: 380, skipped: 12, rejected: 6, at: at(-35, 10), actorId: 'mbr_rafael' },
      { id: 'imp_4', entity: 'ingredients', fileName: 'insumos-v2.csv', status: 'failed', accepted: 0, skipped: 0, rejected: 31, at: at(-50, 11), actorId: 'mbr_rafael' },
    ],
    store: {
      phone: '(11) 3456-7890',
      whatsapp: '(11) 98000-1234',
      addresses: [
        { id: 'adr_1', label: 'Loja Vila Mariana', line: 'Rua Domingos de Morais, 1200 — Vila Mariana, São Paulo/SP', pickup: true, primary: true },
        { id: 'adr_2', label: 'Ponto de retirada Paraíso', line: 'Rua Tutóia, 88 — Paraíso, São Paulo/SP', pickup: true, primary: false },
      ],
      hours: [
        { day: 0, open: '08:00', close: '14:00', closed: false },
        { day: 1, open: '06:30', close: '19:00', closed: false },
        { day: 2, open: '06:30', close: '19:00', closed: false },
        { day: 3, open: '06:30', close: '19:00', closed: false },
        { day: 4, open: '06:30', close: '19:00', closed: false },
        { day: 5, open: '06:30', close: '20:00', closed: false },
        { day: 6, open: '07:00', close: '16:00', closed: false },
      ],
      pickupEnabled: true,
      pickupInstructions: 'Retire no balcão lateral, informe o número do pedido.',
      deliveryEnabled: false,
      prepTimeMinutes: 20,
      acceptingOrders: true,
      history: [
        { id: 'sh_1', at: at(-9, 9), text: 'Horário de domingo alterado para 08:00–14:00', actorId: 'mbr_marina' },
        { id: 'sh_2', at: at(-20, 11), text: 'Ponto de retirada Paraíso adicionado', actorId: 'mbr_marina' },
        { id: 'sh_3', at: at(-45, 10), text: 'Loja criada no onboarding', actorId: 'mbr_marina' },
      ],
    },
    settings: {
      simpleMode: false,
      modulesOff: [],
      defaults: { paymentMethod: 'pix', fulfillment: 'pickup', autoPrintComanda: false, requireCashSession: true, lowStockNotifications: true, kitchenAlertMinutes: 15 },
      fiscal: { legalName: pack.legalName, document: '12.345.678/0001-90', stateRegistration: 'Isento (demonstração)' },
    },
    dashboard: {
      kpis: ['sales_confirmed', 'orders_count', 'avg_ticket', 'stock_critical'],
      chart: 'sales',
      period: '7d',
      compare: true,
      includeSimulations: false,
      sections: { queue: true, stock: true, top_products: true, channels: true, activity: true, finance: true, insights: true },
      customizedAt: null,
    },
    notificationPrefs: {
      channels: {
        stock: { inApp: true, email: true, push: false },
        order: { inApp: true, email: false, push: true },
        purchase: { inApp: true, email: true, push: false },
        team: { inApp: true, email: true, push: false },
        system: { inApp: true, email: false, push: false },
        finance: { inApp: true, email: true, push: false },
        crm: { inApp: true, email: false, push: false },
        production: { inApp: true, email: false, push: false },
        ...NEW_NOTIFICATION_CHANNELS,
      },
      digest: 'daily',
      quietHours: { enabled: true, from: '21:00', to: '06:00' },
    },
    ui: { pinned: ['nav-orders-new', 'nav-kitchen'], collapsedGroups: ['admin'], sidebarCollapsed: false, recent: [] },
  }
}

export { productIdsWithRecipe }
function productIdsWithRecipe(state: Pick<ErpState, 'recipes'>) {
  return new Set(state.recipes.map((r) => r.productId))
}
