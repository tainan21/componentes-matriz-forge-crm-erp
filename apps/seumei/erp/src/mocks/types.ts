/**
 * Mock graph for the SeuMei ERP visual lab.
 * Every screen reads from ONE local repository (see store.tsx). Entities reference each
 * other by stable ids; KPIs, charts, lists and details are derived from the same data.
 * Nothing here is a real business rule — see docs/MOCK-DATA-CATALOG.md.
 */

export type ID = string
export type ISODate = string
export type Cents = number

/* ---------- People ---------- */

export type RoleId = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'stock' | 'attendant'
export type Capability =
  | 'workspace.read'
  | 'catalog.manage'
  | 'orders.manage'
  | 'stock.manage'
  | 'purchases.manage'
  | 'customers.manage'
  | 'finance.read'
  | 'finance.manage'
  | 'store.manage'
  | 'team.manage'
  | 'settings.manage'
  | 'agenda.manage'
  | 'delivery.manage'
  | 'dining.manage'
  | 'devices.manage'

export interface Member {
  id: ID
  name: string
  email: string
  role: RoleId
  status: 'active' | 'invited' | 'suspended'
  lastActiveAt: ISODate | null
  invitedAt?: ISODate
  /** Explicit grants on top of the role (shown separately in the UI). */
  extraCapabilities: Capability[]
}

/* ---------- Catalog ---------- */

export type Channel = 'counter' | 'online' | 'phone' | 'delivery'

export interface Category {
  id: ID
  name: string
  color: 1 | 2 | 3 | 4 | 5
}

export interface Variant {
  id: ID
  name: string
  priceCents: Cents
  sku: string
  /** `null` = stock not tracked for this variant (prepared items). */
  stock: number | null
  available: boolean
}

export interface Product {
  id: ID
  name: string
  description: string
  categoryId: ID
  status: 'active' | 'draft' | 'archived'
  type: 'prepared' | 'resale' | 'combo'
  channels: ('counter' | 'online')[]
  variants: Variant[]
  tags: string[]
  /** Shown first in the POS. */
  favorite: boolean
  prepMinutes: number
  image: string | null
  revision: number
  createdAt: ISODate
  updatedAt: ISODate
  /** Add-ons / choices sold with the product (store and POS). Missing = none. */
  optionGroups?: ProductOptionGroup[]
}

/** Same shape as the storefront OptionGroup, so the adapter is a straight copy. */
export interface ProductOptionGroup {
  id: ID
  label: string
  /** min 1 = required. max 1 = single choice. */
  min: number
  max: number
  options: { id: ID; label: string; priceCents: Cents }[]
}

/**
 * Combo as its own entity (not a product type): fixed components plus optional choice slots,
 * with its own price. `legacyProductId` links a pre-existing Product(type 'combo'), which keeps
 * selling exactly as before; the entity only adds the composition (cost, saving, store slots).
 */
export interface ComboDefinition {
  id: ID
  name: string
  description: string
  priceCents: Cents
  components: { variantId: ID; quantity: number }[]
  slots: { id: ID; label: string; choices: { variantId: ID; extraCents: Cents }[] }[]
  channels: ('counter' | 'online')[]
  status: 'active' | 'draft' | 'archived'
  legacyProductId: ID | null
  image: string | null
  createdAt: ISODate
  updatedAt: ISODate
}

export interface RecipeItem {
  ingredientId: ID
  quantity: number
}

export interface Recipe {
  id: ID
  productId: ID
  variantId: ID
  items: RecipeItem[]
  /** Portions produced by the listed quantities. */
  yield: number
  revision: number
  updatedAt: ISODate
}

/* ---------- Supply ---------- */

export type Unit = 'kg' | 'g' | 'L' | 'ml' | 'un'

export interface Ingredient {
  id: ID
  name: string
  code: string | null
  unit: Unit
  minimum: number
  costCents: Cents
  supplierId: ID | null
  group: string
  active: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export type MovementType = 'entry' | 'exit' | 'loss' | 'adjustment' | 'consumption'

export interface StockMovement {
  id: ID
  ingredientId: ID
  type: MovementType
  /** Signed quantity in the ingredient unit. */
  quantity: number
  reason: string
  note?: string
  at: ISODate
  actorId: ID
  ref?: { kind: 'purchase' | 'count' | 'production' | 'import' | 'daily' | 'transfer'; id: ID; label: string }
}

export interface Supplier {
  id: ID
  name: string
  contactName: string
  phone: string
  email: string
  document: string
  categories: string[]
  leadDays: number
  paymentTerms: string
  notes: string
  active: boolean
  createdAt: ISODate
}

export type PurchaseStatus = 'draft' | 'planned' | 'ordered' | 'partial' | 'received' | 'canceled'

export interface PurchaseItem {
  ingredientId: ID
  quantity: number
  unitCostCents: Cents
  received: number
}

export interface Purchase {
  id: ID
  code: string
  supplierId: ID
  status: PurchaseStatus
  items: PurchaseItem[]
  createdAt: ISODate
  expectedAt: ISODate
  receivedAt: ISODate | null
  notes: string
  history: { at: ISODate; text: string; actorId: ID }[]
}

export interface CountSession {
  id: ID
  name: string
  status: 'open' | 'reviewing' | 'applied'
  createdAt: ISODate
  appliedAt: ISODate | null
  actorId: ID
  lines: { ingredientId: ID; expected: number; counted: number | null; lot: string | null }[]
}

export interface StockRule {
  id: ID
  name: string
  kind: 'reorder' | 'alert' | 'forecast'
  ingredientId: ID | null
  /** Days of coverage that trigger the rule. */
  coverageDays: number
  active: boolean
  lastTriggeredAt: ISODate | null
}

export interface StockHistoryImport {
  id: ID
  fileName: string
  period: string
  rows: number
  status: 'applied' | 'rejected' | 'partial'
  at: ISODate
}

export interface ProductionBatch {
  id: ID
  code: string
  productId: ID
  variantId: ID
  quantity: number
  status: 'planned' | 'in_progress' | 'done' | 'canceled'
  stage: 'prep' | 'cooking' | 'finishing' | 'done'
  assigneeId: ID
  scheduledFor: ISODate
  startedAt: ISODate | null
  finishedAt: ISODate | null
  notes: string
}

/* ---------- Sales ---------- */

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'canceled'
export type PaymentMethod = 'pix' | 'card' | 'cash' | 'voucher'
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed'

export interface OrderItem {
  productId: ID
  variantId: ID
  quantity: number
  unitPriceCents: Cents
  notes?: string
}

export interface Order {
  id: ID
  number: number
  channel: Channel
  fulfillment: 'pickup' | 'dine_in' | 'delivery'
  status: OrderStatus
  payment: { method: PaymentMethod; status: PaymentStatus; paidAt: ISODate | null }
  customerId: ID | null
  customerName: string | null
  items: OrderItem[]
  discountCents: Cents
  /** Demo/simulated order: never counted as confirmed revenue. */
  simulated: boolean
  notes: string
  priority: boolean
  createdAt: ISODate
  updatedAt: ISODate
  readyAt: ISODate | null
  calledAt: ISODate | null
  completedAt: ISODate | null
  canceledReason: string | null
  timeline: { at: ISODate; text: string; actorId: ID | null; tone?: 'success' | 'warning' | 'danger' | 'info' }[]
}

export interface ReturnRequest {
  id: ID
  code: string
  orderId: ID
  reason: string
  amountCents: Cents
  status: 'requested' | 'approved' | 'refunded' | 'rejected'
  restock: boolean
  createdAt: ISODate
  resolvedAt: ISODate | null
  note: string
}

export interface CashMovement {
  id: ID
  at: ISODate
  type: 'sale' | 'withdrawal' | 'deposit' | 'refund'
  amountCents: Cents
  note: string
  orderId?: ID
  actorId: ID
}

export interface CashSession {
  id: ID
  openedAt: ISODate
  closedAt: ISODate | null
  openedBy: ID
  closedBy: ID | null
  openingCents: Cents
  countedCents: Cents | null
  status: 'open' | 'closed'
  movements: CashMovement[]
}

/* ---------- Relationship ---------- */

export type CustomerStage = 'new' | 'active' | 'loyal' | 'at_risk' | 'inactive'

export interface Customer {
  id: ID
  name: string
  phone: string | null
  email: string | null
  /** true/false only when explicitly recorded. `null` = unknown — never inferred. */
  consent: { marketing: boolean | null; updatedAt: ISODate | null; source: string | null }
  preferredChannel: 'whatsapp' | 'email' | 'phone' | 'none'
  stage: CustomerStage
  tags: string[]
  notes: { id: ID; at: ISODate; text: string; actorId: ID }[]
  nextAction: { text: string; dueAt: ISODate } | null
  source: 'order' | 'manual' | 'import'
  createdAt: ISODate
  mergedInto: ID | null
  /** "MM-DD". Year is never asked. */
  birthday?: string | null
  /** Pessoa física (default) or jurídica (B2B customer, groups contacts and deals in the CRM). */
  kind?: 'pf' | 'pj'
  /** Values for the company's CRM custom fields, keyed by `CrmCustomField.id`. */
  customFields?: Record<string, string>
}

export interface CrmCustomField {
  id: ID
  label: string
}

export interface CrmTask {
  id: ID
  customerId: ID | null
  title: string
  dueAt: ISODate
  done: boolean
  assigneeId: ID
}

export interface Campaign {
  id: ID
  name: string
  objective: string
  channel: 'whatsapp' | 'email' | 'instagram' | 'loja' | 'balcao'
  status: 'draft' | 'scheduled' | 'running' | 'finished' | 'paused'
  startAt: ISODate
  endAt: ISODate
  audience: string
  /** Only customers with explicit consent are counted. */
  audienceSize: number
  planned: { reach: number; budgetCents: Cents; orders: number }
  actual: { reach: number; orders: number; revenueCents: Cents } | null
}

export interface Automation {
  id: ID
  name: string
  description: string
  trigger: string
  action: string
  status: 'active' | 'paused' | 'error'
  schedule: string | null
  lastRunAt: ISODate | null
  runs: { id: ID; at: ISODate; result: 'success' | 'skipped' | 'failed'; note: string }[]
}

/* ---------- Finance ---------- */

export type FinanceKind = 'receipt' | 'refund' | 'expense' | 'other_income'
export type FinanceStatus = 'confirmed' | 'pending' | 'scheduled' | 'forecast' | 'canceled'

export interface FinanceEntry {
  id: ID
  kind: FinanceKind
  description: string
  amountCents: Cents
  status: FinanceStatus
  source: { type: 'order' | 'purchase' | 'return' | 'manual' | 'cash' | 'appointment'; id: ID | null }
  category: string
  /** Optional explicit cost center; when missing it is derived (`domain/finance/ledger`). */
  costCenter?: string | null
  competenceDate: ISODate
  dueDate: ISODate | null
  paymentDate: ISODate | null
  method: PaymentMethod | 'transfer' | 'boleto' | null
  simulated: boolean
  history: { at: ISODate; text: string; actorId: ID | null }[]
}

/* ---------- System ---------- */

export interface AppNotification {
  id: ID
  kind: 'stock' | 'order' | 'purchase' | 'team' | 'system' | 'finance' | 'crm' | 'production' | 'agenda' | 'delivery' | 'integrations'
  severity: 'info' | 'warning' | 'critical' | 'success'
  title: string
  body: string
  at: ISODate
  read: boolean
  href: string | null
}

export interface AuditEntry {
  id: ID
  at: ISODate
  actorId: ID
  action: string
  entity: { type: string; id: ID; label: string }
  detail: string | null
}

export interface ImportJob {
  id: ID
  entity: 'products' | 'customers' | 'stock_history' | 'ingredients'
  fileName: string
  status: 'completed' | 'partial' | 'failed' | 'running'
  accepted: number
  skipped: number
  rejected: number
  at: ISODate
  actorId: ID
}

export interface StoreSettings {
  phone: string
  whatsapp: string
  addresses: { id: ID; label: string; line: string; pickup: boolean; primary: boolean }[]
  hours: { day: number; open: string; close: string; closed: boolean }[]
  pickupEnabled: boolean
  pickupInstructions: string
  deliveryEnabled: boolean
  prepTimeMinutes: number
  acceptingOrders: boolean
  history: { id: ID; at: ISODate; text: string; actorId: ID }[]
}

export interface CompanySettings {
  /** Custom fields shown on every customer in the CRM. Missing = none. */
  crmCustomFields?: CrmCustomField[]
  simpleMode: boolean
  modulesOff: string[]
  /** Opt-in modules turned on (registry `optIn`). Missing = none. */
  modulesOn?: string[]
  /** Demo add-on contracting ("Simular contratação"). Missing = none. */
  addons?: string[]
  defaults: {
    paymentMethod: PaymentMethod
    fulfillment: Order['fulfillment']
    autoPrintComanda: boolean
    requireCashSession: boolean
    lowStockNotifications: boolean
    kitchenAlertMinutes: number
  }
  fiscal: { legalName: string; document: string; stateRegistration: string }
}

export type MetricId =
  | 'sales_confirmed'
  | 'orders_count'
  | 'avg_ticket'
  | 'margin_estimated'
  | 'products_active'
  | 'stock_critical'
  | 'purchases_pending'
  | 'customers_new'
  | 'receipts_confirmed'
  | 'expenses_confirmed'
  | 'cancel_rate'
  | 'in_kitchen'

export type DashboardSection = 'queue' | 'stock' | 'top_products' | 'channels' | 'activity' | 'finance' | 'insights'
export type DashboardPeriod = 'today' | '7d' | '30d'
export type ChartMetric = 'sales' | 'orders' | 'ticket'

export interface DashboardPrefs {
  kpis: [MetricId, MetricId, MetricId, MetricId]
  chart: ChartMetric
  period: DashboardPeriod
  compare: boolean
  includeSimulations: boolean
  sections: Record<DashboardSection, boolean>
  customizedAt: ISODate | null
}

export interface NotificationPrefs {
  channels: Record<AppNotification['kind'], { inApp: boolean; email: boolean; push: boolean }>
  digest: 'off' | 'daily' | 'weekly'
  quietHours: { enabled: boolean; from: string; to: string }
}

export interface UiPrefs {
  /** Legacy company-wide pins: read-only fallback for members without `nav[memberId]`. */
  pinned: string[]
  /** Legacy company-wide collapsed groups: same fallback as `pinned`. */
  collapsedGroups: string[]
  /** Legacy, unused since the SidebarDock (kept so saved state still parses). */
  sidebarCollapsed: boolean
  /** Personal menu organization (pins, collapsed and custom groups) by member id. */
  nav?: Record<string, import('@/domain/navigation/prefs').NavPrefs>
  recent: { href: string; label: string; at: ISODate }[]
  /** Personal shell look (topbar, menu, cards…) by member id. Missing = defaults. */
  shell?: Record<string, import('@/domain/theme/shell').ShellLook>
  /** Smart chrome behavior (pinned/smart panels, apps menu side) by member id. Missing = defaults. */
  chrome?: Record<string, import('@/domain/theme/shell').ChromePrefs>
  /**
   * Design-system grammar. `company` is the default for everyone; `personal` overrides by member id.
   * Missing = Balcão. Read tolerantly (normalizeGrammar), so no migration is needed.
   */
  grammar?: { company?: string; personal?: Record<string, string> }
  /** CRM experience chosen by each member. Missing = default of the member's role. */
  crmExperience?: Record<string, import('@/domain/crm/experience').CrmExperience>
}

/* ---------- Services & agenda ---------- */

export interface ServiceOffering {
  id: ID
  name: string
  description: string
  durationMin: number
  /** Interval kept free after the service (cleaning, travel). */
  bufferMin: number
  priceCents: Cents
  professionalIds: ID[]
  active: boolean
}

export interface Professional {
  id: ID
  name: string
  specialty: string
  status: 'active' | 'away'
  /** Local hours "HH:MM". */
  workStart: string
  workEnd: string
}

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'in_service' | 'completed' | 'no_show' | 'canceled'

export interface Appointment {
  id: ID
  code: string
  customerId: ID | null
  customerName: string
  serviceId: ID
  professionalId: ID
  startAt: ISODate
  endAt: ISODate
  status: AppointmentStatus
  /** Completing a service does not mean it was paid. */
  paymentStatus: 'pending' | 'paid'
  priceCents: Cents
  notes: string
  reason: string | null
  history: { at: ISODate; text: string; actorId: ID | null; tone?: 'success' | 'warning' | 'danger' | 'info' }[]
  /** Where it came from. Missing = staff (older saves). */
  source?: 'staff' | 'online'
  customerPhone?: string | null
}

/* ---------- Delivery ---------- */

export type DeliveryStatus = 'awaiting_pick' | 'ready' | 'assigned' | 'en_route' | 'delivered' | 'failed' | 'canceled'

export interface DeliveryZone {
  id: ID
  name: string
  neighborhoods: string[]
  feeCents: Cents
  etaMin: number
  active: boolean
}

export interface Courier {
  id: ID
  name: string
  phone: string
  vehicle: 'moto' | 'bike' | 'car'
  status: 'available' | 'busy' | 'off'
  /** Partner app courier (demo label only — no real integration). */
  partner: boolean
}

export interface Delivery {
  id: ID
  orderId: ID
  address: { street: string; neighborhood: string; reference: string }
  zoneId: ID | null
  /** Kept separate from the order items total. */
  feeCents: Cents
  courierId: ID | null
  status: DeliveryStatus
  failReason: string | null
  createdAt: ISODate
  timeline: { at: ISODate; text: string; actorId: ID | null; tone?: 'success' | 'warning' | 'danger' | 'info' }[]
}

/* ---------- Dining room ---------- */

export type TableStatus = 'free' | 'occupied' | 'reserved' | 'cleaning'

export interface DiningTable {
  id: ID
  label: string
  seats: number
  area: string
  status: TableStatus
  since: ISODate | null
  partyName: string | null
}

export type ReservationStatus = 'booked' | 'confirmed' | 'seated' | 'no_show' | 'canceled'

export interface Reservation {
  id: ID
  customerName: string
  phone: string
  partySize: number
  at: ISODate
  durationMin: number
  tableId: ID | null
  status: ReservationStatus
  notes: string
  history: { at: ISODate; text: string; actorId: ID | null }[]
}

export interface WaitlistEntry {
  id: ID
  name: string
  phone: string
  partySize: number
  joinedAt: ISODate
  status: 'waiting' | 'called' | 'seated' | 'left'
  calledAt: ISODate | null
  tableId: ID | null
}

/* ---------- Locations & transfers ---------- */

export interface StockLocation {
  id: ID
  name: string
  kind: 'store' | 'warehouse' | 'kitchen'
  address: string
  /** The main location holds whatever was not transferred elsewhere. */
  main: boolean
  active: boolean
}

export type TransferStatus = 'draft' | 'sent' | 'received' | 'canceled'

export interface Transfer {
  id: ID
  code: string
  fromId: ID
  toId: ID
  items: { ingredientId: ID; quantity: number; received: number | null }[]
  status: TransferStatus
  createdAt: ISODate
  sentAt: ISODate | null
  receivedAt: ISODate | null
  notes: string
  history: { at: ISODate; text: string; actorId: ID | null; tone?: 'success' | 'warning' | 'danger' | 'info' }[]
}

/* ---------- Devices & integrations (all simulated) ---------- */

export type DeviceKind = 'printer' | 'kitchen_display' | 'pickup_display' | 'scanner' | 'scale' | 'card_terminal'

export interface Device {
  id: ID
  name: string
  kind: DeviceKind
  station: string
  locationId: ID | null
  status: 'online' | 'offline' | 'not_configured'
  lastSeenAt: ISODate | null
  lastTest: { at: ISODate; ok: boolean; note: string } | null
}

export type IntegrationId = 'whatsapp' | 'payments' | 'fiscal' | 'marketplace' | 'accounting' | 'crm_app'

/**
 * Legacy demo connections (pre-unification). Read only by `unifyLegacyIntegrations` on load; every
 * surface reads `connectedApps` through `connectorStatus`. Kept so older saved states still parse.
 */
export interface IntegrationState {
  id: IntegrationId
  status: 'not_connected' | 'demo' | 'coming_soon'
  connectedAt: ISODate | null
  logs: { at: ISODate; text: string; tone: 'success' | 'warning' | 'danger' | 'info' }[]
}

export interface OperationsSettings {
  appointmentBufferMin: number
  allowDoubleBooking: boolean
  reservationDurationMin: number
  deliveryMinOrderCents: Cents
}

/** Public booking link. Missing in older saved states → DEFAULT_BOOKING. */
export interface BookingSettings {
  enabled: boolean
  minNoticeMin: number
  maxDaysAhead: number
  slotStepMin: number
  hiddenServiceIds: ID[]
  welcome: string
  /** Online bookings enter as "confirmado" instead of "agendado". */
  autoConfirm: boolean
}

export type GoalMetric = 'revenue' | 'sales' | 'avg_ticket' | 'appointments'

export interface Goal {
  id: ID
  name: string
  metric: GoalMetric
  scope: { kind: 'company' } | { kind: 'member'; id: ID } | { kind: 'professional'; id: ID }
  period: 'month' | 'week'
  /** Cents for money metrics, units for counts. */
  target: number
  archived: boolean
  createdAt: ISODate
  createdBy: ID
}

export type ChecklistPhase = 'open' | 'run' | 'close'

export interface ChecklistCustomItem {
  id: ID
  phase: ChecklistPhase
  label: string
}

/** One record per local day: who checked each manual item and who signed off each phase. */
export interface ChecklistDay {
  day: string
  checks: Record<string, { at: ISODate; by: ID }>
  signOffs: { phase: ChecklistPhase; at: ISODate; by: ID; pending: number; note: string }[]
}

export interface SeedMeta {
  version: number
  profile: import('@/domain/experience/seed-profile').SeedProfile
}

export interface ErpState {
  schema: number
  seededAt: ISODate
  /** Which demo pack produced the example data. Missing = legacy single café seed. */
  seed?: SeedMeta
  /** `${version}:${profile}` the person chose to keep despite a newer demo pack. */
  seedNoticeDismissed?: string
  members: Member[]
  currentMemberId: ID
  categories: Category[]
  products: Product[]
  /** Combo entities. Missing = none defined yet (legacy combo products still sell). */
  combos?: ComboDefinition[]
  /** Gestão de pessoas (opt-in module). Missing = demonstrative defaults by role. */
  people?: import('@/domain/people/payroll').PeopleData
  /** Loyalty program rule. Missing = DEFAULT_LOYALTY (off). */
  loyalty?: import('@/domain/relationship/loyalty').LoyaltyProgram
  /** Activated integrations, shown as apps under Integrações. Missing = none. The ONLY installation registry. */
  connectedApps?: import('@/domain/apps/connected').ConnectedApp[]
  /** Set once the legacy `integrations` demo records were folded into `connectedApps` (see mocks/upgrade). */
  integrationsUnifiedAt?: ISODate
  /** Assistente SeuMei conversations, per member. Missing = none. */
  aiConversations?: Record<ID, import('@/domain/ai/contracts').AiConversation[]>
  recipes: Recipe[]
  ingredients: Ingredient[]
  movements: StockMovement[]
  suppliers: Supplier[]
  purchases: Purchase[]
  counts: CountSession[]
  stockRules: StockRule[]
  stockHistory: StockHistoryImport[]
  production: ProductionBatch[]
  orders: Order[]
  returns: ReturnRequest[]
  cashSessions: CashSession[]
  customers: Customer[]
  /**
   * Legacy ERP tasks. Since the CRM app owns tasks, these are imported once into the CRM
   * (idempotent by id) and are no longer edited in the ERP. Kept for persisted states.
   */
  crmTasks: CrmTask[]
  /** Idempotency keys of CRM events already processed by the ERP (inbox ledger). Missing = none. */
  crmInbox?: string[]
  /** Events the ERP emits to other apps (ERP → CRM `order.completed`). Missing = none. */
  erpOutbox?: import('@/domain/crm/contracts').ErpEvent[]
  /** WhatsApp one-to-many sends (Campanhas). */
  broadcasts?: import('@/domain/relationship/broadcast').Broadcast[]
  /** LGPD suppression list: digits-only phones that asked to stop. Always wins over consent. */
  suppressionList?: { phone: string; customerId: ID | null; at: ISODate; source: string }[]
  /** WhatsApp message templates (owner: ERP). Missing = demo catalog for the business type. */
  whatsappTemplates?: import('@/domain/messaging/templates').MessageTemplate[]
  campaigns: Campaign[]
  automations: Automation[]
  finance: FinanceEntry[]
  notifications: AppNotification[]
  audit: AuditEntry[]
  imports: ImportJob[]
  store: StoreSettings
  settings: CompanySettings
  dashboard: DashboardPrefs
  notificationPrefs: NotificationPrefs
  ui: UiPrefs
  services: ServiceOffering[]
  professionals: Professional[]
  appointments: Appointment[]
  deliveryZones: DeliveryZone[]
  couriers: Courier[]
  deliveries: Delivery[]
  tables: DiningTable[]
  reservations: Reservation[]
  waitlist: WaitlistEntry[]
  locations: StockLocation[]
  transfers: Transfer[]
  devices: Device[]
  integrations: IntegrationState[]
  operations: OperationsSettings
  booking?: BookingSettings
  goals?: Goal[]
  checklistItems?: ChecklistCustomItem[]
  checklistDays?: ChecklistDay[]
  messageTemplates?: { birthday: string; reactivation: string }
  /** ERP appearance policy (admin) + personal looks per member. Missing = default policy, nobody overrides. */
  appearance?: import('@/domain/theme/policy').AppearanceStore
}
