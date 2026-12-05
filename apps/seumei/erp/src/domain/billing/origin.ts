import 'server-only'
import { headers } from 'next/headers'

/**
 * Builds absolute return URLs for the PSP without trusting arbitrary Host / X-Forwarded-Host
 * values: only known deployment hosts, v0 previews and localhost are accepted.
 */
function allowedHosts(): string[] {
  return [
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/^https?:\/\//, ''),
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ].filter((h): h is string => Boolean(h))
}

function isAllowed(host: string): boolean {
  const bare = host.toLowerCase()
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(bare)) return true
  if (/^[a-z0-9-]+\.(vusercontent\.net|v0\.app|vercel\.app)$/.test(bare)) return true
  return allowedHosts().some((h) => h.toLowerCase() === bare)
}

export async function trustedOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const proto = h.get('x-forwarded-proto') === 'http' && host.startsWith('localhost') ? 'http' : 'https'
  if (host && isAllowed(host)) return `${proto}://${host}`
  const fallback = allowedHosts()[0]
  if (fallback) return `https://${fallback}`
  throw new Error('Origem não confiável para o retorno do pagamento.')
}
