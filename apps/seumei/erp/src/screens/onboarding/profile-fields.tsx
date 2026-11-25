'use client'

import { Link2, PencilLine } from 'lucide-react'
import { isEmail, maskCep, maskPhone } from '@matriz/primitives'
import { TextField } from './fields'
import { type Address, type Contact, formatAddress, hasAddress, hasContact, updateProfile, useSharedProfile } from './shared-profile'

function AddressFields({ prefix, value, onChange }: { prefix: string; value: Address; onChange: (a: Address) => void }) {
  const set = (k: keyof Address) => (v: string) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <div className="sm:col-span-2">
        <TextField id={`${prefix}-cep`} label="CEP" requirement="optional" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" value={value.cep} onChange={(v) => set('cep')(maskCep(v))} />
      </div>
      <div className="sm:col-span-4">
        <TextField id={`${prefix}-street`} label="Rua" requirement="optional" autoComplete="address-line1" maxLength={120} value={value.street} onChange={set('street')} />
      </div>
      <div className="sm:col-span-2">
        <TextField id={`${prefix}-number`} label="Número" requirement="optional" maxLength={12} value={value.number} onChange={set('number')} />
      </div>
      <div className="sm:col-span-3">
        <TextField id={`${prefix}-district`} label="Bairro" requirement="optional" maxLength={80} value={value.district} onChange={set('district')} />
      </div>
      <div className="sm:col-span-1">
        <TextField id={`${prefix}-state`} label="UF" requirement="optional" autoComplete="address-level1" maxLength={2} value={value.state} onChange={(v) => set('state')(v.toUpperCase().replace(/[^A-Z]/g, ''))} />
      </div>
    </div>
  )
}

function ContactFields({ prefix, value, onChange }: { prefix: string; value: Contact; onChange: (c: Contact, field: keyof Contact) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <TextField id={`${prefix}-phone`} label="Telefone" requirement="optional" inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" value={value.phone} onChange={(v) => onChange({ ...value, phone: maskPhone(v) }, 'phone')} />
      <TextField id={`${prefix}-whatsapp`} label="WhatsApp" requirement="optional" inputMode="tel" placeholder="(00) 00000-0000" value={value.whatsapp} onChange={(v) => onChange({ ...value, whatsapp: maskPhone(v) }, 'whatsapp')} />
      <TextField
        id={`${prefix}-email`}
        label="E-mail"
        requirement="optional"
        inputMode="email"
        autoComplete="email"
        maxLength={120}
        value={value.email}
        onChange={(v) => onChange({ ...value, email: v.trim() }, 'email')}
        error={value.email && !isEmail(value.email) ? 'Confira o e-mail.' : undefined}
      />
    </div>
  )
}

/** Company address + contact. Written once here, reused by the store and any later step. */
export function CompanyProfileFields() {
  const profile = useSharedProfile()
  return (
    <div className="flex flex-col gap-5">
      <AddressFields prefix="company" value={profile.address} onChange={(address) => updateProfile((p) => ({ ...p, address }))} />
      <ContactFields
        prefix="company"
        value={profile.contact}
        onChange={(contact, field) =>
          updateProfile((p) => ({
            ...p,
            whatsappTouched: p.whatsappTouched || field === 'whatsapp',
            contact: field === 'phone' && !p.whatsappTouched ? { ...contact, whatsapp: contact.phone } : contact,
          }))
        }
      />
      <p className="text-xs leading-relaxed text-muted-foreground">Preencha uma vez: a loja e os próximos passos já usam estes dados.</p>
    </div>
  )
}

function InheritedBlock({ title, summary, overriding, onOverride, onInherit, children }: { title: string; summary: string; overriding: boolean; onOverride: () => void; onInherit: () => void; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4" aria-label={title}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{title}</span>
        {overriding ? (
          <button type="button" onClick={onInherit} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10">
            <Link2 className="size-3.5" aria-hidden="true" />
            Usar o da empresa
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <Link2 className="size-3.5" aria-hidden="true" />
            Preenchido a partir de: Empresa
          </span>
        )}
      </header>
      {overriding ? (
        children
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm leading-relaxed text-muted-foreground">{summary}</p>
          <button type="button" onClick={onOverride} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted">
            <PencilLine className="size-3.5" aria-hidden="true" />
            Usar outro
          </button>
        </div>
      )}
    </section>
  )
}

/** Store pickup address + contact, inherited from the company unless the person overrides it. */
export function StoreProfileFields({ city }: { city: string }) {
  const profile = useSharedProfile()
  const { store } = profile
  const anything = hasAddress(profile.address) || hasContact(profile.contact)
  if (!anything && !store.address && !store.contact) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4" aria-label="Endereço e contato da loja">
        <span className="text-sm font-semibold">Endereço e contato da loja</span>
        <CompanyProfileFields />
      </section>
    )
  }
  const contactSummary = [profile.contact.whatsapp && `WhatsApp ${profile.contact.whatsapp}`, profile.contact.email].filter(Boolean).join(' · ') || 'Sem contato informado'
  return (
    <div className="flex flex-col gap-3">
      <InheritedBlock
        title="Endereço de retirada"
        summary={hasAddress(profile.address) ? formatAddress(profile.address, city) : 'Sem endereço informado'}
        overriding={Boolean(store.address)}
        onOverride={() => updateProfile((p) => ({ ...p, store: { ...p.store, address: { ...p.address } } }))}
        onInherit={() => updateProfile((p) => ({ ...p, store: { ...p.store, address: null } }))}
      >
        {store.address && <AddressFields prefix="store" value={store.address} onChange={(address) => updateProfile((p) => ({ ...p, store: { ...p.store, address } }))} />}
      </InheritedBlock>
      <InheritedBlock
        title="Contato da loja"
        summary={contactSummary}
        overriding={Boolean(store.contact)}
        onOverride={() => updateProfile((p) => ({ ...p, store: { ...p.store, contact: { ...p.contact } } }))}
        onInherit={() => updateProfile((p) => ({ ...p, store: { ...p.store, contact: null } }))}
      >
        {store.contact && <ContactFields prefix="store" value={store.contact} onChange={(contact) => updateProfile((p) => ({ ...p, store: { ...p.store, contact } }))} />}
      </InheritedBlock>
    </div>
  )
}
