import 'server-only'
import type { TelemetryEvent, TelemetryKind, TelemetrySurface } from './memory'

const SOCIAL: Record<string, string> = {
  'instagram.com': 'instagram', 'l.instagram.com': 'instagram', 'facebook.com': 'facebook', 'm.facebook.com': 'facebook', 'l.facebook.com': 'facebook',
  'tiktok.com': 'tiktok', 't.co': 'x', 'x.com': 'x', 'twitter.com': 'x', 'wa.me': 'whatsapp', 'web.whatsapp.com': 'whatsapp', 'linkedin.com': 'linkedin',
  'youtube.com': 'youtube', 'pinterest.com': 'pinterest',
}
const SEARCH = ['google.', 'bing.com', 'duckduckgo.com', 'yahoo.', 'ecosia.org']

/** Classifies a hit the way GA does: UTM wins, then referrer, then "direto". */
export function classify(url: URL, referrer: string | null, ownHost: string) {
  const utmSource = url.searchParams.get('utm_source')
  if (utmSource) {
    return { source: utmSource.toLowerCase().slice(0, 40), medium: (url.searchParams.get('utm_medium') ?? 'referral').toLowerCase().slice(0, 40), campaign: url.searchParams.get('utm_campaign')?.slice(0, 60) ?? null }
  }
  if (referrer) {
    try {
      const host = new URL(referrer).hostname.replace(/^www\./, '')
      if (host === ownHost) return { source: 'direto', medium: 'none', campaign: null }
      if (SOCIAL[host]) return { source: SOCIAL[host], medium: 'social', campaign: null }
      const search = SEARCH.find((s) => host.includes(s))
      if (search) return { source: search.replace(/\.$/, '').replace('.com', ''), medium: 'organic', campaign: null }
      return { source: host.slice(0, 60), medium: 'referral', campaign: null }
    } catch {}
  }
  return { source: 'direto', medium: 'none', campaign: null }
}

export function deviceOf(ua: string | null): TelemetryEvent['device'] {
  if (!ua) return 'desktop'
  if (/iPad|Tablet/i.test(ua)) return 'tablet'
  return /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop'
}

/** Anonymous, non-reversible visitor id: no cookies, rotates daily. */
export async function visitorId(ip: string, ua: string) {
  const day = new Date().toISOString().slice(0, 10)
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${ua}|${day}`))
  return Array.from(new Uint8Array(buf).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const SURFACES: TelemetrySurface[] = ['store', 'chat', 'link', 'booking']
export const KINDS: TelemetryKind[] = ['view', 'click', 'chat_open', 'chat_message', 'checkout']

export function geoOf(headers: Headers) {
  const city = headers.get('x-vercel-ip-city')
  return { country: headers.get('x-vercel-ip-country'), city: city ? decodeURIComponent(city) : null }
}
