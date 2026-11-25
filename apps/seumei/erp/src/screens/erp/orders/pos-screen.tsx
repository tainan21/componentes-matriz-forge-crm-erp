'use client'

import { Banknote, Check, ChefHat, CreditCard, FlaskConical, Minus, Plus, Printer, QrCode, ShoppingBag, Star, Ticket, Trash2, User, Wallet, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'
import { money } from '@/formatters'
import { derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Order, OrderItem, PaymentMethod, Product } from '@/mocks/types'
import { LinkButton, ModuleGate } from '@/screens/erp/common/helpers'
import { Callout, Dialog, Drawer, useToast } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, SearchInput, SegmentedControl, Switch } from '@matriz/primitives'
import { ProductThumb } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useHotkey } from '@matriz/react-utils'

interface CartLine extends OrderItem {
  key: string
}

const METHODS: { value: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { value: 'pix', label: 'Pix', icon: <QrCode aria-hidden="true" /> },
  { value: 'card', label: 'Cartão', icon: <CreditCard aria-hidden="true" /> },
  { value: 'cash', label: 'Dinheiro', icon: <Banknote aria-hidden="true" /> },
  { value: 'voucher', label: 'Vale', icon: <Ticket aria-hidden="true" /> },
]

export function PosScreen() {
  return (
    <ModuleGate module="orders">
      <PosInner />
    </ModuleGate>
  )
}

function PosInner() {
  const state = useErp()
  const actions = useErpActions()
  const params = useSearchParams()
  const { toast } = useToast()
  const d = derive(state)
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('favorites')
  const [cart, setCart] = useState<CartLine[]>(() => {
    const p = state.products.find((x) => x.id === params.get('produto'))
    const v = p?.variants.find((x) => x.available)
    return p && v ? [{ key: v.id, productId: p.id, variantId: v.id, quantity: 1, unitPriceCents: v.priceCents }] : []
  })
  const [picker, setPicker] = useState<Product | null>(null)
  const [method, setMethod] = useState<PaymentMethod>(state.settings.defaults.paymentMethod)
  const [fulfillment, setFulfillment] = useState<Order['fulfillment']>(state.settings.defaults.fulfillment)
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [customerName, setCustomerName] = useState('')
  const [customerOpen, setCustomerOpen] = useState(false)
  const [discount, setDiscount] = useState(0)
  const [notes, setNotes] = useState('')
  const [simulated, setSimulated] = useState(false)
  const [received, setReceived] = useState<number | null>(null)
  const [done, setDone] = useState<Order | null>(null)
  const [cartOpen, setCartOpen] = useState(false)

  useHotkey('f', () => searchRef.current?.focus())

  const cats = new Map(state.categories.map((c) => [c.id, c]))
  const sellable = state.products.filter((p) => p.status === 'active' && p.channels.includes('counter'))
  const shown = sellable.filter((p) => {
    const q = search.trim().toLowerCase()
    if (q) return `${p.name} ${p.tags.join(' ')} ${p.variants.map((v) => v.sku).join(' ')}`.toLowerCase().includes(q)
    return category === 'favorites' ? p.favorite : category === 'all' ? true : p.categoryId === category
  })
  const subtotal = cart.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0)
  const total = Math.max(0, subtotal - discount)
  const items = cart.reduce((a, l) => a + l.quantity, 0)
  const cashOpen = state.cashSessions.some((c) => c.status === 'open')
  const needsCash = method === 'cash' && state.settings.defaults.requireCashSession && !cashOpen && !simulated
  const change = method === 'cash' && received !== null ? received - total : null

  const add = (p: Product, variantId: string) => {
    const v = p.variants.find((x) => x.id === variantId)
    if (!v) return
    setCart((c) => {
      const existing = c.find((l) => l.variantId === variantId && !l.notes)
      if (existing) return c.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l))
      return [...c, { key: `${variantId}-${Date.now()}`, productId: p.id, variantId, quantity: 1, unitPriceCents: v.priceCents }]
    })
  }
  const onTile = (p: Product) => {
    const available = p.variants.filter((v) => v.available && (v.stock === null || v.stock > 0))
    if (available.length === 0) return
    if (p.variants.length === 1) add(p, p.variants[0].id)
    else setPicker(p)
  }
  const reset = () => {
    setCart([])
    setDiscount(0)
    setNotes('')
    setCustomerId(null)
    setCustomerName('')
    setReceived(null)
    setDone(null)
    setCartOpen(false)
    requestAnimationFrame(() => searchRef.current?.focus())
  }
  const checkout = () => {
    if (cart.length === 0 || needsCash) return
    const order = actions.createOrder({
      items: cart.map(({ key: _k, ...it }) => it),
      channel: 'counter',
      fulfillment,
      method,
      paid: true,
      customerId,
      customerName: customerId ? null : customerName.trim() || null,
      discountCents: Math.min(discount, subtotal),
      notes,
      simulated,
    })
    setDone(order)
    setCartOpen(false)
  }

  const cartPanel = (
    <CartPanel
      {...{ cart, setCart, d, subtotal, discount, setDiscount, total, items, method, setMethod, fulfillment, setFulfillment, notes, setNotes, simulated, setSimulated, received, setReceived, change, needsCash, checkout }}
      customerLabel={customerId ? (d.customerById.get(customerId)?.name ?? '') : customerName}
      onCustomer={() => setCustomerOpen(true)}
      onClearCustomer={() => {
        setCustomerId(null)
        setCustomerName('')
      }}
    />
  )

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-row">
      <section aria-label="Produtos" className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight">Balcão</h1>
          {simulated && (
            <Badge tone="simulation" icon={<FlaskConical aria-hidden="true" />} className="bg-hatch" size="md">
              Modo simulação
            </Badge>
          )}
          <SearchInput ref={searchRef} value={search} onValueChange={setSearch} placeholder="Buscar produto ou SKU" shortcut="F" className="ml-auto w-full sm:w-72" autoFocus />
        </div>
        <div role="tablist" aria-label="Categorias" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 no-scrollbar">
          {[{ id: 'favorites', name: 'Favoritos' }, { id: 'all', name: 'Tudo' }, ...state.categories.filter((c) => sellable.some((p) => p.categoryId === c.id))].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={!search && category === c.id}
              onClick={() => {
                setCategory(c.id)
                setSearch('')
              }}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
                !search && category === c.id ? 'border-border-strong bg-foreground text-background' : 'border-border bg-card hover:border-foreground/30',
              )}
            >
              {c.id === 'favorites' && <Star className="size-3.5" aria-hidden="true" />}
              {c.name}
            </button>
          ))}
        </div>
        <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pb-24 scrollbar-thin sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 lg:pb-4">
          {shown.map((p) => {
            const available = p.variants.filter((v) => v.available && (v.stock === null || v.stock > 0))
            const out = available.length === 0
            const inCart = cart.filter((l) => l.productId === p.id).reduce((a, l) => a + l.quantity, 0)
            const prices = p.variants.map((v) => v.priceCents)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onTile(p)}
                  disabled={out}
                  aria-label={`${p.name}, ${money(Math.min(...prices))}${p.variants.length > 1 ? ', escolher opção' : ''}${inCart ? `, ${inCart} no carrinho` : ''}${out ? ', indisponível' : ''}`}
                  className={cn(
                    'relative flex h-full w-full flex-col gap-2 rounded-2xl border bg-card p-3 text-left transition-[transform,border-color,box-shadow] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
                    inCart ? 'border-2 border-border-strong shadow-hard' : 'border-border hover:-translate-y-0.5 hover:border-foreground/30',
                  )}
                >
                  <ProductThumb name={p.name} image={p.image} color={cats.get(p.categoryId)?.color} size="lg" />
                  <span className="flex flex-col">
                    <span className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</span>
                    {p.variants.length > 1 && <span className="text-xs text-muted-foreground">{available.length} opções</span>}
                  </span>
                  <span className="mt-auto flex items-center justify-between gap-1">
                    <span className="tabular text-sm font-bold">
                      {p.variants.length > 1 && <span className="font-normal text-muted-foreground">a partir de </span>}
                      {money(Math.min(...prices))}
                    </span>
                    {out && <Badge tone="danger">Esgotado</Badge>}
                  </span>
                  {inCart > 0 && <span className="tabular absolute right-2 top-2 flex size-6 items-center justify-center rounded-full border-2 border-border-strong bg-primary text-xs font-bold text-primary-foreground">{inCart}</span>}
                </button>
              </li>
            )
          })}
          {shown.length === 0 && <li className="col-span-full py-12 text-center text-sm text-muted-foreground">Nenhum produto à venda no balcão com esse filtro.</li>}
        </ul>
      </section>

      <aside aria-label="Carrinho" className="hidden w-[25rem] shrink-0 border-l border-border bg-card lg:flex lg:flex-col">
        {cartPanel}
      </aside>

      <div className="fixed inset-x-3 bottom-20 z-30 lg:hidden">
        <Button variant="primary" size="lg" className="w-full justify-between" onClick={() => setCartOpen(true)} disabled={cart.length === 0}>
          <span className="flex items-center gap-2">
            <ShoppingBag aria-hidden="true" />
            Carrinho · {items}
          </span>
          <span className="tabular">{money(total)}</span>
        </Button>
      </div>
      <Drawer open={cartOpen} onOpenChange={setCartOpen} title="Carrinho" className="lg:hidden">
        <div className="-mx-5 -my-5 flex h-full flex-col">{cartPanel}</div>
      </Drawer>

      {picker && (
        <Dialog open onOpenChange={(o) => !o && setPicker(null)} title={picker.name} description="Escolha a opção. Cada toque adiciona uma unidade." size="sm">
          <ul className="grid gap-2">
            {picker.variants.map((v) => {
              const off = !v.available || (v.stock !== null && v.stock <= 0)
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    disabled={off}
                    onClick={() => {
                      add(picker, v.id)
                      setPicker(null)
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-foreground/40 disabled:opacity-50"
                  >
                    <span className="font-medium">{v.name}</span>
                    <span className="tabular font-semibold">{off ? 'Indisponível' : money(v.priceCents)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Dialog>
      )}

      {customerOpen && (
        <CustomerPicker
          onClose={() => setCustomerOpen(false)}
          onPick={(id, name) => {
            setCustomerId(id)
            setCustomerName(name)
            setCustomerOpen(false)
          }}
        />
      )}

      {done && <SaleDone order={done} onNew={reset} onKitchen={() => { actions.setOrderStatus(done.id, 'preparing'); toast({ title: `Pedido #${done.number} na cozinha`, tone: 'success' }); reset() }} />}
    </div>
  )
}

type CartProps = {
  cart: CartLine[]
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>
  d: ReturnType<typeof derive>
  subtotal: number
  discount: number
  setDiscount: (n: number) => void
  total: number
  items: number
  method: PaymentMethod
  setMethod: (m: PaymentMethod) => void
  fulfillment: Order['fulfillment']
  setFulfillment: (f: Order['fulfillment']) => void
  notes: string
  setNotes: (s: string) => void
  simulated: boolean
  setSimulated: (b: boolean) => void
  received: number | null
  setReceived: (n: number | null) => void
  change: number | null
  needsCash: boolean
  checkout: () => void
  customerLabel: string
  onCustomer: () => void
  onClearCustomer: () => void
}

function CartPanel(p: CartProps) {
  const [showDiscount, setShowDiscount] = useState(p.discount > 0)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3">
        <button type="button" onClick={p.onCustomer} className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-accent">
          <User className="size-4 shrink-0" aria-hidden="true" />
          <span className={cn('truncate', !p.customerLabel && 'text-muted-foreground')}>{p.customerLabel || 'Identificar cliente (opcional)'}</span>
        </button>
        {p.customerLabel && (
          <Button variant="ghost" size="icon-xs" onClick={p.onClearCustomer} aria-label="Remover cliente">
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <ul className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto px-5 scrollbar-thin" aria-live="polite">
        {p.cart.length === 0 && (
          <li className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center text-sm text-muted-foreground">
            <ShoppingBag className="size-8 opacity-40" aria-hidden="true" />
            Toque nos produtos para começar.
          </li>
        )}
        {p.cart.map((l) => (
          <li key={l.key} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{itemLabel(l, p.d)}</p>
              <p className="tabular text-xs text-muted-foreground">{money(l.unitPriceCents)} un.</p>
            </div>
            <div className="flex items-center rounded-xl border border-input" role="group" aria-label={`Quantidade de ${itemLabel(l, p.d)}`}>
              <button type="button" className="flex size-8 items-center justify-center hover:bg-muted" onClick={() => p.setCart((c) => c.flatMap((x) => (x.key === l.key ? (x.quantity > 1 ? [{ ...x, quantity: x.quantity - 1 }] : []) : [x])))} aria-label="Diminuir">
                {l.quantity === 1 ? <Trash2 className="size-3.5" aria-hidden="true" /> : <Minus className="size-3.5" aria-hidden="true" />}
              </button>
              <span className="tabular w-7 text-center text-sm font-semibold">{l.quantity}</span>
              <button type="button" className="flex size-8 items-center justify-center hover:bg-muted" onClick={() => p.setCart((c) => c.map((x) => (x.key === l.key ? { ...x, quantity: x.quantity + 1 } : x)))} aria-label="Aumentar">
                <Plus className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <span className="tabular w-20 text-right text-sm font-semibold">{money(l.unitPriceCents * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-4 border-t border-border bg-sunken/40 px-5 py-4">
        <SegmentedControl
          label="Entrega"
          size="sm"
          value={p.fulfillment}
          onValueChange={p.setFulfillment}
          options={[
            { value: 'pickup', label: 'Retirada' },
            { value: 'dine_in', label: 'No local' },
            { value: 'delivery', label: 'Entrega' },
          ]}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
        />
        <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-4 gap-1.5">
          {METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={p.method === m.value}
              onClick={() => p.setMethod(m.value)}
              className={cn('flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium transition-colors [&_svg]:size-4', p.method === m.value ? 'border-2 border-border-strong bg-primary text-primary-foreground' : 'border-border bg-card hover:border-foreground/30')}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>
        {p.method === 'cash' && p.cart.length > 0 && (
          <div className="flex items-end gap-3">
            <Field label="Recebido" className="flex-1">
              <CurrencyInput valueCents={p.received} onValueChange={p.setReceived} placeholder={(p.total / 100).toFixed(2).replace('.', ',')} />
            </Field>
            <div className="flex flex-col items-end pb-2">
              <span className="text-xs text-muted-foreground">Troco</span>
              <span className={cn('tabular font-display text-lg font-bold', p.change !== null && p.change < 0 && 'text-destructive')}>{p.change === null ? '—' : money(Math.max(0, p.change))}</span>
            </div>
          </div>
        )}
        {p.needsCash && (
          <Callout tone="warning" icon={<Wallet aria-hidden="true" />} action={<LinkButton href="/erp/cash-register" size="sm" variant="secondary">Abrir caixa</LinkButton>}>
            Dinheiro exige um caixa aberto nesta empresa.
          </Callout>
        )}
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal · {p.items} item(ns)</span>
            <span className="tabular">{money(p.subtotal)}</span>
          </div>
          {showDiscount ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Desconto</span>
              <CurrencyInput valueCents={p.discount || null} onValueChange={(c) => p.setDiscount(Math.min(c ?? 0, p.subtotal))} aria-label="Valor do desconto" className="w-32" />
            </div>
          ) : (
            <button type="button" onClick={() => setShowDiscount(true)} className="self-start text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
              Adicionar desconto ou observação
            </button>
          )}
          {showDiscount && <Input value={p.notes} onChange={(e) => p.setNotes(e.target.value)} placeholder="Observação para a cozinha" aria-label="Observação do pedido" className="mt-1" />}
        </div>
        <Switch size="sm" checked={p.simulated} onCheckedChange={p.setSimulated} label="Venda de simulação" description="Para treinar: não gera receita, estoque nem cobrança." />
        <Button variant="primary" size="lg" className="w-full justify-between" disabled={p.cart.length === 0 || p.needsCash} onClick={p.checkout}>
          <span>{p.simulated ? 'Registrar simulação' : 'Finalizar venda'}</span>
          <span className="tabular">{money(p.total)}</span>
        </Button>
      </div>
    </div>
  )
}

function CustomerPicker({ onClose, onPick }: { onClose: () => void; onPick: (id: string | null, name: string) => void }) {
  const state = useErp()
  const d = derive(state)
  const [q, setQ] = useState('')
  const [free, setFree] = useState('')
  const list = useMemo(() => d.customers.filter((c) => `${c.name} ${c.phone ?? ''} ${c.email ?? ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [d.customers, q])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Identificar cliente" description="Opcional. Ajuda no histórico e no CRM. Consentimento de contato não é inferido aqui." size="sm">
      <SearchInput value={q} onValueChange={setQ} placeholder="Nome, telefone ou e-mail" autoFocus />
      <ul className="mt-3 flex flex-col gap-1">
        {list.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(c.id, c.name)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">
              <span className="font-medium">{c.name}</span>
              <span className="text-xs text-muted-foreground">{c.phone ?? c.email ?? ''}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-end gap-2 border-t border-border pt-4">
        <Field label="Só o nome, sem cadastro" className="flex-1">
          <Input value={free} onChange={(e) => setFree(e.target.value)} placeholder="Ex.: Rafa da mesa 4" />
        </Field>
        <Button variant="secondary" disabled={!free.trim()} onClick={() => onPick(null, free.trim())}>
          Usar
        </Button>
      </div>
    </Dialog>
  )
}

function SaleDone({ order, onNew, onKitchen }: { order: Order; onNew: () => void; onKitchen: () => void }) {
  const total = order.items.reduce((a, i) => a + i.quantity * i.unitPriceCents, 0) - order.discountCents
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onNew()}
      title={
        <span className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-success text-background">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
          {order.simulated ? 'Simulação registrada' : 'Venda registrada'}
        </span>
      }
      description={`Pedido #${order.number} · ${money(total)}${order.simulated ? ' · não conta como receita' : ''}`}
      size="md"
      footer={
        <>
          <MzLink href={`/erp/orders/${order.id}/comanda`} className="mr-auto inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-accent">
            <Printer className="size-4" aria-hidden="true" />
            Comanda
          </MzLink>
          <Button variant="secondary" onClick={onNew} autoFocus>
            Nova venda
          </Button>
          <Button variant="primary" icon={<ChefHat aria-hidden="true" />} onClick={onKitchen}>
            Enviar à cozinha
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">O pedido aparece na fila da cozinha como confirmado. Envie agora ou deixe para o preparo puxar.</p>
    </Dialog>
  )
}
