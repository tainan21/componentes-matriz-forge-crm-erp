import { after } from 'next/server'
import { bumpLink, getLink, recordEvent } from '@/domain/edge/memory'
import { classify, deviceOf, geoOf, visitorId } from '@/domain/edge/traffic'

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const link = getLink(slug)
  if (!link) return Response.redirect(new URL('/links-nao-encontrado', req.url), 302)

  const url = new URL(req.url)
  const ua = req.headers.get('user-agent')
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0'
  const referrer = req.headers.get('referer')
  after(async () => {
    bumpLink(link.slug)
    recordEvent({
      at: Date.now(), surface: 'link', kind: 'click', path: `/l/${link.slug}`,
      ...classify(url, referrer, url.hostname),
      referrer: referrer ? new URL(referrer).hostname : null,
      device: deviceOf(ua), ...geoOf(req.headers), visitor: await visitorId(ip, ua ?? ''),
    })
  })
  return Response.redirect(link.url, 302)
}
