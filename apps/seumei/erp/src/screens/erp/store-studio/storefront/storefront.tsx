'use client'

import { Menu, MessageCircle, Moon, Search, ShoppingBag, Sun, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { addToCart, buildLine, cartTotals, defaultSelection, evaluateCoupon, type CartLine } from '@/domain/store/cart'
import type { StoreCatalog, StoreProduct } from '@/domain/store/catalog'
import type { PageId, StoreExperienceConfig } from '@/domain/store/experience'
import { type StoreMode, storeTokens } from '@/domain/store/presets'
import type { CardVariant, CtaAction, SectionOf } from '@/domain/store/sections'
import { isSafeExternalUrl, whatsappLink } from '@/domain/store/whatsapp'
import { cn } from '@matriz/react-utils'
import { ClubView, CombosView, PromosView, StoreBottomNav } from './bottom-nav'
import { ProductCard } from './cards'
import { CartPanel, CartTrigger } from './cart'
import { CheckoutView, ConfirmationView } from './checkout'
import { type EditorBridge, type ErpOrderBridge, Heading, type StoreInfo, type StoreView, type StorefrontApi, StorefrontProvider, cssVars, productsFor, templateOf, useStorefront } from './context'
import { ProductSheet } from './product-sheet'
import { INNER, RenderSection } from './sections'
import { StoreButton } from './ui'

export interface StorefrontProps {
  config: StoreExperienceConfig
  catalog: StoreCatalog
  info: StoreInfo
  device: 'mobile' | 'desktop'
  page?: PageId
  erp?: ErpOrderBridge | null
  editor?: EditorBridge | null
  /** Forces a color mode (editor preview). Otherwise the visitor default/toggle applies. */
  mode?: StoreMode
  className?: string
}

export function Storefront({ config, catalog, info, device, page = 'home', erp = null, editor = null, mode: forcedMode, className }: StorefrontProps) {
  const template = templateOf(config)
  const [visitorMode, setVisitorMode] = useState<StoreMode>(config.colorMode.default)
  const mode = forcedMode ?? visitorMode
  const tokens = storeTokens(config.themeId, mode, config.brandAccent)
  const [view, setView] = useState<StoreView>({ name: 'page', page })
  const [lines, setLines] = useState<CartLine[]>([])
  const [couponCode, setCouponCode] = useState('')
  const [product, setProduct] = useState<StoreProduct | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const coupon = couponCode ? evaluateCoupon(couponCode, config.commerce.coupons, lines) : null

  const notify = (text: string) => {
    setNotice(text)
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2600)
  }
  const go = (v: StoreView) => {
    setView(v)
    setMenuOpen(false)
    scroller.current?.scrollTo({ top: 0 })
  }
  const quickAdd = (p: StoreProduct) => {
    const { lines: next, capped } = addToCart(lines, buildLine(p, defaultSelection(p), 1))
    setLines(next)
    notify(capped ? 'Limite de quantidade atingido.' : `${p.name} adicionado.`)
  }
  const findProduct = (id: string) => catalog.products.find((p) => p.id === id)
  const run = (a: CtaAction) => {
    switch (a.type) {
      case 'open-catalog':
        return go({ name: 'catalog', categoryId: null, query: '' })
      case 'open-category':
        return go({ name: 'catalog', categoryId: a.categoryId, query: '' })
      case 'open-product': {
        const p = findProduct(a.productId)
        return p ? setProduct(p) : notify('Produto não encontrado neste catálogo.')
      }
      case 'add-product': {
        const p = findProduct(a.productId)
        if (!p) return notify('Produto não encontrado neste catálogo.')
        return defaultSelection(p) && p.optionGroups.length === 0 && !p.combo && !p.personalization && p.variants.length <= 1 ? quickAdd(p) : setProduct(p)
      }
      case 'open-cart':
        return setCartOpen(true)
      case 'checkout':
      case 'whatsapp-order':
        return lines.length ? go({ name: 'checkout', intent: config.commerce.flow === 'quote' ? 'quote' : config.commerce.flow === 'booking' ? 'booking' : 'order' }) : go({ name: 'catalog', categoryId: null, query: '' })
      case 'whatsapp-contact': {
        const link = whatsappLink(info.whatsapp, `Olá, ${info.name}! Vim pela loja online.`)
        if (link) window.open(link, '_blank', 'noopener,noreferrer')
        else notify('WhatsApp da loja ainda não configurado.')
        return
      }
      case 'quote':
        return go({ name: 'checkout', intent: 'quote' })
      case 'booking': {
        const booking = config.pages.find((p) => p.id === 'home')?.sections.find((s) => s.kind === 'booking' && s.enabled)
        if (booking && view.name === 'page') return document.getElementById(`st-sec-${booking.id}`)?.scrollIntoView({ behavior: 'smooth' })
        return go({ name: 'catalog', categoryId: null, query: '' })
      }
      case 'anchor': {
        const el = document.getElementById(`st-sec-${a.sectionId}`)
        return el ? el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) : notify('Seção não encontrada nesta página.')
      }
      case 'external':
        if (isSafeExternalUrl(a.url)) window.open(a.url, '_blank', 'noopener,noreferrer')
        else notify('Link bloqueado: use um endereço https válido.')
        return
    }
  }

  const api: StorefrontApi = {
    config,
    template,
    tokens,
    mode,
    setMode: setVisitorMode,
    catalog,
    info,
    device,
    view,
    go,
    lines,
    setLines,
    coupon,
    couponCode,
    setCouponCode,
    openProduct: setProduct,
    quickAdd,
    cartOpen,
    setCartOpen,
    run,
    notify,
    erp,
    editor,
    words: template.vocabulary,
  }

  const currentPage = view.name === 'page' ? config.pages.find((p) => p.id === view.page) : undefined
  const floating = config.pages.find((p) => p.id === 'home')?.sections.find((s): s is SectionOf<'whatsapp-float'> => s.kind === 'whatsapp-float' && s.enabled)
  const overlayOpen = !!product || cartOpen || menuOpen

  return (
    <StorefrontProvider value={api}>
      <div data-store-root style={cssVars(tokens)} className={cn('@container relative isolate h-full overflow-hidden', className)}>
        <div ref={scroller} inert={overlayOpen || undefined} className={cn('h-full overflow-y-auto overscroll-contain @2xl:pb-0', config.nav.style === 'floating' ? 'pb-20' : 'pb-16')}>
          {currentPage?.sections.filter((s) => s.kind === 'announcement').map((s) => <RenderSection key={s.id} section={s} />)}
          {!info.acceptingOrders && <p className="bg-[var(--st-surface)] px-4 py-2 text-center text-xs font-semibold">Pedidos pausados no momento. Você pode ver o catálogo.</p>}
          <StoreHeader onMenu={() => setMenuOpen(true)} />
          <main>
            {view.name === 'page' && currentPage && (currentPage.enabled || editor) ? (
              currentPage.sections.filter((s) => s.kind !== 'announcement').map((s) => <RenderSection key={s.id} section={s} />)
            ) : view.name === 'page' ? (
              <EmptyPage />
            ) : view.name === 'catalog' ? (
              <CatalogView key={`${view.categoryId}-${view.query}-${view.filter}-${view.focus}`} initial={view} />
            ) : view.name === 'combos' ? (
              <CombosView />
            ) : view.name === 'promos' ? (
              <PromosView />
            ) : view.name === 'club' ? (
              <ClubView />
            ) : view.name === 'checkout' ? (
              <CheckoutView intent={view.intent} />
            ) : (
              <ConfirmationView handoff={view.handoff} erpOrderNumber={view.erpOrderNumber} />
            )}
          </main>
          <StoreFooter />
        </div>

        {!overlayOpen && view.name !== 'checkout' && <StoreBottomNav />}
        <CartTrigger />
        {floating && view.name !== 'checkout' && view.name !== 'confirmation' && !overlayOpen && !(lines.length && config.layout.cart !== 'drawer') && (
          <button
            type="button"
            onClick={() => run({ type: 'whatsapp-contact' })}
            className={cn('absolute z-30 flex items-center gap-2 rounded-full bg-[var(--st-accent)] px-4 py-3 text-sm font-semibold text-[var(--st-accent-fg)] shadow-xl', floating.props.position === 'left' ? 'left-4' : 'right-4', config.nav.style === 'floating' ? 'bottom-20 @2xl:bottom-4' : 'bottom-18 @2xl:bottom-4')}
          >
            <MessageCircle className="size-5" aria-hidden="true" />
            {floating.props.label}
          </button>
        )}

        {product && <ProductSheet key={product.id} product={product} onClose={() => setProduct(null)} />}
        {cartOpen && <CartPanel onClose={() => setCartOpen(false)} />}
        {menuOpen && <MenuDrawer onClose={() => setMenuOpen(false)} />}
        <p role="status" aria-live="polite" className={cn('pointer-events-none absolute inset-x-0 top-3 z-50 mx-auto w-fit max-w-[90%] rounded-full bg-[var(--st-fg)] px-4 py-2 text-center text-sm font-semibold text-[var(--st-bg)] shadow-lg transition-opacity motion-reduce:transition-none', notice ? 'opacity-100' : 'opacity-0')}>
          {notice}
        </p>
      </div>
    </StorefrontProvider>
  )
}

function ModeToggle() {
  const { config, mode, setMode, editor } = useStorefront()
  if (!config.colorMode.visitorToggle || editor) return null
  return (
    <button type="button" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')} aria-label={mode === 'dark' ? 'Usar modo claro' : 'Usar modo escuro'} className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--st-surface)]">
      {mode === 'dark' ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  )
}

function CartButton() {
  const { lines, coupon, setCartOpen, words } = useStorefront()
  const n = cartTotals(lines, { coupon }).items
  return (
    <button type="button" onClick={() => setCartOpen(true)} aria-label={`${words.cart}: ${n} ${n === 1 ? 'item' : 'itens'}`} className="relative flex size-10 items-center justify-center rounded-full bg-[var(--st-surface)] ring-1 ring-[var(--st-border)]">
      <ShoppingBag className="size-5" aria-hidden="true" />
      {n > 0 && <span className="tabular absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-[var(--st-accent)] px-1 text-[11px] font-bold text-[var(--st-accent-fg)]">{n}</span>}
    </button>
  )
}

function useNavLinks() {
  const { config, go, view, editor } = useStorefront()
  const pages = config.pages.filter((p) => p.id !== 'home' && (p.enabled || editor))
  return [
    { id: 'home', label: 'Início', active: view.name === 'page' && view.page === 'home', onClick: () => go({ name: 'page', page: 'home' }) },
    { id: 'catalog', label: 'Catálogo', active: view.name === 'catalog', onClick: () => go({ name: 'catalog', categoryId: null, query: '' }) },
    ...pages.map((p) => ({ id: p.id, label: p.title, active: view.name === 'page' && view.page === p.id, onClick: () => go({ name: 'page', page: p.id }) })),
  ]
}

function StoreHeader({ onMenu }: { onMenu: () => void }) {
  const { config, info, go } = useStorefront()
  const links = useNavLinks()
  const brand = (
    <button type="button" onClick={() => go({ name: 'page', page: 'home' })} className="min-w-0 truncate text-left">
      <Heading as="h2" className={cn(config.layout.header === 'editorial' ? 'text-2xl @2xl:text-3xl' : 'text-lg @2xl:text-xl')}>{info.name}</Heading>
    </button>
  )
  const desktopNav = (
    <nav aria-label="Páginas da loja" className="hidden @2xl:block">
      <ul className="flex items-center gap-1">
        {links.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={l.onClick} aria-current={l.active ? 'page' : undefined} className={cn('rounded-full px-3 py-1.5 text-sm font-semibold', l.active ? 'bg-[var(--st-surface)] ring-1 ring-[var(--st-border)]' : 'text-[var(--st-muted)] hover:text-[var(--st-fg)]')}>
              {l.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
  const menuBtn =
    config.layout.mobileNav === 'drawer' ? (
      <button type="button" onClick={onMenu} aria-label="Abrir menu" className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--st-surface)] @2xl:hidden">
        <Menu className="size-5" aria-hidden="true" />
      </button>
    ) : null
  const tools = (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={() => go({ name: 'catalog', categoryId: null, query: '' })} aria-label="Buscar produtos" className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--st-surface)]">
        <Search className="size-5" aria-hidden="true" />
      </button>
      <ModeToggle />
      <span className={cn(config.nav.cart === 'bottom' && 'hidden @2xl:contents')}>
        <CartButton />
      </span>
    </div>
  )
  if (config.layout.header === 'centered')
    return (
      <header className="border-b border-[var(--st-border)] bg-[var(--st-bg)]">
        <div className={cn(INNER, 'grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3')}>
          <div className="flex items-center">{menuBtn}</div>
          <div className="text-center">{brand}</div>
          <div className="flex justify-end">{tools}</div>
        </div>
        <div className="hidden justify-center pb-2 @2xl:flex">{desktopNav}</div>
      </header>
    )
  if (config.layout.header === 'editorial')
    return (
      <header className="bg-[var(--st-bg)]">
        <div className={cn(INNER, 'flex items-center justify-between gap-4 py-4 @2xl:py-6')}>
          <div className="flex min-w-0 items-center gap-1">
            {menuBtn}
            <div className="flex min-w-0 flex-col">
              {brand}
              {info.description && <p className="hidden truncate text-sm text-[var(--st-muted)] @2xl:block">{info.description}</p>}
            </div>
          </div>
          <div className="flex items-center gap-4">
            {desktopNav}
            {tools}
          </div>
        </div>
      </header>
    )
  return (
    <header className="border-b border-[var(--st-border)] bg-[var(--st-bg)]">
      <div className={cn(INNER, 'flex items-center justify-between gap-3 py-3')}>
        <div className="flex min-w-0 items-center gap-1">
          {menuBtn}
          {brand}
        </div>
        <div className="flex items-center gap-3">
          {desktopNav}
          {tools}
        </div>
      </div>
    </header>
  )
}

function MenuDrawer({ onClose }: { onClose: () => void }) {
  const { catalog, go, info } = useStorefront()
  const links = useNavLinks()
  return (
    <div className="absolute inset-0 z-40 flex">
      <aside role="dialog" aria-modal="true" aria-label="Menu" onKeyDown={(e) => e.key === 'Escape' && onClose()} className="relative flex h-full w-4/5 max-w-xs flex-col gap-6 overflow-y-auto bg-[var(--st-bg)] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <Heading className="text-lg">{info.name}</Heading>
          <button type="button" autoFocus onClick={onClose} aria-label="Fechar menu" className="flex size-9 items-center justify-center rounded-full ring-1 ring-[var(--st-border)]">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={l.onClick} aria-current={l.active ? 'page' : undefined} className={cn('w-full rounded-[var(--st-radius-card)] px-3 py-2.5 text-left font-semibold', l.active && 'bg-[var(--st-surface)]')}>
                {l.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-1">
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-[var(--st-muted)]">Categorias</p>
          {catalog.categories.map((c) => (
            <button key={c.id} type="button" onClick={() => go({ name: 'catalog', categoryId: c.id, query: '' })} className="rounded-[var(--st-radius-card)] px-3 py-2 text-left text-sm hover:bg-[var(--st-surface)]">
              {c.name}
            </button>
          ))}
        </div>
      </aside>
      <button type="button" aria-label="Fechar menu" tabIndex={-1} onClick={onClose} className="flex-1 bg-[color-mix(in_oklab,var(--st-fg)_45%,transparent)]" />
    </div>
  )
}

function mainCard(config: StoreExperienceConfig): { card: CardVariant; m: 1 | 2 } {
  const grid = config.pages[0]?.sections.find((s): s is SectionOf<'product-grid'> => s.kind === 'product-grid')
  return grid ? { card: grid.props.card, m: grid.props.columnsMobile } : { card: 'compact', m: 2 }
}

function CatalogView({ initial }: { initial: Extract<StoreView, { name: 'catalog' }> }) {
  const { catalog, config } = useStorefront()
  const [query, setQuery] = useState(initial.query)
  const [categoryId, setCategoryId] = useState<string | null>(initial.categoryId)
  const [filter, setFilter] = useState(initial.filter ?? null)
  const { card, m } = mainCard(config)
  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = filter ? productsFor(catalog, filter, null) : catalog.products
    if (categoryId) list = list.filter((p) => p.categoryId === categoryId)
    if (q) list = list.filter((p) => [p.name, p.description, ...p.tags, ...(p.attributes ?? []).map((a) => a.value), ...p.variants.map((v) => v.label)].join(' ').toLowerCase().includes(q))
    return list
  }, [catalog, query, categoryId, filter])
  const chip = (active: boolean) => cn('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', active ? 'bg-[var(--st-fg)] text-[var(--st-bg)] ring-[var(--st-fg)]' : 'ring-[var(--st-border)] hover:ring-[var(--st-accent)]')
  const cols = m === 1 ? 'grid-cols-1 @2xl:grid-cols-2' : 'grid-cols-2 @2xl:grid-cols-4'
  return (
    <div className={cn(INNER, 'flex flex-col gap-4 py-6')}>
      <Heading as="h1" className="text-3xl">{categoryId ? catalog.categories.find((c) => c.id === categoryId)?.name : 'Catálogo'}</Heading>
      <div className="flex items-center gap-2 rounded-[var(--st-radius)] border-2 border-[var(--st-border)] bg-[var(--st-surface)] px-3 focus-within:border-[var(--st-accent)]">
        <Search className="size-5 text-[var(--st-muted)]" aria-hidden="true" />
        <label htmlFor="st-catalog-q" className="sr-only">Buscar no catálogo</label>
        <input id="st-catalog-q" type="search" autoFocus={!!initial.query || initial.focus || undefined} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar no catálogo" className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--st-muted)]" />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar por categoria">
        <button type="button" className={chip(!categoryId)} aria-pressed={!categoryId} onClick={() => setCategoryId(null)}>Tudo</button>
        {catalog.categories.map((c) => (
          <button key={c.id} type="button" className={chip(categoryId === c.id)} aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={chip(filter === 'promo')} aria-pressed={filter === 'promo'} onClick={() => setFilter(filter === 'promo' ? null : 'promo')}>Ofertas</button>
        <button type="button" className={chip(filter === 'available')} aria-pressed={filter === 'available'} onClick={() => setFilter(filter === 'available' ? null : 'available')}>Disponíveis</button>
        <span className="ml-auto text-[var(--st-muted)]" aria-live="polite">{`${items.length} ${items.length === 1 ? 'resultado' : 'resultados'}`}</span>
      </div>
      {items.length ? (
        <ul className={cn('grid gap-3 @2xl:gap-5', cols)}>
          {items.map((p) => (
            <li key={p.id} className="flex [&>article]:w-full">
              <ProductCard product={p} variant={card} showDescription={card !== 'compact'} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-[var(--st-radius-card)] border border-dashed border-[var(--st-border)] p-8 text-center">
          <p className="font-semibold">Nada encontrado</p>
          <p className="text-sm text-[var(--st-muted)]">Tente outra palavra ou limpe os filtros.</p>
          <StoreButton
            variant="outline"
            size="sm"
            onClick={() => {
              setQuery('')
              setCategoryId(null)
              setFilter(null)
            }}
          >
            Limpar filtros
          </StoreButton>
        </div>
      )}
    </div>
  )
}

function EmptyPage() {
  const { go } = useStorefront()
  return (
    <div className={cn(INNER, 'flex flex-col items-center gap-3 py-16 text-center')}>
      <p className="font-semibold">Esta página não está publicada.</p>
      <StoreButton onClick={() => go({ name: 'page', page: 'home' })}>Voltar ao início</StoreButton>
    </div>
  )
}

function StoreFooter() {
  const { info } = useStorefront()
  return (
    <footer className="mt-8 border-t border-[var(--st-border)]">
      <div className={cn(INNER, 'flex flex-col gap-1 py-6 text-sm text-[var(--st-muted)] @2xl:flex-row @2xl:justify-between')}>
        <span>{info.name}</span>
        <span>Catálogo com pedido pelo WhatsApp · SeuMei</span>
      </div>
    </footer>
  )
}
