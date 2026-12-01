import 'server-only'

/**
 * Temporary process-memory store for short links, telemetry and published storefronts.
 * It survives hot reloads (pinned to globalThis) but not redeploys/cold starts: swap the
 * functions below for a database adapter when the backend lands — the call sites stay the same.
 */

export type TelemetrySurface = 'store' | 'chat' | 'link' | 'booking'
export type TelemetryKind = 'view' | 'click' | 'chat_open' | 'chat_message' | 'checkout'

export interface TelemetryEvent {
  at: number
  surface: TelemetrySurface
  kind: TelemetryKind
  path: string
  source: string
  medium: string
  campaign: string | null
  referrer: string | null
  device: 'mobile' | 'desktop' | 'tablet'
  country: string | null
  city: string | null
  visitor: string
}

export interface ShortLink {
  slug: string
  url: string
  title: string
  createdAt: number
  clicks: number
}

export interface PublishedStore {
  slug: string
  publishedAt: number
  payload: unknown
}

interface EdgeMemory {
  links: Map<string, ShortLink>
  events: TelemetryEvent[]
  stores: Map<string, PublishedStore>
}

const g = globalThis as typeof globalThis & { __seumeiEdge?: EdgeMemory }

function memory(): EdgeMemory {
  if (!g.__seumeiEdge) {
    g.__seumeiEdge = { links: new Map(), events: [], stores: new Map() }
    seed(g.__seumeiEdge)
  }
  return g.__seumeiEdge
}

const MAX_EVENTS = 20_000

export function recordEvent(e: TelemetryEvent) {
  const m = memory()
  m.events.push(e)
  if (m.events.length > MAX_EVENTS) m.events.splice(0, m.events.length - MAX_EVENTS)
}

export function listEvents(sinceMs: number): TelemetryEvent[] {
  return memory().events.filter((e) => e.at >= sinceMs)
}

export function listLinks(): ShortLink[] {
  return [...memory().links.values()].sort((a, b) => b.createdAt - a.createdAt)
}

export function getLink(slug: string) {
  return memory().links.get(slug.toLowerCase())
}

export function saveLink(link: ShortLink) {
  memory().links.set(link.slug, link)
}

export function deleteLink(slug: string) {
  memory().links.delete(slug)
}

export function bumpLink(slug: string) {
  const l = memory().links.get(slug)
  if (l) l.clicks += 1
}

export function publishStore(slug: string, payload: unknown) {
  memory().stores.set(slug, { slug, payload, publishedAt: Date.now() })
}

export function getPublishedStore(slug: string) {
  return memory().stores.get(slug)
}

/* Seed so the telemetry screen is legible before real traffic arrives. Deterministic. */
function seed(m: EdgeMemory) {
  const now = Date.now()
  const day = 86_400_000
  const links: [string, string, string][] = [
    ['cardapio', 'https://seumei.app/loja/padaria-aurora', 'Cardápio da semana'],
    ['whats', 'https://wa.me/5511999990000', 'Fale no WhatsApp'],
    ['natal', 'https://seumei.app/loja/padaria-aurora?c=natal', 'Encomendas de Natal'],
  ]
  links.forEach(([slug, url, title], i) => m.links.set(slug, { slug, url, title, createdAt: now - (i + 3) * day, clicks: 0 }))

  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const sources: [string, string, number][] = [
    ['instagram', 'social', 0.34], ['google', 'organic', 0.22], ['whatsapp', 'social', 0.16], ['direto', 'none', 0.12],
    ['tiktok', 'social', 0.08], ['google', 'cpc', 0.05], ['facebook', 'social', 0.03],
  ]
  const cities: [string, string][] = [['BR', 'São Paulo'], ['BR', 'Campinas'], ['BR', 'Rio de Janeiro'], ['BR', 'Belo Horizonte'], ['BR', 'Curitiba'], ['PT', 'Lisboa']]
  const pick = () => {
    let r = rnd()
    for (const x of sources) { if ((r -= x[2]) <= 0) return x }
    return sources[0]
  }
  for (let i = 0; i < 2600; i++) {
    const at = now - Math.floor(rnd() ** 1.4 * 30 * day)
    const [source, medium] = pick()
    const surfaceRoll = rnd()
    const surface: TelemetrySurface = surfaceRoll < 0.62 ? 'store' : surfaceRoll < 0.8 ? 'link' : surfaceRoll < 0.93 ? 'chat' : 'booking'
    const kindRoll = rnd()
    const kind: TelemetryKind =
      surface === 'chat' ? (kindRoll < 0.55 ? 'chat_open' : 'chat_message') : surface === 'link' ? 'click' : kindRoll < 0.9 ? 'view' : 'checkout'
    const [country, city] = cities[Math.floor(rnd() ** 1.8 * cities.length)]
    const dRoll = rnd()
    const slug = links[Math.floor(rnd() * links.length)][0]
    if (surface === 'link') m.links.get(slug)!.clicks += 1
    m.events.push({
      at, surface, kind,
      path: surface === 'link' ? `/l/${slug}` : surface === 'chat' ? '/loja/padaria-aurora#chat' : '/loja/padaria-aurora',
      source, medium, campaign: medium === 'cpc' ? 'natal-2026' : null,
      referrer: source === 'direto' ? null : `${source}.com`,
      device: dRoll < 0.71 ? 'mobile' : dRoll < 0.95 ? 'desktop' : 'tablet',
      country, city, visitor: `v${Math.floor(rnd() * 900)}`,
    })
  }
  m.events.sort((a, b) => a.at - b.at)
}
