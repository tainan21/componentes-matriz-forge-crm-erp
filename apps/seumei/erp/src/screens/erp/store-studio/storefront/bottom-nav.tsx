'use client'

import { BadgePercent, CalendarClock, ClipboardList, Crown, House, Info, LayoutGrid, Megaphone, MessageCircle, Package, Search, ShoppingBag, Ticket } from 'lucide-react'
import type { ReactNode } from 'react'
import { cartTotals } from '@/domain/store/cart'
import { type NavDestination, type StoreNavItem, visibleNavItems } from '@/domain/store/navigation'
import { cn } from '@matriz/react-utils'
import { ProductCard } from './cards'
import { Heading, type StoreView, brl, productsFor, useStorefront } from './context'
import { INNER } from './sections'
import { StoreButton } from './ui'

const ICONS: Record<NavDestination, (c: string) => ReactNode> = {
  home: (c) => <House className={c} aria-hidden="true" />,
  catalog: (c) => <LayoutGrid className={c} aria-hidden="true" />,
  search: (c) => <Search className={c} aria-hidden="true" />,
  combos: (c) => <Package className={c} aria-hidden="true" />,
  promos: (c) => <BadgePercent className={c} aria-hidden="true" />,
  club: (c) => <Crown className={c} aria-hidden="true" />,
  booking: (c) => <CalendarClock className={c} aria-hidden="true" />,
  quote: (c) => <ClipboardList className={c} aria-hidden="true" />,
  about: (c) => <Info className={c} aria-hidden="true" />,
  campaign: (c) => <Megaphone className={c} aria-hidden="true" />,
  whatsapp: (c) => <MessageCircle className={c} aria-hidden="true" />,
  cart: (c) => <ShoppingBag className={c} aria-hidden="true" />,
}

export const navIcon = (to: NavDestination, className = 'size-5') => ICONS[to](className)

/** Single place that turns a destination into store behavior, shared by the bottom menu and the editor. */
export function useNavigate() {
  const { go, run, setCartOpen, config, lines } = useStorefront()
  const hasPage = (id: string) => config.pages.some((p) => p.id === id && p.enabled)
  return (to: NavDestination) => {
    switch (to) {
      case 'home':
        return go({ name: 'page', page: 'home' })
      case 'catalog':
        return go({ name: 'catalog', categoryId: null, query: '' })
      case 'search':
        return go({ name: 'catalog', categoryId: null, query: '', focus: true })
      case 'combos':
      case 'promos':
      case 'club':
        return go({ name: to })
      case 'booking':
        return run({ type: 'booking' })
      case 'quote':
        return lines.length ? run({ type: 'quote' }) : go({ name: 'catalog', categoryId: null, query: '' })
      case 'about':
      case 'campaign':
        return hasPage(to) ? go({ name: 'page', page: to }) : go({ name: 'page', page: 'home' })
      case 'whatsapp':
        return run({ type: 'whatsapp-contact' })
      case 'cart':
        return setCartOpen(true)
    }
  }
}

function isActive(to: NavDestination, view: StoreView): boolean {
  if (to === 'home') return view.name === 'page' && view.page === 'home'
  if (to === 'catalog') return view.name === 'catalog'
  if (to === 'about' || to === 'campaign') return view.name === 'page' && view.page === to
  return view.name === to
}

export function StoreBottomNav() {
  const { config, view, lines, coupon, words } = useStorefront()
  const navigate = useNavigate()
  const nav = config.nav
  const items = visibleNavItems(nav, config.commerce.flow)
  const count = cartTotals(lines, { coupon }).items
  const centerIndex = nav.style === 'center' ? Math.floor(items.length / 2) : -1

  const label = (i: StoreNavItem) => (i.to === 'cart' ? i.label || words.cart : i.label)
  const badge = (i: StoreNavItem) =>
    i.to === 'cart' && count > 0 ? <span className="tabular absolute -right-2 -top-1.5 flex min-w-4 items-center justify-center rounded-full bg-[var(--st-accent)] px-1 text-[10px] font-bold text-[var(--st-accent-fg)]">{count}</span> : null

  return (
    <nav
      aria-label="Navegação da loja"
      className={cn(
        'absolute z-30 flex items-stretch @2xl:hidden',
        nav.style === 'floating'
          ? 'inset-x-3 bottom-3 h-14 rounded-full border border-[var(--st-border)] bg-[color-mix(in_oklab,var(--st-bg)_88%,transparent)] px-1 shadow-xl backdrop-blur'
          : 'inset-x-0 bottom-0 h-16 border-t border-[var(--st-border)] bg-[var(--st-bg)]',
      )}
    >
      {items.map((i, idx) => {
        const active = isActive(i.to, view)
        if (idx === centerIndex)
          return (
            <button key={i.id} type="button" onClick={() => navigate(i.to)} aria-current={active ? 'page' : undefined} aria-label={nav.showLabels ? undefined : label(i)} className="flex flex-1 flex-col items-center justify-end gap-0.5 pb-1.5 text-[11px] font-semibold">
              <span className="relative -mt-6 flex size-13 items-center justify-center rounded-full bg-[var(--st-accent)] text-[var(--st-accent-fg)] shadow-lg ring-4 ring-[var(--st-bg)] transition-transform active:scale-95">
                {navIcon(i.to, 'size-6')}
                {badge(i)}
              </span>
              {nav.showLabels && <span className={active ? 'text-[var(--st-accent)]' : 'text-[var(--st-muted)]'}>{label(i)}</span>}
            </button>
          )
        return (
          <button
            key={i.id}
            type="button"
            onClick={() => navigate(i.to)}
            aria-current={active ? 'page' : undefined}
            aria-label={nav.showLabels ? undefined : label(i)}
            className={cn('relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors', active ? 'text-[var(--st-accent)]' : 'text-[var(--st-muted)] hover:text-[var(--st-fg)]')}
          >
            {active && nav.style !== 'floating' && <span aria-hidden="true" className="absolute inset-x-1/4 top-0 h-0.5 rounded-full bg-[var(--st-accent)]" />}
            <span className={cn('relative flex items-center justify-center', nav.style === 'floating' && active && 'rounded-full bg-[var(--st-surface)] px-3 py-1')}>
              {navIcon(i.to)}
              {badge(i)}
            </span>
            {nav.showLabels && <span className="max-w-full truncate px-0.5">{label(i)}</span>}
          </button>
        )
      })}
    </nav>
  )
}

/* ---------------------------------------------------------------------- */
/* Views reached only through the menu                                    */
/* ---------------------------------------------------------------------- */

function ProductList({ title, intro, products, empty }: { title: string; intro: string; products: ReturnType<typeof productsFor>; empty: string }) {
  return (
    <div className={cn(INNER, 'flex flex-col gap-4 py-6')}>
      <div className="flex flex-col gap-1">
        <Heading as="h1" className="text-3xl">{title}</Heading>
        <p className="text-pretty text-sm leading-relaxed text-[var(--st-muted)]">{intro}</p>
      </div>
      {products.length ? (
        <ul className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-3 @2xl:gap-5">
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} variant="horizontal" showDescription />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-6 text-center text-sm text-[var(--st-muted)]">{empty}</p>
      )}
    </div>
  )
}

export function CombosView() {
  const { catalog } = useStorefront()
  const combos = catalog.products.filter((p) => p.kind === 'combo' || p.combo)
  return <ProductList title="Combos" intro="Monte do seu jeito: cada combo tem escolhas e sai mais em conta." products={combos} empty="Nenhum combo cadastrado ainda. Crie no ERP em Produtos → Novo combo." />
}

export function PromosView() {
  const { catalog, config, setCouponCode, notify } = useStorefront()
  const coupons = config.commerce.coupons
  return (
    <>
      {coupons.length > 0 && (
        <section aria-label="Cupons" className={cn(INNER, 'flex flex-col gap-3 pt-6')}>
          <ul className="flex snap-x gap-3 overflow-x-auto pb-1">
            {coupons.map((c) => (
              <li key={c.code} className="flex w-64 shrink-0 snap-start items-stretch overflow-hidden rounded-[var(--st-radius-card)] border-2 border-dashed border-[var(--st-accent)] bg-[var(--st-surface)]">
                <span className="flex w-12 items-center justify-center bg-[var(--st-accent)] text-[var(--st-accent-fg)]">
                  <Ticket className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1 p-3">
                  <span className="text-sm font-bold">{c.label}</span>
                  <span className="text-xs text-[var(--st-muted)]">{c.minSubtotalCents ? `Pedidos a partir de ${brl(c.minSubtotalCents)}` : 'Sem valor mínimo'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCouponCode(c.code)
                      notify(`Cupom ${c.code} aplicado na sacola.`)
                    }}
                    className="mt-1 w-fit rounded-full bg-[var(--st-fg)] px-3 py-1 font-mono text-xs font-bold tracking-wider text-[var(--st-bg)]"
                  >
                    Usar {c.code}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ProductList title="Promoções" intro="Preços especiais por tempo limitado." products={productsFor(catalog, 'promo', null)} empty="Sem promoções no momento." />
    </>
  )
}

const STAMPS = 10

export function ClubView() {
  const { info, run, lines } = useStorefront()
  const earned = Math.min(STAMPS, 3 + lines.length)
  return (
    <div className={cn(INNER, 'flex flex-col gap-6 py-6')}>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--st-accent)]">Clube {info.name}</p>
        <Heading as="h1" className="text-3xl text-balance">A cada pedido, um selo. Completou, ganhou.</Heading>
      </div>
      <div className="flex flex-col gap-4 rounded-[var(--st-radius-card)] bg-[var(--st-fg)] p-5 text-[var(--st-bg)] shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">Seu cartão</span>
          <span className="tabular text-sm opacity-80">
            {earned}/{STAMPS} selos
          </span>
        </div>
        <ol className="grid grid-cols-5 gap-2" aria-label={`${earned} de ${STAMPS} selos`}>
          {Array.from({ length: STAMPS }, (_, i) => (
            <li key={i} className={cn('flex aspect-square items-center justify-center rounded-full border-2', i < earned ? 'border-[var(--st-accent)] bg-[var(--st-accent)] text-[var(--st-accent-fg)]' : 'border-dashed border-current opacity-40')}>
              {i === STAMPS - 1 ? <Crown className="size-4" aria-hidden="true" /> : i < earned ? <span className="text-xs font-bold">{i + 1}</span> : null}
            </li>
          ))}
        </ol>
        <p className="text-sm opacity-80">Faltam {STAMPS - earned} pedidos para o prêmio. Os selos ficam guardados no seu WhatsApp.</p>
      </div>
      <ul className="grid gap-3 @md:grid-cols-3">
        {[
          ['Prêmio no 10º pedido', 'Um item da casa por nossa conta.'],
          ['Aniversário', 'Mimo especial na semana do seu aniversário.'],
          ['Primeiro a saber', 'Lançamentos e ofertas antes de todo mundo.'],
        ].map(([t, d]) => (
          <li key={t} className="flex flex-col gap-1 rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] p-4">
            <span className="font-semibold">{t}</span>
            <span className="text-sm leading-relaxed text-[var(--st-muted)]">{d}</span>
          </li>
        ))}
      </ul>
      <StoreButton onClick={() => run({ type: 'whatsapp-contact' })}>Entrar no clube pelo WhatsApp</StoreButton>
    </div>
  )
}
