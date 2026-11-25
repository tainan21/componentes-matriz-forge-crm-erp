'use client'

import { Check, ChevronLeft, ChevronRight, Clock, Copy, MapPin, Search, Ticket, Truck } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { buildLine, defaultSelection } from '@/domain/store/cart'
import { SECTION_DEFS, type SectionOf, type StoreSection } from '@/domain/store/sections'
import { cn } from '@matriz/react-utils'
import { ProductCard } from './cards'
import { Heading, ICONS, ProductArt, brl, productsFor, todayHoursLabel, useStorefront } from './context'
import { CtaButton, DemoTag, StoreButton } from './ui'

const PAD = { airy: 'py-10 @2xl:py-16', regular: 'py-6 @2xl:py-10', tight: 'py-4 @2xl:py-6' } as const
export const INNER = 'mx-auto w-full max-w-6xl px-4 @2xl:px-8'

function SectionFrame({ section, children, bare, className }: { section: StoreSection; children: ReactNode; bare?: boolean; className?: string }) {
  const { editor, config } = useStorefront()
  const selected = editor?.selectedId === section.id
  return (
    <section
      id={`st-sec-${section.id}`}
      aria-label={SECTION_DEFS[section.kind].label}
      onClickCapture={
        editor?.selecting
          ? (e) => {
              e.preventDefault()
              e.stopPropagation()
              editor.onSelect(section.id)
            }
          : undefined
      }
      className={cn(
        'relative scroll-mt-16',
        !bare && PAD[config.layout.density],
        editor?.selecting && 'cursor-pointer hover:outline-2 hover:-outline-offset-2 hover:outline-dashed hover:outline-primary/70',
        selected && 'outline-2 -outline-offset-2 outline-primary',
        className,
      )}
    >
      {selected && (
        <span className="pointer-events-none absolute left-2 top-2 z-20 rounded-md bg-primary px-2 py-0.5 font-sans text-xs font-semibold text-primary-foreground shadow-sm">
          {SECTION_DEFS[section.kind].label}
        </span>
      )}
      {children}
    </section>
  )
}

function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  if (!title) return null
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <Heading className="text-xl @2xl:text-2xl">{title}</Heading>
      {action}
    </div>
  )
}

const gridCols = (m: 1 | 2, d: 2 | 3 | 4 | 5) =>
  cn(m === 1 ? 'grid-cols-1' : 'grid-cols-2', { 2: '@2xl:grid-cols-2', 3: '@2xl:grid-cols-3', 4: '@2xl:grid-cols-4', 5: '@2xl:grid-cols-4 @5xl:grid-cols-5' }[d])

/* ---------------------------------------------------------------- */

function Announcement({ s }: { s: SectionOf<'announcement'> }) {
  const tone = { accent: 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]', surface: 'bg-[var(--st-surface)] text-[var(--st-fg)] border-b border-[var(--st-border)]', inverse: 'bg-[var(--st-fg)] text-[var(--st-bg)]' }[s.props.tone]
  return (
    <SectionFrame section={s} bare>
      <p className={cn('px-4 py-2 text-center text-xs font-semibold @2xl:text-sm', tone)}>{s.props.text}</p>
    </SectionFrame>
  )
}

function HoursLine() {
  const { info } = useStorefront()
  const h = todayHoursLabel(info)
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--st-muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span className={cn('size-2 rounded-full', h.open ? 'bg-[var(--st-accent)]' : 'bg-[var(--st-muted)]')} aria-hidden="true" />
        {h.open ? 'Aberto agora' : info.acceptingOrders ? 'Fechado agora' : 'Pedidos pausados'} · {h.label}
      </span>
      {info.prepTimeMinutes ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-3.5" aria-hidden="true" />~{info.prepTimeMinutes} min
        </span>
      ) : null}
    </p>
  )
}

function Hero({ s }: { s: SectionOf<'hero'> }) {
  const { info } = useStorefront()
  const p = s.props
  const ctas = (
    <div className="flex flex-wrap gap-3">
      <CtaButton cta={p.primary} />
      {p.secondary && <CtaButton cta={p.secondary} />}
    </div>
  )
  const img = p.showImage ? <img src={info.heroImage} alt="" className="h-full w-full object-cover" /> : null

  if (p.variant === 'banner')
    return (
      <SectionFrame section={s} bare>
        <div className="relative isolate overflow-hidden">
          {img && <div className="absolute inset-0 -z-10">{img}</div>}
          <div className={cn(INNER, 'flex min-h-72 items-end py-8 @2xl:min-h-96 @2xl:py-12')}>
            <div className="flex max-w-xl flex-col gap-3 rounded-[var(--st-radius-card)] bg-[color-mix(in_oklab,var(--st-bg)_88%,transparent)] p-5 backdrop-blur-sm @2xl:p-7">
              <Heading as="h1" className="text-3xl @2xl:text-5xl">{p.headline}</Heading>
              {p.subheadline && <p className="text-pretty leading-relaxed text-[var(--st-muted)]">{p.subheadline}</p>}
              {p.showHours && <HoursLine />}
              {ctas}
            </div>
          </div>
        </div>
      </SectionFrame>
    )

  if (p.variant === 'editorial')
    return (
      <SectionFrame section={s} bare>
        <div className={cn(INNER, 'flex flex-col gap-6 py-6 @2xl:py-10')}>
          {img && <div className="aspect-[4/5] overflow-hidden rounded-[var(--st-radius-card)] @xl:aspect-[16/9] @2xl:aspect-[21/9]">{img}</div>}
          <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-end @2xl:justify-between">
            <div className="flex max-w-2xl flex-col gap-3">
              <Heading as="h1" className="text-4xl @2xl:text-6xl">{p.headline}</Heading>
              {p.subheadline && <p className="max-w-lg text-pretty text-lg leading-relaxed text-[var(--st-muted)]">{p.subheadline}</p>}
              {p.showHours && <HoursLine />}
            </div>
            {ctas}
          </div>
        </div>
      </SectionFrame>
    )

  if (p.variant === 'minimal')
    return (
      <SectionFrame section={s}>
        <div className={cn(INNER, 'flex flex-col gap-4')}>
          <Heading as="h1" className="max-w-3xl text-4xl @2xl:text-6xl">{p.headline}</Heading>
          {p.subheadline && <p className="max-w-xl text-pretty text-lg leading-relaxed text-[var(--st-muted)]">{p.subheadline}</p>}
          {p.showHours && <HoursLine />}
          {ctas}
        </div>
      </SectionFrame>
    )

  if (p.variant === 'compact')
    return (
      <SectionFrame section={s}>
        <div className={cn(INNER)}>
          <div className="flex items-center gap-4 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-4 ring-1 ring-[var(--st-border)] @2xl:p-6">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Heading as="h1" className="text-2xl @2xl:text-4xl">{p.headline}</Heading>
              {p.subheadline && <p className="text-pretty text-sm leading-relaxed text-[var(--st-muted)] @2xl:text-base">{p.subheadline}</p>}
              {p.showHours && <HoursLine />}
              <div className="pt-1">{ctas}</div>
            </div>
            {img && <div className="hidden aspect-square w-28 shrink-0 overflow-hidden rounded-[var(--st-radius-card)] @md:block @2xl:w-56">{img}</div>}
          </div>
        </div>
      </SectionFrame>
    )

  return (
    <SectionFrame section={s}>
      <div className={cn(INNER, 'grid items-center gap-6 @2xl:grid-cols-[1.1fr_1fr] @2xl:gap-10')}>
        {img && <div className="aspect-[16/11] overflow-hidden rounded-[var(--st-radius-card)] @2xl:order-2">{img}</div>}
        <div className="flex flex-col gap-3">
          <Heading as="h1" className="text-3xl @2xl:text-5xl">{p.headline}</Heading>
          {p.subheadline && <p className="text-pretty leading-relaxed text-[var(--st-muted)] @2xl:text-lg">{p.subheadline}</p>}
          {p.showHours && <HoursLine />}
          {ctas}
        </div>
      </div>
    </SectionFrame>
  )
}

/** Scrolls to the category group on this page when it exists; otherwise opens the catalog filtered. */
function useOpenCategory() {
  const { go } = useStorefront()
  return (id: string | null) => {
    const el = id ? document.getElementById(`st-cat-${id}`) : null
    if (el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    else go({ name: 'catalog', categoryId: id, query: '' })
  }
}

function CategoryNav({ s }: { s: SectionOf<'category-nav'> }) {
  const { catalog } = useStorefront()
  const open = useOpenCategory()
  const p = s.props
  if (!catalog.categories.length) return null
  if (p.variant === 'tiles')
    return (
      <SectionFrame section={s}>
        <nav aria-label="Categorias" className={INNER}>
          <ul className="grid grid-cols-3 gap-2 @xl:grid-cols-4 @2xl:grid-cols-6">
            {catalog.categories.map((c) => {
              const Icon = ICONS[c.icon]
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => open(c.id)} className="flex w-full flex-col items-center gap-2 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] px-2 py-4 text-center text-sm font-semibold ring-1 ring-[var(--st-border)] hover:ring-[var(--st-accent)]">
                    {p.showIcons && (
                      <span className="flex size-11 items-center justify-center rounded-full bg-[var(--st-accent-soft)] text-[var(--st-accent)]">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                    )}
                    <span className="line-clamp-2">{c.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </SectionFrame>
    )
  if (p.variant === 'list')
    return (
      <SectionFrame section={s}>
        <nav aria-label="Categorias" className={INNER}>
          <ul className="flex flex-col divide-y divide-[var(--st-border)] border-y border-[var(--st-border)] @2xl:flex-row @2xl:flex-wrap @2xl:divide-y-0 @2xl:gap-x-6 @2xl:border-0">
            {catalog.categories.map((c) => {
              const Icon = ICONS[c.icon]
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => open(c.id)} className="flex w-full items-center gap-3 py-3 text-left font-semibold hover:text-[var(--st-accent)] @2xl:py-1">
                    {p.showIcons && <Icon className="size-4 text-[var(--st-accent)]" aria-hidden="true" />}
                    {c.name}
                    <ChevronRight className="ml-auto size-4 text-[var(--st-muted)] @2xl:hidden" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </SectionFrame>
    )
  return (
    <SectionFrame section={s} bare className={cn(p.sticky && 'sticky top-0 z-10')}>
      <nav aria-label="Categorias" className="border-b border-[var(--st-border)] bg-[var(--st-bg)]">
        <ul className={cn(INNER, 'flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]')}>
          {catalog.categories.map((c) => {
            const Icon = ICONS[c.icon]
            return (
              <li key={c.id} className="shrink-0">
                <button type="button" onClick={() => open(c.id)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--st-surface)] px-3.5 py-1.5 text-sm font-semibold ring-1 ring-[var(--st-border)] hover:ring-[var(--st-accent)]">
                  {p.showIcons && <Icon className="size-4 text-[var(--st-accent)]" aria-hidden="true" />}
                  {c.name}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </SectionFrame>
  )
}

function SearchSection({ s }: { s: SectionOf<'search'> }) {
  const { go } = useStorefront()
  const [q, setQ] = useState('')
  return (
    <SectionFrame section={s} className={s.props.prominent ? 'bg-[var(--st-surface)]' : undefined}>
      <div className={cn(INNER, 'flex flex-col gap-3')}>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            go({ name: 'catalog', categoryId: null, query: q.trim() })
          }}
          className="flex items-center gap-2 rounded-[var(--st-radius)] border-2 border-[var(--st-border)] bg-[var(--st-bg)] px-3 focus-within:border-[var(--st-accent)]"
        >
          <Search className="size-5 shrink-0 text-[var(--st-muted)]" aria-hidden="true" />
          <label className="sr-only" htmlFor={`st-q-${s.id}`}>
            {s.props.placeholder}
          </label>
          <input id={`st-q-${s.id}`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={s.props.placeholder} className={cn('min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--st-muted)]', s.props.prominent ? 'h-12 text-base' : 'h-10 text-sm')} />
          <StoreButton type="submit" size="sm">
            Buscar
          </StoreButton>
        </form>
        {s.props.showFilters && (
          <div className="flex flex-wrap gap-2 text-sm">
            <button type="button" onClick={() => go({ name: 'catalog', categoryId: null, query: '', filter: 'promo' })} className="rounded-full px-3 py-1 font-semibold ring-1 ring-[var(--st-border)] hover:ring-[var(--st-accent)]">
              Ofertas
            </button>
            <button type="button" onClick={() => go({ name: 'catalog', categoryId: null, query: '', filter: 'available' })} className="rounded-full px-3 py-1 font-semibold ring-1 ring-[var(--st-border)] hover:ring-[var(--st-accent)]">
              Disponíveis
            </button>
          </div>
        )}
      </div>
    </SectionFrame>
  )
}

function ProductGrid({ s }: { s: SectionOf<'product-grid'> }) {
  const { catalog, go } = useStorefront()
  const p = s.props
  let items = productsFor(catalog, p.source, p.categoryId)
  if (p.limit) items = items.slice(0, p.limit)
  const grid = gridCols(p.columnsMobile, p.columnsDesktop)
  const aspect = p.card === 'editorial' ? 'portrait' : 'square'
  if (!items.length)
    return (
      <SectionFrame section={s}>
        <div className={INNER}>
          <SectionTitle title={p.title} />
          <p className="rounded-[var(--st-radius-card)] border border-dashed border-[var(--st-border)] p-6 text-center text-sm text-[var(--st-muted)]">Nenhum produto nesta seleção ainda.</p>
        </div>
      </SectionFrame>
    )
  const more = p.limit ? (
    <StoreButton variant="link" onClick={() => go({ name: 'catalog', categoryId: p.source === 'category' ? p.categoryId : null, query: '', filter: p.source === 'promo' ? 'promo' : null })}>
      Ver tudo
    </StoreButton>
  ) : undefined
  if (p.groupByCategory && p.source === 'all')
    return (
      <SectionFrame section={s}>
        <div className={cn(INNER, 'flex flex-col gap-8')}>
          {p.title && <Heading className="text-xl @2xl:text-2xl">{p.title}</Heading>}
          {catalog.categories.map((c) => {
            const list = items.filter((x) => x.categoryId === c.id)
            if (!list.length) return null
            return (
              <div key={c.id} id={`st-cat-${c.id}`} className="scroll-mt-16">
                <Heading as="h3" className="mb-3 text-lg">{c.name}</Heading>
                <ul className={cn('grid gap-3 @2xl:gap-5', grid)}>
                  {list.map((x) => (
                    <li key={x.id} className="flex [&>article]:w-full">
                      <ProductCard product={x} variant={p.card} showDescription={p.showDescription} aspect={aspect} />
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </SectionFrame>
    )
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <SectionTitle title={p.title} action={more} />
        <ul className={cn('grid gap-3 @2xl:gap-5', grid)}>
          {items.map((x) => (
            <li key={x.id} className="flex [&>article]:w-full">
              <ProductCard product={x} variant={p.card} showDescription={p.showDescription} aspect={aspect} />
            </li>
          ))}
        </ul>
      </div>
    </SectionFrame>
  )
}

function Carousel({ s }: { s: SectionOf<'carousel'> }) {
  const { catalog, editor } = useStorefront()
  const p = s.props
  const ref = useRef<HTMLUListElement>(null)
  const [page, setPage] = useState(0)
  const [paused, setPaused] = useState(false)
  const items = productsFor(catalog, p.source, p.categoryId)
  const basis = { 2: '@2xl:basis-[calc((100%-1.25rem)/2)]', 3: '@2xl:basis-[calc((100%-2.5rem)/3)]', 4: '@2xl:basis-[calc((100%-3.75rem)/4)]', 5: '@2xl:basis-[calc((100%-5rem)/5)]' }[p.perView]
  const scroll = (dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
    else el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' })
  }
  const pages = Math.max(1, Math.ceil(items.length / p.perView))
  useEffect(() => {
    if (!p.autoplay || paused || editor?.selecting || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => scroll(1), 4500)
    return () => window.clearInterval(t)
  }, [p.autoplay, paused, editor?.selecting])
  if (!items.length) return null
  return (
    <SectionFrame section={s}>
      <div className={INNER} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}>
        <SectionTitle
          title={p.title}
          action={
            p.arrows ? (
              <div className="flex gap-2">
                <button type="button" onClick={() => scroll(-1)} aria-label={`Anterior: ${p.title}`} className="flex size-9 items-center justify-center rounded-full ring-1 ring-[var(--st-border)] hover:bg-[var(--st-surface)]">
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => scroll(1)} aria-label={`Próximo: ${p.title}`} className="flex size-9 items-center justify-center rounded-full ring-1 ring-[var(--st-border)] hover:bg-[var(--st-surface)]">
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : undefined
          }
        />
        <ul
          ref={ref}
          aria-roledescription="carrossel"
          aria-label={p.title}
          onScroll={(e) => {
            const el = e.currentTarget
            setPage(Math.round((el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)) * (pages - 1)))
          }}
          className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] @2xl:mx-0 @2xl:gap-5 @2xl:px-0"
        >
          {items.map((x) => (
            <li key={x.id} className={cn('flex shrink-0 basis-[68%] snap-start @md:basis-[45%] [&>article]:w-full', basis)}>
              <ProductCard product={x} variant={p.card} aspect={p.aspect} />
            </li>
          ))}
        </ul>
        {p.dots && pages > 1 && (
          <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} className={cn('h-1.5 rounded-full transition-all', i === page ? 'w-5 bg-[var(--st-accent)]' : 'w-1.5 bg-[var(--st-border)]')} />
            ))}
          </div>
        )}
      </div>
    </SectionFrame>
  )
}

function Combos({ s }: { s: SectionOf<'combos'> }) {
  const { catalog, openProduct } = useStorefront()
  const items = productsFor(catalog, 'combos', null)
  if (!items.length)
    return (
      <SectionFrame section={s}>
        <div className={INNER}>
          <SectionTitle title={s.props.title} />
          <p className="rounded-[var(--st-radius-card)] border border-dashed border-[var(--st-border)] p-6 text-center text-sm text-[var(--st-muted)]">Cadastre combos no Catálogo do ERP para aparecerem aqui.</p>
        </div>
      </SectionFrame>
    )
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <div className="mb-4 flex flex-col gap-1">
          <Heading className="text-xl @2xl:text-2xl">{s.props.title}</Heading>
          {s.props.subtitle && <p className="text-sm text-[var(--st-muted)]">{s.props.subtitle}</p>}
        </div>
        {s.props.layout === 'wide' ? (
          <ul className="grid gap-3 @2xl:grid-cols-2 @2xl:gap-5">
            {items.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => openProduct(x)} className="flex w-full items-stretch gap-4 overflow-hidden rounded-[var(--st-radius-card)] bg-[var(--st-accent-soft)] text-left ring-1 ring-[var(--st-border)] hover:ring-[var(--st-accent)]">
                  <span className="w-28 shrink-0 @2xl:w-36">
                    <ProductArt product={x} className="h-full" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 py-3 pr-4">
                    <span className="font-bold leading-snug" style={{ fontFamily: 'var(--st-font)' }}>{x.name}</span>
                    {x.combo && <span className="text-xs text-[var(--st-muted)]">{`Você escolhe: ${x.combo.slots.map((sl) => sl.label).join(' · ')}`}</span>}
                    <span className="mt-auto flex items-baseline gap-2 pt-1">
                      <span className="tabular font-bold">{brl(x.priceCents)}</span>
                      {x.compareAtCents ? <s className="tabular text-xs text-[var(--st-muted)]">{brl(x.compareAtCents)}</s> : null}
                      <span className="ml-auto text-sm font-semibold text-[var(--st-accent)]">Montar</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @2xl:grid-cols-3 @2xl:gap-5">
            {items.map((x) => (
              <li key={x.id} className="flex [&>article]:w-full">
                <ProductCard product={x} variant="large" showDescription />
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionFrame>
  )
}

function Promo({ s }: { s: SectionOf<'promo'> }) {
  const { config, setCouponCode, couponCode, notify, editor } = useStorefront()
  const [copied, setCopied] = useState(false)
  const coupon = config.commerce.coupons.find((c) => c.code.toUpperCase() === s.props.code.toUpperCase())
  const applied = couponCode.toUpperCase() === s.props.code.toUpperCase()
  const apply = () => {
    setCouponCode(s.props.code)
    notify(`Cupom ${s.props.code} será aplicado no carrinho.`)
  }
  const copy = () => {
    void navigator.clipboard?.writeText(s.props.code).then(() => setCopied(true), () => setCopied(false))
  }
  const missing = !coupon && editor ? <p className="mt-2 text-xs font-semibold text-[var(--st-muted)]">{`Cupom ${s.props.code} não está cadastrado em Pedido › Cupons: na loja ele não terá efeito.`}</p> : null
  if (s.props.style === 'strip')
    return (
      <SectionFrame section={s} bare>
        <div className="bg-[var(--st-fg)] text-[var(--st-bg)]">
          <div className={cn(INNER, 'flex flex-wrap items-center justify-between gap-3 py-3')}>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Ticket className="size-4" aria-hidden="true" />
              {s.props.text}
            </p>
            <button type="button" onClick={apply} aria-pressed={applied} className="rounded-full border border-dashed border-current px-3 py-1 font-mono text-sm font-bold">
              {applied ? `${s.props.code} ✓` : s.props.code}
            </button>
          </div>
        </div>
        {missing && <div className={INNER}>{missing}</div>}
      </SectionFrame>
    )
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <div className="flex flex-col gap-4 rounded-[var(--st-radius-card)] border-2 border-dashed border-[var(--st-accent)] bg-[var(--st-accent-soft)] p-5 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <div className="flex flex-col gap-1">
            <Heading as="h3" className="text-lg">{s.props.text}</Heading>
            {coupon && <p className="text-sm text-[var(--st-muted)]">{`${coupon.label}${coupon.minSubtotalCents ? ` · pedidos a partir de ${brl(coupon.minSubtotalCents)}` : ''}`}</p>}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-[var(--st-radius)] bg-[var(--st-bg)] px-3 py-2 font-mono text-sm font-bold ring-1 ring-[var(--st-border)]">{s.props.code}</span>
            <button type="button" onClick={copy} aria-label={`Copiar cupom ${s.props.code}`} className="flex size-9 items-center justify-center rounded-[var(--st-radius)] ring-1 ring-[var(--st-border)]">
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            </button>
            <StoreButton size="sm" onClick={apply} disabled={applied}>
              {applied ? 'Aplicado' : 'Usar cupom'}
            </StoreButton>
          </div>
        </div>
        {missing}
      </div>
    </SectionFrame>
  )
}

function Collections({ s }: { s: SectionOf<'collections'> }) {
  const { catalog } = useStorefront()
  const open = useOpenCategory()
  const cats = catalog.categories.map((c) => ({ c, first: catalog.products.find((p) => p.categoryId === c.id), count: catalog.products.filter((p) => p.categoryId === c.id).length })).filter((x) => x.count > 0)
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <SectionTitle title={s.props.title} />
        <ul className={cn('grid gap-3 @2xl:gap-5', s.props.layout === 'banners' ? 'grid-cols-1 @xl:grid-cols-2' : 'grid-cols-2 @2xl:grid-cols-4')}>
          {cats.map(({ c, first, count }) => (
            <li key={c.id}>
              <button type="button" onClick={() => open(c.id)} className="group relative block w-full overflow-hidden rounded-[var(--st-radius-card)] text-left ring-1 ring-[var(--st-border)]">
                {first && <ProductArt product={first} aspect={s.props.layout === 'banners' ? 'landscape' : 'portrait'} className="transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none" />}
                <span className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-[var(--st-radius-card)] bg-[var(--st-bg)] px-3 py-2">
                  <span className="font-bold" style={{ fontFamily: 'var(--st-font)' }}>{c.name}</span>
                  <span className="text-xs text-[var(--st-muted)]">{`${count} ${count === 1 ? 'item' : 'itens'}`}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </SectionFrame>
  )
}

function Info({ s }: { s: SectionOf<'info'> }) {
  const { info } = useStorefront()
  const h = todayHoursLabel(info)
  const items = [
    s.props.showHours && { icon: Clock, title: h.open ? 'Aberto agora' : info.acceptingOrders ? 'Fechado agora' : 'Pedidos pausados', text: h.label },
    s.props.showPickup && info.pickupEnabled && { icon: MapPin, title: 'Retirada', text: info.pickupAddress ?? 'No balcão' },
    s.props.showDelivery && info.deliveryEnabled && { icon: Truck, title: 'Entrega no bairro', text: `Taxa estimada ${brl(info.deliveryFeeCents)} (exemplo)` },
    s.props.showPrep && info.prepTimeMinutes > 0 && { icon: Clock, title: 'Preparo', text: `~${info.prepTimeMinutes} min` },
  ].filter(Boolean) as { icon: typeof Clock; title: string; text: string }[]
  if (!items.length) return null
  return (
    <SectionFrame section={s}>
      <ul className={cn(INNER, s.props.layout === 'cards' ? 'grid grid-cols-1 gap-3 @xl:grid-cols-2 @2xl:grid-cols-4' : 'flex flex-wrap gap-x-6 gap-y-3')}>
        {items.map((it) => (
          <li key={it.title} className={cn('flex items-start gap-3', s.props.layout === 'cards' && 'rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-4 ring-1 ring-[var(--st-border)]')}>
            <it.icon className="mt-0.5 size-5 shrink-0 text-[var(--st-accent)]" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{it.title}</span>
              <span className="text-sm text-[var(--st-muted)]">{it.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </SectionFrame>
  )
}

function CtaBanner({ s }: { s: SectionOf<'cta-banner'> }) {
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <div className="flex flex-col gap-4 rounded-[var(--st-radius-card)] bg-[var(--st-fg)] p-6 text-[var(--st-bg)] @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:p-8">
          <div className="flex flex-col gap-1">
            <Heading className="text-2xl">{s.props.headline}</Heading>
            {s.props.text && <p className="text-pretty leading-relaxed opacity-80">{s.props.text}</p>}
          </div>
          <CtaButton cta={s.props.cta} />
        </div>
      </div>
    </SectionFrame>
  )
}

function Testimonials({ s }: { s: SectionOf<'testimonials'> }) {
  const example = s.props.items.some((i) => /exemplo/i.test(i.name))
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <SectionTitle title={s.props.title} action={example ? <DemoTag>Depoimentos de exemplo</DemoTag> : undefined} />
        <ul className="grid gap-3 @2xl:grid-cols-3 @2xl:gap-5">
          {s.props.items.map((t, i) => (
            <li key={i} className="flex flex-col gap-3 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-5 ring-1 ring-[var(--st-border)]">
              <blockquote className="text-pretty leading-relaxed">{`“${t.text}”`}</blockquote>
              <p className="text-sm font-semibold text-[var(--st-muted)]">{t.name}</p>
            </li>
          ))}
        </ul>
      </div>
    </SectionFrame>
  )
}

function About({ s }: { s: SectionOf<'about'> }) {
  return (
    <SectionFrame section={s}>
      <div className={cn(INNER, 'flex max-w-3xl flex-col gap-3')}>
        <Heading className="text-2xl @2xl:text-3xl">{s.props.title}</Heading>
        <p className="text-pretty text-lg leading-relaxed text-[var(--st-muted)]">{s.props.text}</p>
      </div>
    </SectionFrame>
  )
}

function Faq({ s }: { s: SectionOf<'faq'> }) {
  return (
    <SectionFrame section={s}>
      <div className={cn(INNER, 'max-w-3xl')}>
        <SectionTitle title={s.props.title} />
        <div className="flex flex-col divide-y divide-[var(--st-border)] border-y border-[var(--st-border)]">
          {s.props.items.map((it, i) => (
            <details key={i} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                {it.q}
                <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="pt-2 text-pretty leading-relaxed text-[var(--st-muted)]">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </SectionFrame>
  )
}

const DEMO_PROFESSIONALS = [
  { id: 'demo-1', name: 'Marina' },
  { id: 'demo-2', name: 'Rafael' },
]

function Booking({ s }: { s: SectionOf<'booking'> }) {
  const { catalog, info, lines, setLines, go } = useStorefront()
  const services = catalog.products.filter((p) => p.kind === 'service')
  const pros = info.professionals.length ? info.professionals : DEMO_PROFESSIONALS
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const [proId, setProId] = useState<string>('any')
  const [dayOffset, setDayOffset] = useState(1)
  const [time, setTime] = useState<string | null>(null)
  const days = Array.from({ length: 6 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    const h = info.hours.find((x) => x.day === d.getDay())
    return { offset: i, date: d, closed: !h || h.closed, open: h?.open ?? '09:00', close: h?.close ?? '18:00' }
  })
  const day = days[dayOffset] ?? days[0]!
  const slots: string[] = []
  if (!day.closed) {
    const [oh, om] = day.open.split(':').map(Number) as [number, number]
    const [ch, cm] = day.close.split(':').map(Number) as [number, number]
    // Deterministic demo slots: every hour, skipping a few as "taken".
    for (let m = oh * 60 + om; m + 60 <= ch * 60 + cm; m += 60) if ((m / 60 + dayOffset) % 3 !== 0) slots.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  }
  const service = services.find((x) => x.id === serviceId)
  if (!services.length)
    return (
      <SectionFrame section={s}>
        <div className={INNER}>
          <SectionTitle title={s.props.title} />
          <p className="rounded-[var(--st-radius-card)] border border-dashed border-[var(--st-border)] p-6 text-center text-sm text-[var(--st-muted)]">Cadastre serviços no ERP (Agenda › Serviços) para liberar a solicitação de horário.</p>
        </div>
      </SectionFrame>
    )
  const submit = () => {
    if (!service || !time) return
    const when = `${day.date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${time}`
    const line = buildLine(service, { ...defaultSelection(service), notes: `Horário sugerido: ${when}${proId !== 'any' ? ` · com ${pros.find((p) => p.id === proId)?.name}` : ''}` })
    setLines([...lines.filter((l) => l.kind !== 'service'), line])
    go({ name: 'checkout', intent: 'booking' })
  }
  const chip = (active: boolean) => cn('rounded-[var(--st-radius)] px-3 py-2 text-sm font-semibold ring-1 disabled:cursor-not-allowed disabled:opacity-40', active ? 'bg-[var(--st-fg)] text-[var(--st-bg)] ring-[var(--st-fg)]' : 'ring-[var(--st-border)] hover:ring-[var(--st-accent)]')
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <div className="flex flex-col gap-5 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-5 ring-1 ring-[var(--st-border)] @2xl:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Heading className="text-2xl">{s.props.title}</Heading>
              <p className="text-pretty text-sm leading-relaxed text-[var(--st-muted)]">{s.props.subtitle}</p>
            </div>
            <DemoTag>Agenda de demonstração</DemoTag>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Serviço</legend>
            <div className="flex flex-wrap gap-2">
              {services.map((x) => (
                <button key={x.id} type="button" aria-pressed={serviceId === x.id} onClick={() => setServiceId(x.id)} className={chip(serviceId === x.id)}>
                  {x.name}
                  <span className="ml-2 font-normal opacity-70">{x.durationMin ? `${x.durationMin} min` : ''}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {s.props.showProfessionals && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Profissional</legend>
              <div className="flex flex-wrap gap-2">
                {[{ id: 'any', name: 'Sem preferência' }, ...pros].map((p) => (
                  <button key={p.id} type="button" aria-pressed={proId === p.id} onClick={() => setProId(p.id)} className={chip(proId === p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Dia</legend>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {days.map((d) => (
                <button
                  key={d.offset}
                  type="button"
                  disabled={d.closed}
                  aria-pressed={dayOffset === d.offset}
                  onClick={() => {
                    setDayOffset(d.offset)
                    setTime(null)
                  }}
                  className={cn(chip(dayOffset === d.offset), 'flex shrink-0 flex-col items-center px-4')}
                >
                  <span className="text-xs font-normal capitalize">{d.offset === 0 ? 'Hoje' : d.date.toLocaleDateString('pt-BR', { weekday: 'short' })}</span>
                  <span className="tabular">{d.date.getDate()}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Horário sugerido</legend>
            {slots.length ? (
              <div className="grid grid-cols-4 gap-2 @xl:grid-cols-6 @2xl:grid-cols-8">
                {slots.map((t) => (
                  <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)} className={cn(chip(time === t), 'tabular')}>
                    {t}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--st-muted)]">Fechado neste dia.</p>
            )}
          </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--st-border)] pt-4">
            <p className="text-sm">
              {service ? <span className="font-semibold">{`${service.name} · ${brl(service.priceCents)}`}</span> : null}
              <span className="block text-xs text-[var(--st-muted)]">Disponibilidade simulada. A loja confirma o horário pelo WhatsApp.</span>
            </p>
            <StoreButton onClick={submit} disabled={!service || !time}>
              Solicitar horário
            </StoreButton>
          </div>
        </div>
      </div>
    </SectionFrame>
  )
}

function Quote({ s }: { s: SectionOf<'quote'> }) {
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <div className="flex flex-col gap-4 rounded-[var(--st-radius-card)] border-2 border-[var(--st-fg)] p-6 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:p-8">
          <div className="flex max-w-xl flex-col gap-1">
            <Heading className="text-2xl">{s.props.title}</Heading>
            <p className="text-pretty leading-relaxed text-[var(--st-muted)]">{s.props.text}</p>
          </div>
          <CtaButton cta={s.props.cta} />
        </div>
      </div>
    </SectionFrame>
  )
}

function Gallery({ s }: { s: SectionOf<'gallery'> }) {
  const { catalog, openProduct } = useStorefront()
  const items = catalog.products.slice(0, 6)
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <SectionTitle title={s.props.title} />
        <ul className={cn('grid gap-2 @2xl:gap-4', s.props.layout === 'mosaic' ? 'grid-cols-2 @2xl:grid-cols-4 [&>li:first-child]:col-span-2 [&>li:first-child]:row-span-2' : 'grid-cols-3')}>
          {items.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => openProduct(p)} className="block h-full w-full overflow-hidden rounded-[var(--st-radius-card)]" aria-label={`Ver ${p.name}`}>
                <ProductArt product={p} className="h-full" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </SectionFrame>
  )
}

function Steps({ s }: { s: SectionOf<'steps'> }) {
  return (
    <SectionFrame section={s}>
      <div className={INNER}>
        <SectionTitle title={s.props.title} />
        <ol className="grid gap-3 @2xl:grid-cols-3 @2xl:gap-5">
          {s.props.items.map((it, i) => (
            <li key={i} className="flex gap-4 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-5 ring-1 ring-[var(--st-border)]">
              <span className="tabular flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--st-accent)] font-bold text-[var(--st-accent-fg)]">{i + 1}</span>
              <span className="flex flex-col gap-1">
                <span className="font-bold" style={{ fontFamily: 'var(--st-font)' }}>{it.title}</span>
                <span className="text-pretty text-sm leading-relaxed text-[var(--st-muted)]">{it.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </SectionFrame>
  )
}

export function RenderSection({ section }: { section: StoreSection }) {
  if (!section.enabled) return null
  switch (section.kind) {
    case 'announcement':
      return <Announcement s={section} />
    case 'hero':
      return <Hero s={section} />
    case 'category-nav':
      return <CategoryNav s={section} />
    case 'search':
      return <SearchSection s={section} />
    case 'product-grid':
      return <ProductGrid s={section} />
    case 'carousel':
      return <Carousel s={section} />
    case 'combos':
      return <Combos s={section} />
    case 'promo':
      return <Promo s={section} />
    case 'collections':
      return <Collections s={section} />
    case 'info':
      return <Info s={section} />
    case 'cta-banner':
      return <CtaBanner s={section} />
    case 'testimonials':
      return <Testimonials s={section} />
    case 'about':
      return <About s={section} />
    case 'faq':
      return <Faq s={section} />
    case 'booking':
      return <Booking s={section} />
    case 'quote':
      return <Quote s={section} />
    case 'gallery':
      return <Gallery s={section} />
    case 'steps':
      return <Steps s={section} />
    case 'whatsapp-float':
      return null
  }
}
