import type { StoreCatalog } from '@/domain/store/catalog'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import type { StoreInfo } from '@/screens/erp/store-studio/storefront/context'

/**
 * Backend-less publishing: the published store travels inside the URL fragment, deflate-compressed
 * and base64url-encoded. The fragment never reaches any server, so the link works on any static
 * deploy today; when the Caju backend arrives, `/loja/[slug]` reads from the API instead and
 * fragment links keep working as a fallback.
 */
export interface PublicStoreSnapshot {
  v: 1
  slug: string
  publishedAt: string
  config: StoreExperienceConfig
  catalog: StoreCatalog
  info: StoreInfo
}

const MAX_INLINE_ASSET = 1200

/** Inline photos (data: URLs) would blow up the link; they become "no image" until the CDN exists. */
function stripHeavyAssets<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_k, v) => (typeof v === 'string' && v.startsWith('data:') && v.length > MAX_INLINE_ASSET ? null : v)) as T
}

const toB64Url = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encodeStoreSnapshot(snapshot: Omit<PublicStoreSnapshot, 'v'>): Promise<string> {
  const json = JSON.stringify(stripHeavyAssets({ v: 1, ...snapshot }))
  return toB64Url(await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')))
}

export async function decodeStoreSnapshot(payload: string): Promise<PublicStoreSnapshot | null> {
  try {
    const bytes = await pipe(fromB64Url(payload), new DecompressionStream('deflate-raw'))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as PublicStoreSnapshot
    if (parsed?.v !== 1 || !parsed.config || !parsed.catalog || !parsed.info) return null
    return parsed
  } catch {
    return null
  }
}

export function publicStorePath(slug: string, payload: string): string {
  return `/loja/${encodeURIComponent(slug || 'sua-loja')}#${payload}`
}
