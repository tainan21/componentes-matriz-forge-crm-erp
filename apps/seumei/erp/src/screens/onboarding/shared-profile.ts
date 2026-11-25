'use client'

import { useSyncExternalStore } from 'react'

/**
 * Shared profile: data typed once and reused by every later step that needs it (address, contact,
 * opening hours). Front-end only, kept in sessionStorage so a reload doesn't lose it.
 *
 * Who reads / writes what:
 * - LOCALIZATION writes `address` + `contact` (source: 'company').
 * - STORE reads them for pickup address and store contact; `store.*` holds an override only when the
 *   person chooses "usar outro", so editing the company later still flows into the store.
 */
export interface Address {
  cep: string
  street: string
  number: string
  district: string
  state: string
}
export interface Contact {
  phone: string
  whatsapp: string
  email: string
}
export interface StoreOverrides {
  address: Address | null
  contact: Contact | null
  hours: string
}
export interface SharedProfile {
  version: 1
  address: Address
  contact: Contact
  /** WhatsApp defaults to the phone until edited on its own. */
  whatsappTouched: boolean
  store: StoreOverrides
}

const KEY = 'sm_onboarding_profile'
const EMPTY_ADDRESS: Address = { cep: '', street: '', number: '', district: '', state: '' }
const EMPTY_CONTACT: Contact = { phone: '', whatsapp: '', email: '' }
const EMPTY: SharedProfile = {
  version: 1,
  address: EMPTY_ADDRESS,
  contact: EMPTY_CONTACT,
  whatsappTouched: false,
  store: { address: null, contact: null, hours: '' },
}

const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 160) : '')
const pick = <T extends object>(shape: T, v: unknown): T =>
  Object.fromEntries(Object.keys(shape).map((k) => [k, str((v as Record<string, unknown> | null)?.[k])])) as T

/** Validates untrusted storage: unknown versions or shapes fall back to empty, never throw. */
function parse(raw: string | null): SharedProfile {
  if (!raw) return EMPTY
  try {
    const v = JSON.parse(raw) as Partial<SharedProfile>
    if (v.version !== 1) return EMPTY
    return {
      version: 1,
      address: pick(EMPTY_ADDRESS, v.address),
      contact: pick(EMPTY_CONTACT, v.contact),
      whatsappTouched: v.whatsappTouched === true,
      store: {
        address: v.store?.address ? pick(EMPTY_ADDRESS, v.store.address) : null,
        contact: v.store?.contact ? pick(EMPTY_CONTACT, v.store.contact) : null,
        hours: str(v.store?.hours),
      },
    }
  } catch {
    return EMPTY
  }
}

let cache: SharedProfile | null = null
const listeners = new Set<() => void>()

function read(): SharedProfile {
  if (cache) return cache
  cache = parse(sessionStorage.getItem(KEY))
  return cache
}

export function updateProfile(fn: (p: SharedProfile) => SharedProfile) {
  cache = fn(read())
  sessionStorage.setItem(KEY, JSON.stringify(cache))
  for (const l of listeners) l()
}

export function clearProfile() {
  cache = EMPTY
  sessionStorage.removeItem(KEY)
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSharedProfile() {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}

export const hasAddress = (a: Address) => Boolean(a.street || a.cep)
export const hasContact = (c: Contact) => Boolean(c.phone || c.email || c.whatsapp)
export const formatAddress = (a: Address, city: string) =>
  [a.street && `${a.street}${a.number ? `, ${a.number}` : ''}`, a.district, [city, a.state].filter(Boolean).join(' - '), a.cep].filter(Boolean).join(' · ')
