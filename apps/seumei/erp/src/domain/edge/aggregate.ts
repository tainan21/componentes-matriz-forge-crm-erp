import 'server-only'
import { listEvents, listLinks, type TelemetryEvent } from './memory'

export type TelemetryRange = '24h' | '7d' | '30d'
const SPAN: Record<TelemetryRange, number> = { '24h': 86_400_000, '7d': 7 * 86_400_000, '30d': 30 * 86_400_000 }

export interface TelemetryReport {
  range: TelemetryRange
  generatedAt: number
  totals: { visitors: number; storeViews: number; chats: number; linkClicks: number; checkouts: number; conversion: number }
  deltas: { visitors: number; storeViews: number; chats: number; linkClicks: number }
  series: { label: string; store: number; chat: number; link: number }[]
  sources: { source: string; medium: string; visits: number; share: number }[]
  devices: { device: string; share: number }[]
  places: { city: string; country: string; visits: number }[]
  links: { slug: string; title: string; clicks: number }[]
  funnel: { label: string; value: number }[]
  live: { at: number; surface: string; kind: string; source: string; city: string | null; device: string }[]
  lastHour: number
}

const pct = (a: number, b: number) => (b === 0 ? (a > 0 ? 100 : 0) : Math.round(((a - b) / b) * 100))

function counts(ev: TelemetryEvent[]) {
  return {
    visitors: new Set(ev.map((e) => e.visitor)).size,
    storeViews: ev.filter((e) => e.surface === 'store' && e.kind === 'view').length,
    chats: ev.filter((e) => e.kind === 'chat_open').length,
    linkClicks: ev.filter((e) => e.surface === 'link').length,
    checkouts: ev.filter((e) => e.kind === 'checkout').length,
  }
}

export function buildReport(range: TelemetryRange, now = Date.now()): TelemetryReport {
  const span = SPAN[range]
  const all = listEvents(now - span * 2)
  const cur = all.filter((e) => e.at >= now - span)
  const prev = all.filter((e) => e.at < now - span)
  const c = counts(cur)
  const p = counts(prev)

  const buckets = range === '24h' ? 24 : range === '7d' ? 7 : 30
  const size = span / buckets
  const series = Array.from({ length: buckets }, (_, i) => {
    const start = now - span + i * size
    const d = new Date(start + size)
    return {
      label: range === '24h' ? `${String(d.getHours()).padStart(2, '0')}h` : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      store: 0, chat: 0, link: 0,
    }
  })
  for (const e of cur) {
    const b = series[Math.min(buckets - 1, Math.floor((e.at - (now - span)) / size))]
    if (e.surface === 'store' || e.surface === 'booking') b.store++
    else if (e.surface === 'chat') b.chat++
    else b.link++
  }

  const srcMap = new Map<string, { source: string; medium: string; visits: number }>()
  for (const e of cur) {
    const k = `${e.source}|${e.medium}`
    const cur = srcMap.get(k) ?? { source: e.source, medium: e.medium, visits: 0 }
    cur.visits++
    srcMap.set(k, cur)
  }
  const sources = [...srcMap.values()].sort((a, b) => b.visits - a.visits).slice(0, 8).map((s) => ({ ...s, share: cur.length ? s.visits / cur.length : 0 }))

  const devMap = new Map<string, number>()
  cur.forEach((e) => devMap.set(e.device, (devMap.get(e.device) ?? 0) + 1))
  const devices = [...devMap].map(([device, n]) => ({ device, share: cur.length ? n / cur.length : 0 })).sort((a, b) => b.share - a.share)

  const placeMap = new Map<string, { city: string; country: string; visits: number }>()
  for (const e of cur) {
    if (!e.city) continue
    const k = `${e.city}|${e.country}`
    const v = placeMap.get(k) ?? { city: e.city, country: e.country ?? '', visits: 0 }
    v.visits++
    placeMap.set(k, v)
  }
  const places = [...placeMap.values()].sort((a, b) => b.visits - a.visits).slice(0, 6)

  const linkClicks = new Map<string, number>()
  cur.filter((e) => e.surface === 'link').forEach((e) => linkClicks.set(e.path.replace('/l/', ''), (linkClicks.get(e.path.replace('/l/', '')) ?? 0) + 1))
  const links = listLinks().map((l) => ({ slug: l.slug, title: l.title, clicks: linkClicks.get(l.slug) ?? 0 })).sort((a, b) => b.clicks - a.clicks)

  const engaged = new Set(cur.filter((e) => e.kind === 'chat_open' || e.kind === 'chat_message' || e.kind === 'click').map((e) => e.visitor)).size
  const funnel = [
    { label: 'Visitantes', value: c.visitors },
    { label: 'Viram a loja', value: new Set(cur.filter((e) => e.surface === 'store').map((e) => e.visitor)).size },
    { label: 'Interagiram', value: Math.min(engaged, c.visitors) },
    { label: 'Compraram', value: c.checkouts },
  ]

  return {
    range,
    generatedAt: now,
    totals: { ...c, conversion: c.visitors ? c.checkouts / c.visitors : 0 },
    deltas: { visitors: pct(c.visitors, p.visitors), storeViews: pct(c.storeViews, p.storeViews), chats: pct(c.chats, p.chats), linkClicks: pct(c.linkClicks, p.linkClicks) },
    series, sources, devices, places, links, funnel,
    live: cur.slice(-12).reverse().map((e) => ({ at: e.at, surface: e.surface, kind: e.kind, source: e.source, city: e.city, device: e.device })),
    lastHour: cur.filter((e) => e.at > now - 3_600_000).length,
  }
}

export const parseRange = (v: unknown): TelemetryRange => (v === '24h' || v === '30d' ? v : '7d')
