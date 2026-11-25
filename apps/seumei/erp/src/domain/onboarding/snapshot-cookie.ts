import 'server-only'
import { gunzipSync, gzipSync } from 'node:zlib'
import { cookies } from 'next/headers'
import type { OnboardingSnapshot } from './contracts'
import { repository } from './repository'

/**
 * Interim durability for the sandbox. On Vercel each request may hit a different instance, so the
 * in-memory repository can be empty on /erp right after onboarding finished elsewhere. We mirror the
 * snapshot (gzip, chunked httpOnly cookies) and rehydrate an empty instance from it.
 * Replace with the Neon adapter (see docs/ONBOARDING-GUIDE.md).
 */
const PREFIX = 'sm_snap_'
const COUNT = 'sm_snap_n'
const CHUNK = 3500
/**
 * Every action re-sends all chunks as Set-Cookie. Proxies in front of the app (v0 preview, CDNs) reject
 * responses whose headers pass ~8–16KB, and the browser then gets a non-RSC body ("unexpected response").
 * Two chunks keep the headers well under that; the regular snapshot is ~1.2KB.
 */
const MAX_CHUNKS = 2
/** Older builds wrote up to 6 chunks; still clean those up. */
const LEGACY_MAX_CHUNKS = 6
const opts = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: 60 * 60 * 24 * 30 }

/** Inline images (logo, hero, product photos) may appear anywhere in the snapshot: drop every one. */
function stripInlineImages(value: unknown): unknown {
  if (typeof value === 'string') return value.startsWith('data:') ? '' : value
  if (Array.isArray(value)) return value.map(stripInlineImages)
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (typeof obj.url === 'string' && obj.url.startsWith('data:')) return null
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, stripInlineImages(v)]))
  }
  return value
}

export async function persistSnapshot(snapshot: OnboardingSnapshot) {
  const jar = await cookies()
  const encoded = gzipSync(JSON.stringify(stripInlineImages(snapshot))).toString('base64url')
  const parts = Math.ceil(encoded.length / CHUNK)
  const previous = Math.min(Number(jar.get(COUNT)?.value ?? 0), LEGACY_MAX_CHUNKS)
  if (parts > MAX_CHUNKS) {
    // Too big to mirror: drop stale chunks so a restore never rehydrates an older version.
    for (let i = 0; i < previous; i++) jar.delete(`${PREFIX}${i}`)
    if (previous) jar.delete(COUNT)
    return
  }
  for (let i = 0; i < parts; i++) jar.set(`${PREFIX}${i}`, encoded.slice(i * CHUNK, (i + 1) * CHUNK), opts)
  for (let i = parts; i < previous; i++) jar.delete(`${PREFIX}${i}`)
  jar.set(COUNT, String(parts), opts)
}

export async function restoreSnapshot(companyId: string) {
  if (repository.load(companyId)) return
  const jar = await cookies()
  const parts = Number(jar.get(COUNT)?.value ?? 0)
  if (!parts || parts > MAX_CHUNKS) return
  let encoded = ''
  for (let i = 0; i < parts; i++) {
    const v = jar.get(`${PREFIX}${i}`)?.value
    if (!v) return
    encoded += v
  }
  try {
    const snap = JSON.parse(gunzipSync(Buffer.from(encoded, 'base64url')).toString()) as OnboardingSnapshot
    if (snap.company.id !== companyId) return
    repository.save(companyId, snap, -1)
  } catch {
    // Corrupt or outdated cookie: start fresh rather than failing the request.
  }
}

export async function clearSnapshotCookie() {
  const jar = await cookies()
  const parts = Number(jar.get(COUNT)?.value ?? 0)
  for (let i = 0; i < Math.min(parts, LEGACY_MAX_CHUNKS); i++) jar.delete(`${PREFIX}${i}`)
  jar.delete(COUNT)
}
