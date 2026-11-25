'use client'

import { ShoppingBag, Ticket, Trash2, X } from 'lucide-react'
import { useId, useState } from 'react'
import { cartTotals, evaluateCoupon, setQuantity } from '@/domain/store/cart'
import { cn } from '@matriz/react-utils'
import { Heading, brl, useStorefront } from './context'
import { QtyStepper, StoreButton } from './ui'

export function CouponField() {
  const { config, lines, couponCode, setCouponCode, coupon } = useStorefront()
  const uid = useId()
  const [draft, setDraft] = useState(couponCode)
  const [touched, setTouched] = useState(false)
  if (!config.commerce.coupons.length) return null
  const preview = touched && draft ? evaluateCoupon(draft, config.commerce.coupons, lines) : coupon
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${uid}-c`} className="flex items-center gap-1.5 text-sm font-semibold">
        <Ticket className="size-4" aria-hidden="true" />
        Cupom
      </label>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setTouched(true)
          setCouponCode(draft)
        }}
      >
        <input id={`${uid}-c`} value={draft} onChange={(e) => setDraft(e.target.value.toUpperCase())} placeholder="Código" autoComplete="off" aria-describedby={`${uid}-m`} className="h-10 min-w-0 flex-1 rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-bg)] px-3 font-mono text-sm uppercase outline-none focus:border-[var(--st-accent)]" />
        {couponCode ? (
          <StoreButton
            size="sm"
            variant="outline"
            onClick={() => {
              setCouponCode('')
              setDraft('')
              setTouched(false)
            }}
          >
            Remover
          </StoreButton>
        ) : (
          <StoreButton type="submit" size="sm" variant="soft">
            Aplicar
          </StoreButton>
        )}
      </form>
      <p id={`${uid}-m`} aria-live="polite" className="text-xs">
        {preview ? preview.ok ? <span className="font-semibold">{`${preview.coupon.label}: −${brl(preview.discountCents)}`}</span> : <span className="text-[var(--st-muted)]">{preview.reason}</span> : <span className="text-[var(--st-muted)]">Cupons desta loja são de demonstração.</span>}
      </p>
    </div>
  )
}

export function CartPanel({ onClose }: { onClose: () => void }) {
  const { lines, setLines, coupon, go, words, config } = useStorefront()
  const uid = useId()
  const totals = cartTotals(lines, { coupon })
  const intent = config.commerce.flow === 'quote' ? 'quote' : config.commerce.flow === 'booking' ? 'booking' : 'order'
  return (
    <div className="absolute inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Fechar" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-[color-mix(in_oklab,var(--st-fg)_45%,transparent)]" />
      <aside role="dialog" aria-modal="true" aria-labelledby={`${uid}-t`} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="relative flex h-full w-full flex-col bg-[var(--st-bg)] shadow-2xl @xl:max-w-md">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--st-border)] p-4">
          <Heading as="h2" className="text-xl">
            <span id={`${uid}-t`}>{words.cart}</span>
          </Heading>
          <button type="button" autoFocus onClick={onClose} aria-label={`Fechar ${words.cart.toLowerCase()}`} className="flex size-9 items-center justify-center rounded-full ring-1 ring-[var(--st-border)]">
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-[var(--st-accent-soft)] text-[var(--st-accent)]">
              <ShoppingBag className="size-6" aria-hidden="true" />
            </span>
            <p className="font-semibold">{`${words.cart} vazia por enquanto`}</p>
            <p className="max-w-xs text-sm text-[var(--st-muted)]">Escolha um produto para começar.</p>
            <StoreButton
              onClick={() => {
                onClose()
                go({ name: 'catalog', categoryId: null, query: '' })
              }}
            >
              Ver produtos
            </StoreButton>
          </div>
        ) : (
          <>
            <ul className="flex flex-1 flex-col divide-y divide-[var(--st-border)] overflow-y-auto px-4">
              {lines.map((l) => (
                <li key={l.key} className="flex flex-col gap-2 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">
                        {l.name}
                        {l.variantLabel && <span className="font-normal text-[var(--st-muted)]">{` · ${l.variantLabel}`}</span>}
                      </p>
                      {l.details.map((d) => (
                        <p key={d.label} className="text-xs text-[var(--st-muted)]">{`${d.label}: ${d.value}`}</p>
                      ))}
                      {l.notes && <p className="text-xs italic text-[var(--st-muted)]">{l.notes}</p>}
                    </div>
                    <span className="tabular shrink-0 text-sm font-semibold">{l.unitPriceCents > 0 ? brl(l.unitPriceCents * l.quantity) : 'a combinar'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    {l.kind === 'service' ? <span className="text-xs text-[var(--st-muted)]">1 atendimento</span> : <QtyStepper size="sm" value={l.quantity} min={0} label={l.name} onChange={(v) => setLines(setQuantity(lines, l.key, v))} />}
                    <button type="button" onClick={() => setLines(lines.filter((x) => x.key !== l.key))} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--st-muted)] hover:text-[var(--st-fg)]">
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="flex flex-col gap-4 border-t border-[var(--st-border)] p-4">
              <CouponField />
              <dl className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--st-muted)]">Subtotal</dt>
                  <dd className="tabular">{brl(totals.subtotalCents)}</dd>
                </div>
                {totals.discountCents > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[var(--st-muted)]">Desconto</dt>
                    <dd className="tabular">{`−${brl(totals.discountCents)}`}</dd>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold">
                  <dt>Total</dt>
                  <dd className="tabular">{brl(totals.totalCents)}</dd>
                </div>
              </dl>
              <StoreButton
                full
                size="lg"
                onClick={() => {
                  onClose()
                  go({ name: 'checkout', intent })
                }}
              >
                {words.checkout}
              </StoreButton>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}

/** Persistent cart entry points; which one shows depends on the template layout. */
export function CartTrigger() {
  const { lines, coupon, config, setCartOpen, words, view } = useStorefront()
  const totals = cartTotals(lines, { coupon })
  if (view.name === 'checkout' || view.name === 'confirmation' || totals.items === 0) return null
  if (config.layout.cart === 'bar')
    return (
      <div className={cn('pointer-events-none absolute inset-x-0 z-30 p-3 @2xl:hidden', config.nav.style === 'floating' ? 'bottom-17' : 'bottom-16')}>
        <button type="button" onClick={() => setCartOpen(true)} className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-[var(--st-radius)] bg-[var(--st-accent)] px-4 py-3 text-[var(--st-accent-fg)] shadow-xl">
          <span className="tabular flex size-7 items-center justify-center rounded-full bg-[var(--st-accent-fg)] text-xs font-bold text-[var(--st-accent)]">{totals.items}</span>
          <span className="font-semibold">{`Ver ${words.cart.toLowerCase()}`}</span>
          <span className="tabular font-bold">{brl(totals.totalCents)}</span>
        </button>
      </div>
    )
  if (config.layout.cart === 'floating')
    return (
      <button type="button" onClick={() => setCartOpen(true)} aria-label={`Abrir ${words.cart.toLowerCase()}: ${totals.items} itens, ${brl(totals.totalCents)}`} className={cn('absolute right-4 z-30 flex @2xl:bottom-4', config.layout.mobileNav === 'bottom' ? 'bottom-18' : 'bottom-4', 'flex items-center gap-2 rounded-full bg-[var(--st-fg)] py-3 pl-4 pr-5 text-[var(--st-bg)] shadow-xl')}>
        <ShoppingBag className="size-5" aria-hidden="true" />
        <span className="tabular text-sm font-bold">{`${totals.items} · ${brl(totals.totalCents)}`}</span>
      </button>
    )
  return null
}
