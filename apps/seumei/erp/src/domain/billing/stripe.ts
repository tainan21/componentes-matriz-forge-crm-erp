import { type BillingProvider, PLANS, type PlanId, isPaidPlan, unavailableBillingProvider } from '@/domain/billing/plans'

/**
 * Stripe adapter over the REST API (no SDK dependency). Activates as soon as STRIPE_SECRET_KEY
 * exists. Prices are sent inline (`price_data`) from PLANS, so checkout works before any Stripe
 * Product/Price is modeled; set STRIPE_PRICE_<PLAN> to switch a plan to a dashboard-managed price.
 */
const API = 'https://api.stripe.com/v1'

function form(params: Record<string, string | number | undefined>) {
  const body = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined) body.append(k, String(v))
  return body
}

async function stripe<T>(path: string, params: Record<string, string | number | undefined>, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: form(params),
    cache: 'no-store',
  })
  const json = (await res.json()) as T & { error?: { message: string } }
  if (!res.ok) throw new Error(json.error?.message ?? `Stripe ${res.status}`)
  return json
}

function priceParams(planId: PlanId): Record<string, string | number> {
  const preset = process.env[`STRIPE_PRICE_${planId}`]
  if (preset) return { 'line_items[0][price]': preset, 'line_items[0][quantity]': 1 }
  const plan = PLANS[planId]
  return {
    'line_items[0][quantity]': 1,
    'line_items[0][price_data][currency]': 'brl',
    'line_items[0][price_data][unit_amount]': plan.priceCents,
    'line_items[0][price_data][recurring][interval]': plan.interval,
    'line_items[0][price_data][product_data][name]': `SeuMei ${plan.name}`,
  }
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY)
}

export function createStripeProvider(origin: string): BillingProvider {
  if (!stripeConfigured()) return unavailableBillingProvider
  return {
    id: 'stripe',
    available: true,
    async createCheckout({ companyId, planId }) {
      if (!isPaidPlan(planId)) throw new Error('Plano gratuito não precisa de checkout.')
      // One checkout per company+plan per hour: a double click or retry reuses the same session.
      const key = `chk_${companyId}_${planId}_${Math.floor(Date.now() / 3_600_000)}`
      const session = await stripe<{ id: string; url: string }>(
        '/checkout/sessions',
        {
          mode: 'subscription',
          ...priceParams(planId),
          client_reference_id: companyId,
          'metadata[companyId]': companyId,
          'metadata[planId]': planId,
          'subscription_data[metadata][companyId]': companyId,
          'subscription_data[metadata][planId]': planId,
          allow_promotion_codes: 'true',
          locale: 'pt-BR',
          success_url: `${origin}/erp/settings/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/erp/settings/billing?checkout=cancelled`,
        },
        key,
      )
      return { checkoutUrl: session.url, reference: session.id }
    },
  }
}

export interface VerifiedCheckout {
  paid: boolean
  planId: PlanId | null
  companyId: string | null
  customerId: string | null
  reference: string
}

/** Server-side source of truth for the return page: reads the session straight from Stripe. */
export async function retrieveCheckoutSession(sessionId: string): Promise<VerifiedCheckout | null> {
  if (!stripeConfigured() || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null
  const res = await fetch(`${API}/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    cache: 'no-store',
  })
  if (!res.ok) return null
  const s = (await res.json()) as { id: string; status: string; payment_status: string; customer: string | null; metadata?: Record<string, string> }
  const plan = s.metadata?.planId
  return {
    paid: s.status === 'complete' && (s.payment_status === 'paid' || s.payment_status === 'no_payment_required'),
    planId: plan && plan in PLANS ? (plan as PlanId) : null,
    companyId: s.metadata?.companyId ?? null,
    customerId: s.customer,
    reference: s.id,
  }
}

export async function createBillingPortal(origin: string, customerId: string): Promise<string> {
  const s = await stripe<{ url: string }>('/billing_portal/sessions', { customer: customerId, return_url: `${origin}/erp/settings/billing` })
  return s.url
}

/** Verifies the `Stripe-Signature` header (v1 HMAC-SHA256, 5 min tolerance). */
export async function verifyStripeSignature(payload: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = Number(parts.t)
  const sigs = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)))
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('')
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(s, expected))
}

function timingSafeEqual(a: string, b: string) {
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
