import type { CartLine, CartTotals } from './cart'

/**
 * Order → WhatsApp message. The link is opened only by an explicit click; nothing is sent
 * automatically. When there's no valid number, the UI falls back to copying the summary.
 */

export type FulfillmentKind = 'pickup' | 'delivery' | 'order' | 'booking'
export type PaymentChoice = 'pix' | 'cash' | 'card_on_delivery' | 'online_demo'

export const FULFILLMENT_LABEL: Record<FulfillmentKind, string> = {
  pickup: 'Retirada no local',
  delivery: 'Entrega local',
  order: 'Encomenda / sob pedido',
  booking: 'Agendamento',
}

export const PAYMENT_LABEL: Record<PaymentChoice, string> = {
  pix: 'Pix na hora do atendimento',
  cash: 'Dinheiro',
  card_on_delivery: 'Cartão na entrega/retirada',
  online_demo: 'Pagamento online (demonstração)',
}

export interface OrderHandoff {
  reference: string
  storeName: string
  customer: { name: string; phone?: string }
  lines: CartLine[]
  totals: CartTotals
  couponCode?: string
  fulfillment: { kind: FulfillmentKind; address?: string; when?: string }
  payment: PaymentChoice
  changeFor?: string
  notes?: string
  /** For quotes/bookings the store confirms price and time: say so in the message. */
  intent: 'order' | 'quote' | 'booking'
}

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function buildWhatsAppMessage(o: OrderHandoff): string {
  const title = o.intent === 'quote' ? 'Pedido de orçamento' : o.intent === 'booking' ? 'Solicitação de horário' : 'Novo pedido'
  const out: string[] = [`*${title} · ${o.storeName}*`, `Ref.: ${o.reference}`, '', `*Cliente:* ${o.customer.name}${o.customer.phone ? ` · ${o.customer.phone}` : ''}`, '', '*Itens*']
  for (const l of o.lines) {
    out.push(`• ${l.quantity}× ${l.name}${l.variantLabel ? ` (${l.variantLabel})` : ''} — ${l.unitPriceCents > 0 ? brl(l.unitPriceCents * l.quantity) : 'a combinar'}`)
    for (const d of l.details) out.push(`   ${d.label}: ${d.value}${d.priceCents > 0 ? ` (+${brl(d.priceCents)})` : ''}`)
    if (l.notes) out.push(`   Obs.: ${l.notes}`)
  }
  out.push('', `Subtotal: ${brl(o.totals.subtotalCents)}`)
  if (o.totals.discountCents > 0) out.push(`Desconto${o.couponCode ? ` (${o.couponCode})` : ''}: −${brl(o.totals.discountCents)}`)
  if (o.totals.feeCents > 0) out.push(`Taxa de entrega (estimada): ${brl(o.totals.feeCents)}`)
  out.push(`*Total: ${brl(o.totals.totalCents)}*`)
  if (o.intent !== 'order') out.push('_Valores e disponibilidade a confirmar pela loja._')
  out.push('', `*Atendimento:* ${FULFILLMENT_LABEL[o.fulfillment.kind]}`)
  if (o.fulfillment.address) out.push(`Endereço: ${o.fulfillment.address}`)
  if (o.fulfillment.when) out.push(`Quando: ${o.fulfillment.when}`)
  out.push(`*Pagamento:* ${PAYMENT_LABEL[o.payment]}${o.changeFor ? ` · troco para ${o.changeFor}` : ''}`)
  if (o.notes) out.push('', `*Observações:* ${o.notes}`)
  return out.join('\n')
}

/** Brazilian numbers: 10–11 digits get the 55 country code. Returns digits or null. */
export function normalizeWhatsApp(raw: string | null | undefined): string | null {
  const d = (raw ?? '').replace(/\D/g, '')
  if (d.length === 10 || d.length === 11) return `55${d}`
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  return null
}

export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const n = normalizeWhatsApp(phone)
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null
}

/** Only https links to hosts outside the app, no credentials, no scripts. Used by CTA "link externo". */
export function isSafeExternalUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.')
  } catch {
    return false
  }
}
