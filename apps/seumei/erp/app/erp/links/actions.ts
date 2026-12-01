'use server'

import { revalidatePath } from 'next/cache'
import { deleteLink, getLink, saveLink } from '@/domain/edge/memory'

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/
const RESERVED = new Set(['api', 'erp', 'crm', 'admin', 'login', 'entrar'])

export type LinkResult = { ok: true; slug: string } | { ok: false; error: string }

export async function createLink(input: { url: string; title: string; slug?: string }): Promise<LinkResult> {
  let url: URL
  try {
    url = new URL(input.url.trim().match(/^https?:\/\//i) ? input.url.trim() : `https://${input.url.trim()}`)
  } catch {
    return { ok: false, error: 'Endereço inválido.' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, error: 'Use um link http(s).' }

  let slug = (input.slug ?? '').trim().toLowerCase()
  if (slug) {
    if (!SLUG.test(slug) || RESERVED.has(slug)) return { ok: false, error: 'Use letras, números e hífen (até 40).' }
    if (getLink(slug)) return { ok: false, error: 'Esse apelido já está em uso.' }
  } else {
    do slug = Math.random().toString(36).slice(2, 8)
    while (getLink(slug))
  }
  saveLink({ slug, url: url.toString(), title: input.title.trim().slice(0, 80) || url.hostname, createdAt: Date.now(), clicks: 0 })
  revalidatePath('/erp/links')
  return { ok: true, slug }
}

export async function removeLink(slug: string) {
  if (typeof slug === 'string' && SLUG.test(slug)) deleteLink(slug)
  revalidatePath('/erp/links')
}
