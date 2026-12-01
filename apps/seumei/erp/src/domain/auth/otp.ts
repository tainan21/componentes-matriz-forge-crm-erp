import 'server-only'
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE = 'seumei_otp'
const TTL_MS = 10 * 60_000
const MAX_ATTEMPTS = 5
const RESEND_MS = 30_000

// Until AUTH_OTP_SECRET is configured, a per-process key keeps codes unforgeable (they just don't survive restarts).
const SECRET = process.env.AUTH_OTP_SECRET || randomBytes(32).toString('hex')

const sign = (value: string) => createHmac('sha256', SECRET).update(value).digest('base64url')

interface Pending {
  email: string
  hash: string
  exp: number
  sentAt: number
  attempts: number
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase()
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null
}

async function readPending(): Promise<Pending | null> {
  const raw = (await cookies()).get(COOKIE)?.value
  if (!raw) return null
  const [payload, mac] = raw.split('.')
  if (!payload || !mac || sign(payload) !== mac) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()) as Pending
  } catch {
    return null
  }
}

async function writePending(p: Pending) {
  const payload = Buffer.from(JSON.stringify(p)).toString('base64url')
  ;(await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: TTL_MS / 1000,
  })
}

export type IssueResult = { ok: true; email: string; devCode?: string; resendInMs: number } | { ok: false; error: string; resendInMs?: number }

export async function issueCode(rawEmail: string): Promise<IssueResult> {
  const email = normalizeEmail(rawEmail)
  if (!email) return { ok: false, error: 'Digite um e-mail válido.' }
  const prev = await readPending()
  const now = Date.now()
  if (prev && prev.email === email && now - prev.sentAt < RESEND_MS) {
    return { ok: false, error: 'Aguarde para pedir outro código.', resendInMs: RESEND_MS - (now - prev.sentAt) }
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  await writePending({ email, hash: sign(`${email}:${code}`), exp: now + TTL_MS, sentAt: now, attempts: 0 })
  // Delivery provider (Resend) plugs in here. Without one, the code is surfaced only outside production.
  const devCode = process.env.NODE_ENV === 'production' && process.env.RESEND_API_KEY ? undefined : code
  return { ok: true, email, devCode, resendInMs: RESEND_MS }
}

export type VerifyResult = { ok: true; email: string } | { ok: false; error: string; locked?: boolean }

export async function verifyCode(code: string): Promise<VerifyResult> {
  if (!/^\d{6}$/.test(code)) return { ok: false, error: 'O código tem 6 números.' }
  const p = await readPending()
  if (!p || Date.now() > p.exp) return { ok: false, error: 'Código expirado. Peça um novo.', locked: true }
  if (p.attempts >= MAX_ATTEMPTS) return { ok: false, error: 'Muitas tentativas. Peça um novo código.', locked: true }
  const expected = Buffer.from(p.hash)
  const got = Buffer.from(sign(`${p.email}:${code}`))
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) {
    await writePending({ ...p, attempts: p.attempts + 1 })
    const left = MAX_ATTEMPTS - p.attempts - 1
    return { ok: false, error: left > 0 ? `Código incorreto. ${left} tentativa${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}.` : 'Muitas tentativas. Peça um novo código.', locked: left <= 0 }
  }
  ;(await cookies()).delete(COOKIE)
  return { ok: true, email: p.email }
}
