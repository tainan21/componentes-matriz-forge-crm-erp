import { recordEvent } from '@/domain/edge/memory'
import { classify, deviceOf, geoOf, KINDS, SURFACES, visitorId } from '@/domain/edge/traffic'

/** Beacon endpoint used by the public store, chat and booking pages (navigator.sendBeacon). */
export async function POST(req: Request) {
  let body: { surface?: string; kind?: string; href?: string; referrer?: string | null }
  try {
    body = JSON.parse(await req.text())
  } catch {
    return new Response(null, { status: 400 })
  }
  const surface = SURFACES.find((s) => s === body.surface)
  const kind = KINDS.find((k) => k === body.kind)
  if (!surface || !kind || typeof body.href !== 'string' || body.href.length > 2000) return new Response(null, { status: 400 })

  let url: URL
  try {
    url = new URL(body.href)
  } catch {
    return new Response(null, { status: 400 })
  }
  const ua = req.headers.get('user-agent')
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0'
  const referrer = typeof body.referrer === 'string' && body.referrer.length < 2000 ? body.referrer : null

  recordEvent({
    at: Date.now(),
    surface,
    kind,
    path: url.pathname.slice(0, 200),
    ...classify(url, referrer, url.hostname),
    referrer: referrer ? new URL(referrer).hostname : null,
    device: deviceOf(ua),
    ...geoOf(req.headers),
    visitor: await visitorId(ip, ua ?? ''),
  })
  return new Response(null, { status: 204 })
}
