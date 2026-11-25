'use client'

import { Clock, X } from 'lucide-react'
import { useId, useState } from 'react'
import { type CartSelection, addToCart, buildLine, defaultSelection, describeSelection, validateSelection } from '@/domain/store/cart'
import type { StoreProduct } from '@/domain/store/catalog'
import { cn } from '@matriz/react-utils'
import { Heading, ProductArt, brl, useStorefront } from './context'
import { DemoTag, QtyStepper, StoreButton } from './ui'

function Choice({ name, type, checked, disabled, onChange, label, extra }: { name: string; type: 'radio' | 'checkbox'; checked: boolean; disabled?: boolean; onChange: () => void; label: string; extra?: string }) {
  return (
    <label className={cn('flex cursor-pointer items-center gap-3 rounded-[var(--st-radius-card)] px-3 py-2.5 ring-1 transition-colors', checked ? 'bg-[var(--st-accent-soft)] ring-[var(--st-accent)]' : 'ring-[var(--st-border)] hover:ring-[var(--st-muted)]', disabled && 'cursor-not-allowed opacity-50')}>
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="size-4 accent-[var(--st-accent)]" />
      <span className="flex-1 text-sm font-medium">{label}</span>
      {extra && <span className="tabular text-sm text-[var(--st-muted)]">{extra}</span>}
    </label>
  )
}

export function ProductSheet({ product: p, onClose }: { product: StoreProduct; onClose: () => void }) {
  const { lines, setLines, setCartOpen, notify, config, words } = useStorefront()
  const uid = useId()
  const [sel, setSel] = useState<CartSelection>(() => defaultSelection(p))
  const [qty, setQty] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { unitPriceCents } = describeSelection(p, sel)
  const plus = (c: number) => (c > 0 ? `+ ${brl(c)}` : undefined)

  const submit = () => {
    const errs = validateSelection(p, sel)
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      document.getElementById(`${uid}-${first}`)?.scrollIntoView({ block: 'center' })
      return
    }
    const { lines: next, capped } = addToCart(lines, buildLine(p, sel, qty))
    setLines(next)
    notify(capped ? 'Limite de quantidade atingido: ajustamos o carrinho.' : `${p.name} adicionado.`)
    onClose()
    if (config.layout.cart === 'drawer') setCartOpen(true)
  }

  const err = (k: string) =>
    errors[k] ? (
      <p id={`${uid}-${k}-msg`} role="alert" className="text-sm font-semibold text-[var(--st-accent)]">
        {errors[k]}
      </p>
    ) : null

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center @2xl:items-center @2xl:p-8">
      <button type="button" aria-label="Fechar" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-[color-mix(in_oklab,var(--st-fg)_45%,transparent)]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="relative flex max-h-[92%] w-full flex-col overflow-hidden rounded-t-[min(var(--st-radius),28px)] bg-[var(--st-bg)] shadow-2xl @2xl:max-h-full @2xl:max-w-4xl @2xl:flex-row @2xl:rounded-[var(--st-radius-card)]"
      >
        <button type="button" autoFocus onClick={onClose} aria-label="Fechar detalhes" className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full bg-[var(--st-bg)] ring-1 ring-[var(--st-border)]">
          <X className="size-4" aria-hidden="true" />
        </button>
        <div className="max-h-56 shrink-0 overflow-hidden @2xl:max-h-none @2xl:w-5/12">
          <ProductArt product={p} className="h-full" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5 @2xl:p-7">
            <div className="flex flex-col gap-2 pr-10">
              <Heading as="h3" className="text-2xl">
                <span id={`${uid}-title`}>{p.name}</span>
              </Heading>
              {p.description && <p className="text-pretty leading-relaxed text-[var(--st-muted)]">{p.description}</p>}
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {p.leadTimeDays ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Clock className="size-4" aria-hidden="true" />
                    {`Encomende com ${p.leadTimeDays} dias de antecedência`}
                  </span>
                ) : null}
                {p.durationMin ? <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{`${p.durationMin} min`}</span> : null}
                {p.stockNote && <DemoTag>{p.stockNote}</DemoTag>}
              </div>
              {p.attributes?.length ? (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-3 text-sm">
                  {p.attributes.map((a) => (
                    <div key={a.label} className="contents">
                      <dt className="text-[var(--st-muted)]">{a.label}</dt>
                      <dd className="font-medium">{a.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>

            {p.variants.length > 1 && (
              <fieldset id={`${uid}-variant`} className="flex flex-col gap-2" aria-describedby={errors.variant ? `${uid}-variant-msg` : undefined}>
                <legend className="mb-2 font-semibold">{`${p.variantLabel ?? 'Opção'} · obrigatório`}</legend>
                <div className="grid grid-cols-2 gap-2 @xl:grid-cols-3">
                  {p.variants.map((v) => (
                    <Choice key={v.id} name={`${uid}-variant`} type="radio" checked={sel.variantId === v.id} disabled={!v.available} onChange={() => setSel({ ...sel, variantId: v.id })} label={v.available ? v.label : `${v.label} (esgotado)`} extra={new Set(p.variants.map((x) => x.priceCents)).size > 1 ? brl(v.priceCents) : undefined} />
                  ))}
                </div>
                {err('variant')}
              </fieldset>
            )}

            {p.combo?.slots.map((slot) => (
              <fieldset key={slot.id} id={`${uid}-slot:${slot.id}`} className="flex flex-col gap-2">
                <legend className="mb-2 font-semibold">{`${slot.label} · escolha 1`}</legend>
                {slot.choices.map((c) => (
                  <Choice key={c.id} name={`${uid}-slot-${slot.id}`} type="radio" checked={sel.combo[slot.id] === c.id} onChange={() => setSel({ ...sel, combo: { ...sel.combo, [slot.id]: c.id } })} label={c.label} extra={plus(c.priceCents)} />
                ))}
                {err(`slot:${slot.id}`)}
              </fieldset>
            ))}

            {p.optionGroups.map((g) => {
              const chosen = sel.options[g.id] ?? []
              const single = g.max === 1
              return (
                <fieldset key={g.id} id={`${uid}-group:${g.id}`} className="flex flex-col gap-2">
                  <legend className="mb-2 flex w-full items-center justify-between gap-2 font-semibold">
                    <span>{g.label}</span>
                    <span className="text-xs font-normal text-[var(--st-muted)]">{g.min > 0 ? (single ? 'obrigatório' : `escolha de ${g.min} a ${g.max}`) : single ? 'opcional' : `até ${g.max} · ${chosen.length}/${g.max}`}</span>
                  </legend>
                  {g.options.map((o) => {
                    const on = chosen.includes(o.id)
                    return (
                      <Choice
                        key={o.id}
                        name={`${uid}-g-${g.id}`}
                        type={single ? 'radio' : 'checkbox'}
                        checked={on}
                        disabled={!single && !on && chosen.length >= g.max}
                        onChange={() => setSel({ ...sel, options: { ...sel.options, [g.id]: single ? (on && g.min === 0 ? [] : [o.id]) : on ? chosen.filter((x) => x !== o.id) : [...chosen, o.id] } })}
                        label={o.label}
                        extra={plus(o.priceCents)}
                      />
                    )
                  })}
                  {err(`group:${g.id}`)}
                </fieldset>
              )
            })}

            {p.personalization && (
              <div id={`${uid}-personalization`} className="flex flex-col gap-1.5">
                <label htmlFor={`${uid}-pers`} className="font-semibold">
                  {`${p.personalization.label}${p.personalization.required ? ' · obrigatório' : ''}`}
                </label>
                <input
                  id={`${uid}-pers`}
                  value={sel.personalization ?? ''}
                  maxLength={p.personalization.maxLength}
                  placeholder={p.personalization.placeholder}
                  aria-invalid={errors.personalization ? true : undefined}
                  onChange={(e) => setSel({ ...sel, personalization: e.target.value })}
                  className="h-11 rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-surface)] px-3 outline-none focus:border-[var(--st-accent)]"
                />
                <span className="tabular self-end text-xs text-[var(--st-muted)]">{`${(sel.personalization ?? '').length}/${p.personalization.maxLength}`}</span>
                {err('personalization')}
              </div>
            )}

            {config.commerce.orderNotes && p.kind !== 'service' && (
              <div id={`${uid}-notes`} className="flex flex-col gap-1.5">
                <label htmlFor={`${uid}-obs`} className="font-semibold">
                  Observação <span className="font-normal text-[var(--st-muted)]">(opcional)</span>
                </label>
                <textarea id={`${uid}-obs`} rows={2} maxLength={140} value={sel.notes ?? ''} onChange={(e) => setSel({ ...sel, notes: e.target.value })} placeholder="Ex.: sem cebola" className="rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--st-accent)]" />
                {err('notes')}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-[var(--st-border)] bg-[var(--st-bg)] p-4">
            {p.kind !== 'service' && <QtyStepper value={qty} onChange={(v) => setQty(Math.max(1, Math.min(99, v)))} label={p.name} />}
            <StoreButton full size="lg" onClick={submit} disabled={!p.available}>
              {!p.available ? 'Indisponível' : p.priceCents <= 0 && unitPriceCents <= 0 ? 'Incluir no orçamento' : `${p.kind === 'service' ? 'Escolher' : words.add} · ${brl(unitPriceCents * (p.kind === 'service' ? 1 : qty))}`}
            </StoreButton>
          </div>
        </div>
      </div>
    </div>
  )
}
