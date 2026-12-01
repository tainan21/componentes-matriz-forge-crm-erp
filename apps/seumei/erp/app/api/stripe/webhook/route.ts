import { verifyStripeSignature } from '@/domain/billing/stripe'

interface StripeEvent {
  id: string
  type: string
  data: { object: { id: string; customer?: string; status?: string; metadata?: Record<string, string> } }
}

/**
 * Stripe → SeuMei. Signature verified; the plan change is applied by the backend once it exists.
 * Until then the event is acknowledged (so Stripe does not retry) and logged for inspection.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return new Response('Webhook não configurado', { status: 503 })

  const payload = await req.text()
  if (!(await verifyStripeSignature(payload, req.headers.get('stripe-signature'), secret))) {
    return new Response('Assinatura inválida', { status: 400 })
  }

  const event = JSON.parse(payload) as StripeEvent
  const obj = event.data.object
  switch (event.type) {
    case 'checkout.session.completed':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'invoice.payment_failed':
      console.info('[billing] stripe event', event.type, { company: obj.metadata?.companyId, plan: obj.metadata?.planId, status: obj.status, customer: obj.customer })
      break
    default:
      break
  }
  return Response.json({ received: true })
}
