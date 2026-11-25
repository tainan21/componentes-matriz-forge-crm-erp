'use client'

import { ArrowLeft, Check, CircleAlert, Copy, ExternalLink, MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { useId, useState } from 'react'
import { cartTotals } from '@/domain/store/cart'
import { FULFILLMENT_LABEL, type FulfillmentKind, type OrderHandoff, PAYMENT_LABEL, type PaymentChoice, buildWhatsAppMessage, normalizeWhatsApp, whatsappLink } from '@/domain/store/whatsapp'
import { cn } from '@matriz/react-utils'
import { Heading, type Intent, brl, useStorefront } from './context'
import { CouponField } from './cart'
import { INNER } from './sections'
import { DemoTag, StoreButton } from './ui'

const field = 'h-11 w-full rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-surface)] px-3 outline-none focus:border-[var(--st-accent)] aria-[invalid=true]:border-[var(--st-accent)]'

function Summary() {
  const { lines, coupon, info } = useStorefront()
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {lines.map((l) => (
        <li key={l.key} className="flex justify-between gap-3">
          <span className="min-w-0">
            <span className="font-semibold">{`${l.quantity}× ${l.name}`}</span>
            {l.variantLabel && <span className="text-[var(--st-muted)]">{` · ${l.variantLabel}`}</span>}
            {l.details.length > 0 && <span className="block truncate text-xs text-[var(--st-muted)]">{l.details.map((d) => d.value).join(' · ')}</span>}
          </span>
          <span className="tabular shrink-0">{l.unitPriceCents > 0 ? brl(l.unitPriceCents * l.quantity) : 'a combinar'}</span>
        </li>
      ))}
      {coupon?.ok && <li className="flex justify-between text-[var(--st-muted)]"><span>{`Cupom ${coupon.coupon.code}`}</span><span className="tabular">{`−${brl(coupon.discountCents)}`}</span></li>}
      {!lines.length && <li className="text-[var(--st-muted)]">{info.name} responde com o orçamento.</li>}
    </ul>
  )
}

export function CheckoutView({ intent }: { intent: Intent }) {
  const { lines, coupon, info, config, go, words, setCartOpen, catalog } = useStorefront()
  const uid = useId()
  const available: FulfillmentKind[] =
    intent === 'booking'
      ? ['booking']
      : config.commerce.fulfillment.filter((f) => (f === 'pickup' ? info.pickupEnabled : f === 'delivery' ? info.deliveryEnabled : f !== 'booking'))
  const kinds = available.length ? available : (['pickup'] as FulfillmentKind[])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [kind, setKind] = useState<FulfillmentKind>(kinds[0] as FulfillmentKind)
  const [address, setAddress] = useState('')
  const [when, setWhen] = useState('')
  const [payment, setPayment] = useState<PaymentChoice>(config.commerce.payments.find((p) => p !== 'online_demo') ?? 'pix')
  const [changeFor, setChangeFor] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const leadDays = Math.max(0, ...lines.map((l) => catalog.products.find((p) => p.id === l.productId)?.leadTimeDays ?? 0))
  const minDate = (() => {
    const d = new Date()
    d.setDate(d.getDate() + leadDays)
    return d.toISOString().slice(0, 10)
  })()
  const fee = kind === 'delivery' ? info.deliveryFeeCents : 0
  const totals = cartTotals(lines, { coupon, feeCents: fee })
  const title = intent === 'quote' ? 'Pedir orçamento' : intent === 'booking' ? 'Solicitar horário' : words.checkout

  const submit = () => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Informe seu nome.'
    if (phone && !normalizeWhatsApp(phone)) e.phone = 'Telefone com DDD, só números.'
    if (kind === 'delivery' && address.trim().length < 6) e.address = 'Informe o endereço de entrega.'
    if (kind === 'order' && !when) e.when = 'Escolha a data da encomenda.'
    if (intent === 'quote' && !lines.length && notes.trim().length < 10) e.notes = 'Descreva o que você precisa (pelo menos 10 caracteres).'
    if (intent !== 'quote' && !lines.length) e.lines = 'Adicione pelo menos um item.'
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) {
      document.getElementById(`${uid}-${first}`)?.focus()
      return
    }
    const handoff: OrderHandoff = {
      reference: `DEMO-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      storeName: info.name,
      customer: { name: name.trim(), phone: phone.trim() || undefined },
      lines,
      totals,
      couponCode: coupon?.ok ? coupon.coupon.code : undefined,
      fulfillment: { kind, address: kind === 'delivery' ? address.trim() : undefined, when: when ? (kind === 'order' ? new Date(`${when}T12:00:00`).toLocaleDateString('pt-BR') : when) : undefined },
      payment,
      changeFor: payment === 'cash' && changeFor ? changeFor : undefined,
      notes: notes.trim() || undefined,
      intent,
    }
    go({ name: 'confirmation', handoff, erpOrderNumber: null })
  }

  const err = (k: string) => (errors[k] ? <p id={`${uid}-${k}-m`} className="text-sm font-semibold text-[var(--st-accent)]">{errors[k]}</p> : null)
  const radio = (active: boolean) => cn('flex cursor-pointer items-center gap-3 rounded-[var(--st-radius-card)] px-3 py-3 text-sm ring-1', active ? 'bg-[var(--st-accent-soft)] ring-[var(--st-accent)]' : 'ring-[var(--st-border)]')

  return (
    <div className={cn(INNER, 'flex flex-col gap-6 py-6 @2xl:py-10')}>
      <button type="button" onClick={() => (lines.length ? setCartOpen(true) : go({ name: 'page', page: 'home' }))} className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[var(--st-muted)] hover:text-[var(--st-fg)]">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {lines.length ? `Voltar para ${words.cart.toLowerCase()}` : 'Voltar à loja'}
      </button>
      <div className="flex flex-wrap items-center gap-3">
        <Heading as="h1" className="text-3xl">{title}</Heading>
        <DemoTag>Sem pagamento online</DemoTag>
      </div>
      {!info.acceptingOrders && (
        <p className="flex items-start gap-2 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-3 text-sm ring-1 ring-[var(--st-border)]">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Os pedidos online estão pausados na operação da loja. Nesta prévia você ainda pode montar a mensagem.
        </p>
      )}
      <div className="grid gap-8 @2xl:grid-cols-[1fr_22rem]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="flex flex-col gap-6"
        >
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-lg font-bold">Seus dados</legend>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${uid}-name`} className="text-sm font-semibold">Nome</label>
              <input id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? `${uid}-name-m` : undefined} className={field} />
              {err('name')}
            </div>
            {config.commerce.askCustomerPhone && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${uid}-phone`} className="text-sm font-semibold">
                  WhatsApp <span className="font-normal text-[var(--st-muted)]">(opcional)</span>
                </label>
                <input id={`${uid}-phone`} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(11) 98888-7777" aria-invalid={!!errors.phone} className={field} />
                {err('phone')}
              </div>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-lg font-bold">Atendimento</legend>
            {kinds.map((k) => (
              <label key={k} className={radio(kind === k)}>
                <input type="radio" name={`${uid}-k`} checked={kind === k} onChange={() => setKind(k)} className="size-4 accent-[var(--st-accent)]" />
                <span className="flex-1 font-semibold">{FULFILLMENT_LABEL[k]}</span>
                <span className="text-xs text-[var(--st-muted)]">{k === 'delivery' ? `taxa estimada ${brl(info.deliveryFeeCents)}` : k === 'pickup' ? `~${info.prepTimeMinutes} min` : ''}</span>
              </label>
            ))}
            {!available.length && <p className="text-xs text-[var(--st-muted)]">Retirada e entrega estão desligadas na operação da loja: usando retirada como padrão da demonstração.</p>}
            {kind === 'pickup' && info.pickupAddress && <p className="text-sm text-[var(--st-muted)]">{`Retirada em ${info.pickupAddress}. ${info.pickupInstructions}`}</p>}
            {kind === 'delivery' && (
              <div className="flex flex-col gap-1.5 pt-2">
                <label htmlFor={`${uid}-address`} className="text-sm font-semibold">Endereço de entrega</label>
                <input id={`${uid}-address`} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" aria-invalid={!!errors.address} className={field} />
                {err('address')}
                <p className="text-xs text-[var(--st-muted)]">Frete real e área de entrega ficam para a integração de logística.</p>
              </div>
            )}
            {kind === 'order' && (
              <div className="flex flex-col gap-1.5 pt-2">
                <label htmlFor={`${uid}-when`} className="text-sm font-semibold">Data desejada</label>
                <input id={`${uid}-when`} type="date" min={minDate} value={when} onChange={(e) => setWhen(e.target.value)} aria-invalid={!!errors.when} className={field} />
                {err('when')}
              </div>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-lg font-bold">Pagamento</legend>
            {config.commerce.payments.map((p) => {
              const disabled = p === 'online_demo'
              return (
                <label key={p} className={cn(radio(payment === p), disabled && 'cursor-not-allowed opacity-60')}>
                  <input type="radio" name={`${uid}-p`} checked={payment === p} disabled={disabled} onChange={() => setPayment(p)} className="size-4 accent-[var(--st-accent)]" />
                  <span className="flex-1 font-semibold">{PAYMENT_LABEL[p]}</span>
                  {disabled && <DemoTag>Em breve</DemoTag>}
                </label>
              )
            })}
            {payment === 'cash' && (
              <div className="flex flex-col gap-1.5 pt-2">
                <label htmlFor={`${uid}-change`} className="text-sm font-semibold">Troco para <span className="font-normal text-[var(--st-muted)]">(opcional)</span></label>
                <input id={`${uid}-change`} value={changeFor} onChange={(e) => setChangeFor(e.target.value)} inputMode="decimal" placeholder="R$ 100" className={field} />
              </div>
            )}
            <p className="text-xs text-[var(--st-muted)]">O pagamento é combinado com a loja. Nada é cobrado aqui.</p>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-notes`} className="text-lg font-bold">
              {intent === 'quote' ? 'O que você precisa?' : 'Observações'} {intent !== 'quote' && <span className="text-sm font-normal text-[var(--st-muted)]">(opcional)</span>}
            </label>
            <textarea id={`${uid}-notes`} rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} aria-invalid={!!errors.notes} placeholder={intent === 'quote' ? 'Quantidades, medidas, prazo…' : 'Algo que a loja precisa saber?'} className="rounded-[var(--st-radius-card)] border border-[var(--st-border)] bg-[var(--st-surface)] px-3 py-2 outline-none focus:border-[var(--st-accent)]" />
            {err('notes')}
          </div>
          {err('lines')}
          <StoreButton type="submit" size="lg" full icon={<MessageCircle className="size-5" aria-hidden="true" />}>
            Revisar mensagem
          </StoreButton>
        </form>

        <aside className="flex h-fit flex-col gap-4 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-5 ring-1 ring-[var(--st-border)] @2xl:sticky @2xl:top-4">
          <Heading as="h2" className="text-lg">Resumo</Heading>
          <Summary />
          {lines.length > 0 && <CouponField />}
          <dl className="flex flex-col gap-1 border-t border-[var(--st-border)] pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-[var(--st-muted)]">Subtotal</dt><dd className="tabular">{brl(totals.subtotalCents)}</dd></div>
            {totals.discountCents > 0 && <div className="flex justify-between"><dt className="text-[var(--st-muted)]">Desconto</dt><dd className="tabular">{`−${brl(totals.discountCents)}`}</dd></div>}
            {totals.feeCents > 0 && <div className="flex justify-between"><dt className="text-[var(--st-muted)]">Entrega (estimada)</dt><dd className="tabular">{brl(totals.feeCents)}</dd></div>}
            <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd className="tabular">{brl(totals.totalCents)}</dd></div>
          </dl>
          {intent !== 'order' && <p className="text-xs text-[var(--st-muted)]">Valores e disponibilidade a confirmar pela loja.</p>}
        </aside>
      </div>
    </div>
  )
}

export function ConfirmationView({ handoff, erpOrderNumber }: { handoff: OrderHandoff; erpOrderNumber: number | null }) {
  const { info, erp, go, setLines, setCouponCode, catalog } = useStorefront()
  const [copied, setCopied] = useState(false)
  const [orderNo, setOrderNo] = useState<number | null>(erpOrderNumber)
  const message = buildWhatsAppMessage(handoff)
  const link = whatsappLink(info.whatsapp, message)
  const erpEligible = erp && catalog.source === 'erp' && handoff.lines.length > 0 && handoff.lines.every((l) => l.erpProductId && l.variantId && l.kind !== 'service')
  const done = () => {
    setLines([])
    setCouponCode('')
    go({ name: 'page', page: 'home' })
  }
  return (
    <div className={cn(INNER, 'flex max-w-3xl flex-col gap-6 py-6 @2xl:py-10')}>
      <div className="flex flex-col gap-2">
        <span className="flex size-12 items-center justify-center rounded-full bg-[var(--st-accent)] text-[var(--st-accent-fg)]">
          <Check className="size-6" aria-hidden="true" />
        </span>
        <Heading as="h1" className="text-3xl">{handoff.intent === 'booking' ? 'Solicitação pronta' : handoff.intent === 'quote' ? 'Orçamento pronto para enviar' : 'Pedido pronto para enviar'}</Heading>
        <p className="text-pretty leading-relaxed text-[var(--st-muted)]">
          {`Nada foi enviado ainda. Toque em “Enviar pelo WhatsApp” para mandar a mensagem para ${info.name}; a loja confirma valores, prazo e pagamento por lá.`}
        </p>
        <p className="font-mono text-xs text-[var(--st-muted)]">{`Ref. ${handoff.reference}`}</p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Mensagem</p>
        <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-4 font-sans text-sm leading-relaxed ring-1 ring-[var(--st-border)]">{message}</pre>
      </div>

      <div className="flex flex-col gap-3 @xl:flex-row @xl:flex-wrap">
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-13 items-center justify-center gap-2 rounded-[var(--st-radius)] bg-[var(--st-accent)] px-6 font-semibold text-[var(--st-accent-fg)] hover:brightness-95">
            <MessageCircle className="size-5" aria-hidden="true" />
            Enviar pelo WhatsApp
            <ExternalLink className="size-4 opacity-70" aria-hidden="true" />
          </a>
        ) : (
          <p className="flex items-start gap-2 rounded-[var(--st-radius-card)] bg-[var(--st-surface)] p-3 text-sm ring-1 ring-[var(--st-border)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            A loja ainda não tem um WhatsApp válido (ERP › Loja › Endereços e contato). Copie a mensagem para enviar por outro canal.
          </p>
        )}
        <StoreButton
          variant="outline"
          size="lg"
          onClick={() => void navigator.clipboard?.writeText(message).then(() => setCopied(true), () => setCopied(false))}
          icon={copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        >
          {copied ? 'Copiada' : 'Copiar mensagem'}
        </StoreButton>
      </div>

      <div className="flex flex-col gap-2 rounded-[var(--st-radius-card)] border border-dashed border-[var(--st-border)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">Visualização no ERP</p>
          <DemoTag />
        </div>
        {orderNo ? (
          <p className="text-sm">
            {`Pedido #${orderNo} criado no ERP como demonstração (não conta como venda, não baixa estoque). `}
            <Link href="/erp/orders" className="font-semibold underline underline-offset-4">
              Ver em Pedidos
            </Link>
          </p>
        ) : erpEligible ? (
          <>
            <p className="text-sm text-[var(--st-muted)]">Veja como este pedido chegaria na fila do ERP. Fica só neste navegador.</p>
            <StoreButton variant="soft" className="w-fit" onClick={() => setOrderNo(erp.create(handoff))}>
              Registrar pedido de demonstração
            </StoreButton>
          </>
        ) : (
          <p className="text-sm text-[var(--st-muted)]">{catalog.source === 'sample' ? 'Produtos de exemplo não viram pedido no ERP. Troque para “Seus produtos” para ver o pedido na fila.' : 'Serviços e orçamentos seguem pelo WhatsApp; a agenda real chega com a integração.'}</p>
        )}
      </div>

      <StoreButton variant="ghost" className="w-fit" onClick={done} icon={<ArrowLeft className="size-4" aria-hidden="true" />}>
        Voltar à loja
      </StoreButton>
    </div>
  )
}
