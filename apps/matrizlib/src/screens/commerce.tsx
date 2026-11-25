'use client'

import { Banknote, CheckCircle2, Coffee, CreditCard, Minus, Plus, QrCode, Search, ShoppingBag, Star, Trash2, User } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, QuantityStepper, SearchInput, SegmentedControl, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { brl, PRODUCTS, type DemoProduct } from '../lab/fixtures'

type Cart = Record<string, number>
const CATEGORIES = ['Todos', ...new Set(PRODUCTS.map((p) => p.category))] as const

function useCart(initial: Cart = {}) {
  const [cart, setCart] = useState<Cart>(initial)
  const setQty = (id: string, qty: number) => setCart((c) => {
    const next = { ...c }
    if (qty <= 0) delete next[id]
    else next[id] = qty
    return next
  })
  const lines = Object.entries(cart).map(([id, qty]) => ({ product: PRODUCTS.find((p) => p.id === id)!, qty }))
  const count = lines.reduce((s, l) => s + l.qty, 0)
  const subtotal = lines.reduce((s, l) => s + l.qty * l.product.price, 0)
  return { cart, setQty, lines, count, subtotal, clear: () => setCart({}) }
}

function ProductImage({ product, className }: { product: DemoProduct; className?: string }) {
  if (product.image) return <img src={product.image} alt={product.name} className={cn('size-full object-cover', className)} />
  return (
    <span className={cn('flex size-full items-center justify-center bg-muted text-muted-foreground', className)} aria-hidden="true">
      <Coffee className="size-8" />
    </span>
  )
}

/* =========================== Vitrine =========================== */

export function StorefrontScreen() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Todos')
  const [query, setQuery] = useState('')
  const { cart, setQty, lines, count, subtotal } = useCart({ p1: 1 })
  const featured = PRODUCTS.find((p) => p.id === 'p4')!
  const visible = PRODUCTS.filter((p) => (category === 'Todos' || p.category === category) && p.name.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="flex min-h-[680px] flex-col">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3 @2xl:px-8">
        <span className="font-display text-lg">Café Aurora</span>
        <SearchInput value={query} onValueChange={setQuery} placeholder="Buscar na loja" className="ml-auto hidden w-64 @2xl:flex" />
        <Button variant="secondary" size="sm" className="ml-auto @2xl:ml-0" icon={<ShoppingBag aria-hidden="true" />} aria-label={`Sacola com ${count} itens`}>
          <span className="tabular">{count}</span>
        </Button>
      </header>

      <div className="flex flex-1 flex-col @5xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-8 p-4 @2xl:p-8">
          <section className="grid overflow-hidden rounded-2xl border-2 border-border-strong bg-card shadow-hard @3xl:grid-cols-2" aria-labelledby="ml-store-hero">
            <div className="aspect-[4/3] @3xl:aspect-auto">
              <ProductImage product={featured} />
            </div>
            <div className="flex flex-col justify-center gap-4 p-6 @3xl:p-10">
              <Badge tone="brand" variant="solid" className="self-start">Edição de fim de ano</Badge>
              <h2 id="ml-store-hero" className="text-balance font-display text-3xl @3xl:text-4xl">Um café da manhã inteiro, numa caixa só.</h2>
              <p className="leading-relaxed text-muted-foreground">{featured.note}. Entrega no dia seguinte em toda a cidade.</p>
              <div className="flex flex-wrap items-center gap-4">
                <span className="tabular font-display text-2xl">{brl(featured.price)}</span>
                <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setQty(featured.id, (cart[featured.id] ?? 0) + 1)}>Adicionar</Button>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl">Cardápio</h2>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Categorias">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cn('h-8 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors', category === c ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground')}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {visible.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Nada encontrado para “{query}”.</p>
            ) : (
              <ul className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-4">
                {visible.map((p) => {
                  const qty = cart[p.id] ?? 0
                  return (
                    <li key={p.id} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-elev-1 transition-shadow hover:shadow-elev-2">
                      <div className="relative aspect-square overflow-hidden">
                        <ProductImage product={p} className="transition-transform duration-500 group-hover:scale-[1.03]" />
                        {p.tag && <Badge tone="brand" variant="solid" className="absolute left-3 top-3">{p.tag}</Badge>}
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            {p.category}
                            <span className="flex items-center gap-1"><Star className="size-3 fill-warning text-warning" aria-hidden="true" />{p.rating.toLocaleString('pt-BR')}</span>
                          </span>
                          <span className="font-display">{p.name}</span>
                          <span className="text-sm text-muted-foreground">{p.note}</span>
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-2">
                          <span className="flex flex-col">
                            {p.was && <span className="tabular text-xs text-muted-foreground line-through">{brl(p.was)}</span>}
                            <span className="tabular font-display text-lg">{brl(p.price)}</span>
                          </span>
                          {qty === 0 ? (
                            <Button size="sm" variant="ink" icon={<Plus aria-hidden="true" />} onClick={() => setQty(p.id, 1)}>Adicionar</Button>
                          ) : (
                            <QuantityStepper size="sm" value={qty} onValueChange={(v) => setQty(p.id, v)} min={0} max={20} label={`Quantidade de ${p.name}`} />
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>

        <aside aria-label="Sacola" className="flex flex-col gap-4 border-t border-border bg-muted/40 p-4 @2xl:p-6 @5xl:w-80 @5xl:shrink-0 @5xl:border-l @5xl:border-t-0">
          <h2 className="font-display text-lg">Sacola</h2>
          {lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sua sacola está vazia.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {lines.map(({ product, qty }) => (
                <li key={product.id} className="flex items-center gap-3">
                  <span className="size-12 shrink-0 overflow-hidden rounded-xl"><ProductImage product={product} /></span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{product.name}</span>
                    <span className="tabular text-xs text-muted-foreground">{qty} × {brl(product.price)}</span>
                  </span>
                  <span className="tabular text-sm">{brl(qty * product.price)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
            <span className="flex items-baseline justify-between">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span className="tabular font-display text-xl">{brl(subtotal)}</span>
            </span>
            <Button variant="primary" disabled={count === 0}>Finalizar compra</Button>
          </div>
        </aside>
      </div>
    </div>
  )
}

/* =========================== Caixa / PDV =========================== */

type Payment = 'pix' | 'cartao' | 'dinheiro'

export function PosScreen() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Todos')
  const [query, setQuery] = useState('')
  const [payment, setPayment] = useState<Payment>('pix')
  const [discount, setDiscount] = useState(false)
  const [received, setReceived] = useState(0)
  const [done, setDone] = useState<null | { total: number; change: number }>(null)
  const [ticket, setTicket] = useState(208)
  const { cart, setQty, lines, count, subtotal, clear } = useCart({ p5: 2, p2: 3 })
  const total = Math.round(subtotal * (discount ? 0.9 : 1))
  const change = Math.max(0, received - total)
  const visible = useMemo(() => PRODUCTS.filter((p) => (category === 'Todos' || p.category === category) && p.name.toLowerCase().includes(query.toLowerCase())), [category, query])
  const canFinish = count > 0 && (payment !== 'dinheiro' || received >= total)

  const finish = () => {
    setDone({ total, change })
    clear()
    setReceived(0)
    setDiscount(false)
  }

  return (
    <div className="relative grid min-h-[680px] @4xl:grid-cols-[1fr_24rem]">
      <div className="flex min-w-0 flex-col gap-4 p-4 @2xl:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            <span className="text-sm font-medium">Caixa 01 · aberto</span>
          </span>
          <span className="text-sm text-muted-foreground">Operador: Rafael</span>
          <SearchInput value={query} onValueChange={setQuery} placeholder="Buscar ou ler código" className="w-full @2xl:ml-auto @2xl:w-64" />
        </div>
        <SegmentedControl label="Categoria" size="sm" className="self-start overflow-x-auto" value={category} onValueChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <ul className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @6xl:grid-cols-4">
          {visible.map((p) => {
            const qty = cart[p.id] ?? 0
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setQty(p.id, qty + 1)}
                  className={cn('relative flex h-full w-full flex-col items-start gap-3 rounded-2xl border bg-card p-3 text-left transition-[transform,box-shadow] active:scale-[0.98]', qty > 0 ? 'border-2 border-border-strong shadow-hard' : 'border-border hover:shadow-elev-2')}
                >
                  <span className="aspect-[4/3] w-full overflow-hidden rounded-xl"><ProductImage product={p} /></span>
                  <span className="flex w-full flex-col">
                    <span className="line-clamp-1 text-sm font-medium">{p.name}</span>
                    <span className="tabular text-sm text-muted-foreground">{brl(p.price)}</span>
                  </span>
                  {qty > 0 && (
                    <span className="tabular absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" aria-label={`${qty} no pedido`}>
                      {qty}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
          {visible.length === 0 && (
            <li className="col-span-full flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border p-10 text-sm text-muted-foreground">
              <Search className="size-5" aria-hidden="true" />
              Nenhum item encontrado.
            </li>
          )}
        </ul>
      </div>

      <aside aria-label="Venda atual" className="flex flex-col border-t border-border bg-card @4xl:border-l @4xl:border-t-0">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <span className="flex flex-col">
            <span className="font-display text-lg">Venda #{ticket}</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><User className="size-3" aria-hidden="true" />Cliente balcão</span>
          </span>
          <Button size="icon-sm" variant="danger-ghost" aria-label="Limpar venda" onClick={clear} disabled={count === 0}><Trash2 aria-hidden="true" /></Button>
        </div>
        <ul className="flex flex-1 flex-col divide-y divide-border overflow-y-auto px-5">
          {lines.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Toque nos itens para adicionar.</li>}
          {lines.map(({ product, qty }) => (
            <li key={product.id} className="flex items-center gap-3 py-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{product.name}</span>
                <span className="tabular text-xs text-muted-foreground">{brl(product.price)} cada</span>
              </span>
              <span className="flex items-center gap-1 rounded-full bg-muted p-0.5">
                <Button size="icon-xs" variant="ghost" className="rounded-full" aria-label={`Remover um ${product.name}`} onClick={() => setQty(product.id, qty - 1)}><Minus aria-hidden="true" /></Button>
                <span className="tabular w-5 text-center text-sm font-medium">{qty}</span>
                <Button size="icon-xs" variant="ghost" className="rounded-full" aria-label={`Adicionar um ${product.name}`} onClick={() => setQty(product.id, qty + 1)}><Plus aria-hidden="true" /></Button>
              </span>
              <span className="tabular w-16 text-right text-sm">{brl(qty * product.price)}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-4 border-t border-border p-5">
          <Switch size="sm" checked={discount} onCheckedChange={setDiscount} label="Desconto fidelidade (10%)" />
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento">
            {([
              ['pix', 'Pix', QrCode],
              ['cartao', 'Cartão', CreditCard],
              ['dinheiro', 'Dinheiro', Banknote],
            ] as const).map(([v, l, I]) => (
              <button key={v} type="button" role="radio" aria-checked={payment === v} onClick={() => setPayment(v)} className={cn('flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-medium transition-colors', payment === v ? 'border-2 border-border-strong bg-accent' : 'border-border text-muted-foreground hover:text-foreground')}>
                <I className="size-4" aria-hidden="true" />
                {l}
              </button>
            ))}
          </div>
          {payment === 'dinheiro' && (
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">Valor recebido</span>
              <div className="flex flex-wrap gap-1.5">
                {[total, 50, 100, 200].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => (
                  <Button key={v} size="xs" variant={received === v ? 'ink' : 'secondary'} onClick={() => setReceived(v)}>{brl(v)}</Button>
                ))}
              </div>
              {received > 0 && <span className="tabular text-sm">Troco: <strong>{brl(change)}</strong></span>}
            </div>
          )}
          <div className="flex flex-col gap-1 text-sm">
            <span className="flex justify-between text-muted-foreground"><span>Subtotal · {count} itens</span><span className="tabular">{brl(subtotal)}</span></span>
            {discount && <span className="flex justify-between text-success"><span>Desconto</span><span className="tabular">−{brl(subtotal - total)}</span></span>}
          </div>
          <Button variant="primary" size="lg" disabled={!canFinish} onClick={finish} className="justify-between">
            <span>Finalizar</span>
            <span className="tabular">{brl(total)}</span>
          </Button>
        </div>
      </aside>

      {done && (
        <div className="animate-fade-up absolute inset-0 z-10 flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm" role="status">
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border-2 border-border-strong bg-card p-8 text-center shadow-hard">
            <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
            <span className="font-display text-2xl">Venda #{ticket} concluída</span>
            <span className="tabular text-muted-foreground">{brl(done.total)}{done.change > 0 ? ` · troco ${brl(done.change)}` : ''}</span>
            <Button variant="primary" onClick={() => { setDone(null); setTicket((t) => t + 1) }}>Nova venda</Button>
          </div>
        </div>
      )}
    </div>
  )
}
