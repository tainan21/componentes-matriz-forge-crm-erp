'use client'

import { Clock, Plus } from 'lucide-react'
import { isQuickAdd, setQuantity } from '@/domain/store/cart'
import type { StoreProduct } from '@/domain/store/catalog'
import type { CardVariant } from '@/domain/store/sections'
import { cn } from '@matriz/react-utils'
import { ProductArt, brl, priceLabel, useStorefront } from './context'
import { Pill, QtyStepper, StoreButton } from './ui'

interface CardProps {
  product: StoreProduct
  variant: CardVariant
  showDescription?: boolean
  aspect?: 'square' | 'portrait' | 'landscape'
}

function Badges({ p }: { p: StoreProduct }) {
  const { words } = useStorefront()
  return (
    <span className="flex flex-wrap gap-1">
      {!p.available && <Pill tone="muted">Esgotado</Pill>}
      {p.compareAtCents && p.available && <Pill tone="accent">Oferta</Pill>}
      {p.kind === 'combo' && <Pill>Combo</Pill>}
      {p.leadTimeDays ? <Pill tone="muted">{`${p.leadTimeDays} dias de antecedência`}</Pill> : null}
      {p.personalization && words.add !== 'Personalizar' && <Pill tone="muted">Personalizável</Pill>}
    </span>
  )
}

function PriceLine({ p, className }: { p: StoreProduct; className?: string }) {
  return (
    <span className={cn('flex flex-wrap items-baseline gap-x-2', className)}>
      <span className="tabular font-bold">{priceLabel(p)}</span>
      {p.compareAtCents ? <s className="tabular text-xs text-[var(--st-muted)]">{brl(p.compareAtCents)}</s> : null}
    </span>
  )
}

/** Quick add (+) or a stepper when it's already in the cart; otherwise opens the configurator. */
function AddControl({ p, compact }: { p: StoreProduct; compact?: boolean }) {
  const { lines, setLines, quickAdd, openProduct, words } = useStorefront()
  if (!p.available) return null
  const line = isQuickAdd(p) ? lines.find((l) => l.productId === p.id && l.details.length === 0) : undefined
  if (line) return <QtyStepper size="sm" label={p.name} value={line.quantity} min={0} onChange={(v) => setLines(setQuantity(lines, line.key, v))} />
  if (compact)
    return (
      <button
        type="button"
        onClick={() => (isQuickAdd(p) ? quickAdd(p) : openProduct(p))}
        aria-label={isQuickAdd(p) ? `Adicionar ${p.name}` : `Escolher opções de ${p.name}`}
        className="flex size-9 items-center justify-center rounded-[var(--st-radius)] bg-[var(--st-accent)] text-[var(--st-accent-fg)] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--st-fg)]"
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    )
  const label = p.priceCents <= 0 ? 'Incluir no orçamento' : isQuickAdd(p) ? words.add : p.kind === 'service' ? 'Escolher horário' : words.add === 'Adicionar' ? 'Escolher' : words.add
  return (
    <StoreButton size="sm" onClick={() => (isQuickAdd(p) ? quickAdd(p) : openProduct(p))} aria-label={`${label}: ${p.name}`}>
      {label}
    </StoreButton>
  )
}

function OpenName({ p, className }: { p: StoreProduct; className?: string }) {
  const { openProduct } = useStorefront()
  return (
    <button type="button" onClick={() => openProduct(p)} className={cn('text-left font-semibold leading-snug hover:underline focus-visible:underline focus-visible:outline-none', className)}>
      {p.name}
    </button>
  )
}

function OpenArt({ p, aspect, className }: { p: StoreProduct; aspect?: CardProps['aspect']; className?: string }) {
  const { openProduct } = useStorefront()
  return (
    <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => openProduct(p)} className={cn('block w-full overflow-hidden', className)}>
      <ProductArt product={p} aspect={aspect} className={cn('transition-transform duration-300 hover:scale-[1.03] motion-reduce:transform-none', !p.available && 'grayscale')} />
    </button>
  )
}

export function ProductCard({ product: p, variant, showDescription, aspect = 'square' }: CardProps) {
  const desc = showDescription && p.description ? <p className="line-clamp-2 text-pretty text-sm leading-relaxed text-[var(--st-muted)]">{p.description}</p> : null

  if (variant === 'horizontal')
    return (
      <article className={cn('flex gap-3 rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] p-3', !p.available && 'opacity-70')}>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <OpenName p={p} />
          {desc}
          <Badges p={p} />
          <PriceLine p={p} className="mt-auto pt-1 text-sm" />
        </div>
        <div className="relative w-24 shrink-0 self-start @2xl:w-28">
          <OpenArt p={p} className="rounded-[var(--st-radius-card)]" />
          <span className="absolute -bottom-2 -right-2">
            <AddControl p={p} compact />
          </span>
        </div>
      </article>
    )

  if (variant === 'technical')
    return (
      <article className={cn('flex gap-3 rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] p-3', !p.available && 'opacity-70')}>
        <div className="w-18 shrink-0">
          <OpenArt p={p} className="rounded-[var(--st-radius-card)]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <OpenName p={p} className="text-sm" />
          {p.attributes?.length ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
              {p.attributes.slice(0, 3).map((a) => (
                <div key={a.label} className="contents">
                  <dt className="text-[var(--st-muted)]">{a.label}</dt>
                  <dd className="font-medium">{a.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {p.variants.length > 1 && <p className="text-xs text-[var(--st-muted)]">{`${p.variantLabel ?? 'Opções'}: ${p.variants.map((v) => v.label).join(' · ')}`}</p>}
          {p.stockNote && <p className="text-xs text-[var(--st-muted)]">{p.stockNote}</p>}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
            <PriceLine p={p} className="text-sm" />
            <AddControl p={p} />
          </div>
        </div>
      </article>
    )

  if (variant === 'service')
    return (
      <article className="flex flex-col gap-2 rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <OpenName p={p} />
          <span className="tabular shrink-0 font-bold">{brl(p.priceCents)}</span>
        </div>
        {desc}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-sm text-[var(--st-muted)]">
            <Clock className="size-4" aria-hidden="true" />
            {p.durationMin ? `${p.durationMin} min` : 'Duração a combinar'}
            {p.leadTimeDays ? ` · agende com ${p.leadTimeDays} dias` : ''}
          </span>
          <AddControl p={p} />
        </div>
      </article>
    )

  if (variant === 'editorial')
    return (
      <article className={cn('flex flex-col gap-2', !p.available && 'opacity-70')}>
        <OpenArt p={p} aspect={aspect === 'square' ? 'portrait' : aspect} className="rounded-[var(--st-radius-card)]" />
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="flex min-w-0 flex-col gap-1">
            <OpenName p={p} className="text-base" />
            {desc}
            <PriceLine p={p} className="text-sm" />
          </div>
          <AddControl p={p} compact />
        </div>
        <Badges p={p} />
      </article>
    )

  if (variant === 'large')
    return (
      <article className={cn('flex flex-col overflow-hidden rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)]', !p.available && 'opacity-70')}>
        <OpenArt p={p} aspect={aspect === 'square' ? 'landscape' : aspect} />
        <div className="flex flex-1 flex-col gap-2 p-4">
          <OpenName p={p} className="text-lg" />
          {desc}
          <Badges p={p} />
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
            <PriceLine p={p} />
            <AddControl p={p} />
          </div>
        </div>
      </article>
    )

  return (
    <article className={cn('flex flex-col overflow-hidden rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)]', !p.available && 'opacity-70')}>
      <div className="relative">
        <OpenArt p={p} aspect={aspect} />
        {p.compareAtCents && p.available ? (
          <span className="absolute left-2 top-2">
            <Pill tone="accent">Oferta</Pill>
          </span>
        ) : null}
        {!p.available && (
          <span className="absolute left-2 top-2">
            <Pill tone="muted">Esgotado</Pill>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <OpenName p={p} className="text-sm" />
        {desc}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <PriceLine p={p} className="text-sm" />
          <AddControl p={p} compact />
        </div>
      </div>
    </article>
  )
}
