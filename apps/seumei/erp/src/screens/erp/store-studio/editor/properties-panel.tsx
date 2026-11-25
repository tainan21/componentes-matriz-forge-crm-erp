'use client'

import { Plus, Trash2 } from 'lucide-react'
import type { StoreCatalog } from '@/domain/store/catalog'
import type { StoreExperienceConfig, StorePage } from '@/domain/store/experience'
import { CTA_ACTION_LABEL, type Cta, type CtaAction, type CtaActionType, SECTION_DEFS, type StoreSection, cta as makeCta } from '@/domain/store/sections'
import { fitFor } from '@/domain/store/templates'
import { isSafeExternalUrl } from '@/domain/store/whatsapp'
import { Button, Field, Input, Select, Switch, Textarea } from '@matriz/primitives'
import { type FieldSpec, PROP_FIELDS } from './prop-fields'

type Props = Record<string, unknown>

function allowedActions(config: StoreExperienceConfig): CtaActionType[] {
  const all = Object.keys(CTA_ACTION_LABEL) as CtaActionType[]
  return all.filter((t) => {
    if (t === 'booking') return config.commerce.flow === 'booking'
    if (t === 'quote') return config.commerce.flow !== 'booking' && (config.commerce.flow !== 'cart' || fitFor(config.templateId, 'quote') !== 'unavailable')
    return true
  })
}

function defaultAction(type: CtaActionType, catalog: StoreCatalog, page: StorePage): CtaAction {
  switch (type) {
    case 'open-category':
      return { type, categoryId: catalog.categories[0]?.id ?? '' }
    case 'open-product':
    case 'add-product':
      return { type, productId: catalog.products[0]?.id ?? '' }
    case 'anchor':
      return { type, sectionId: page.sections[0]?.id ?? '' }
    case 'external':
      return { type, url: 'https://' }
    default:
      return { type } as CtaAction
  }
}

function CtaEditor({ value, onChange, config, catalog, page, nullable, label }: { value: Cta | null; onChange: (c: Cta | null) => void; config: StoreExperienceConfig; catalog: StoreCatalog; page: StorePage; nullable?: boolean; label: string }) {
  if (!value)
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border p-3">
        <span className="text-sm text-muted-foreground">{`${label}: nenhum`}</span>
        <Button size="xs" variant="ghost" icon={<Plus aria-hidden="true" />} onClick={() => onChange(makeCta('Saiba mais', { type: 'open-catalog' }, { style: 'outline' }))}>
          Adicionar
        </Button>
      </div>
    )
  const a = value.action
  const set = (patch: Partial<Cta>) => onChange({ ...value, ...patch })
  const actions = allowedActions(config)
  const urlInvalid = a.type === 'external' && !isSafeExternalUrl(a.url)
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <Field label="Texto">
        <Input value={value.label} maxLength={32} onChange={(e) => set({ label: e.target.value })} />
      </Field>
      <Field label="Ação" hint="Ações que não combinam com este modelo ficam ocultas.">
        <Select value={a.type} onChange={(e) => set({ action: defaultAction(e.target.value as CtaActionType, catalog, page) })} options={actions.map((t) => ({ value: t, label: CTA_ACTION_LABEL[t] }))} />
      </Field>
      {a.type === 'open-category' && (
        <Field label="Categoria">
          <Select value={a.categoryId} onChange={(e) => set({ action: { ...a, categoryId: e.target.value } })} options={catalog.categories.map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
      )}
      {(a.type === 'open-product' || a.type === 'add-product') && (
        <Field label="Produto">
          <Select value={a.productId} onChange={(e) => set({ action: { ...a, productId: e.target.value } })} options={catalog.products.map((p) => ({ value: p.id, label: p.name }))} />
        </Field>
      )}
      {a.type === 'anchor' && (
        <Field label="Seção">
          <Select value={a.sectionId} onChange={(e) => set({ action: { ...a, sectionId: e.target.value } })} options={page.sections.map((s) => ({ value: s.id, label: (s.props as { title?: string }).title || SECTION_DEFS[s.kind].label }))} />
        </Field>
      )}
      {a.type === 'external' && (
        <Field label="Endereço" error={urlInvalid ? 'Use um link https:// completo (sem usuário/senha).' : null}>
          <Input value={a.url} inputMode="url" onChange={(e) => set({ action: { ...a, url: e.target.value.trim() } })} />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Estilo">
          <Select value={value.style} onChange={(e) => set({ style: e.target.value as Cta['style'] })} options={[{ value: 'solid', label: 'Preenchido' }, { value: 'outline', label: 'Contorno' }, { value: 'soft', label: 'Suave' }, { value: 'ghost', label: 'Discreto' }, { value: 'link', label: 'Link' }]} />
        </Field>
        <Field label="Tamanho">
          <Select value={value.size} onChange={(e) => set({ size: e.target.value as Cta['size'] })} options={[{ value: 'sm', label: 'Pequeno' }, { value: 'md', label: 'Médio' }, { value: 'lg', label: 'Grande' }]} />
        </Field>
        <Field label="Ícone">
          <Select value={value.icon} onChange={(e) => set({ icon: e.target.value as Cta['icon'] })} options={[{ value: 'arrow', label: 'Seta' }, { value: 'bag', label: 'Sacola' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'calendar', label: 'Agenda' }, { value: 'none', label: 'Nenhum' }]} />
        </Field>
        <div className="flex items-end pb-2">
          <Switch size="sm" checked={value.fullWidth} onCheckedChange={(v) => set({ fullWidth: v })} label="Largura total" />
        </div>
      </div>
      {nullable && (
        <Button size="xs" variant="danger-ghost" className="w-fit" icon={<Trash2 aria-hidden="true" />} onClick={() => onChange(null)}>
          Remover botão
        </Button>
      )}
    </fieldset>
  )
}

function ItemsEditor({ spec, value, onChange }: { spec: Extract<FieldSpec, { type: 'items' }>; value: Record<string, string>[]; onChange: (v: Record<string, string>[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold">{spec.label}</legend>
      {spec.hint && <p className="-mt-2 text-xs text-muted-foreground">{spec.hint}</p>}
      {value.map((item, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border border-border p-3">
          {spec.fields.map((f) => (
            <Field key={f.key} label={`${f.label} ${i + 1}`}>
              {f.multiline ? (
                <Textarea rows={2} className="min-h-16" maxLength={f.max} value={item[f.key] ?? ''} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
              ) : (
                <Input maxLength={f.max} value={item[f.key] ?? ''} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
              )}
            </Field>
          ))}
          <Button size="xs" variant="danger-ghost" className="w-fit" disabled={value.length <= 1} icon={<Trash2 aria-hidden="true" />} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            Remover
          </Button>
        </div>
      ))}
      <Button size="sm" variant="ghost" className="w-fit" disabled={value.length >= spec.maxItems} icon={<Plus aria-hidden="true" />} onClick={() => onChange([...value, Object.fromEntries(spec.fields.map((f) => [f.key, '']))])}>
        Adicionar
      </Button>
    </fieldset>
  )
}

export function PropertiesPanel({ section, page, config, catalog, onChange }: { section: StoreSection; page: StorePage; config: StoreExperienceConfig; catalog: StoreCatalog; onChange: (s: StoreSection) => void }) {
  const props = section.props as unknown as Props
  const setProp = (key: string, v: unknown) => onChange({ ...section, props: { ...props, [key]: v } } as unknown as StoreSection)
  const specs = PROP_FIELDS[section.kind].filter((s) => !s.when || s.when(props))
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-display text-base font-semibold">{SECTION_DEFS[section.kind].label}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{SECTION_DEFS[section.kind].description}</p>
      </div>
      {specs.map((spec) => {
        const v = props[spec.key]
        switch (spec.type) {
          case 'text':
            return (
              <Field key={spec.key} label={spec.label} hint={spec.hint ?? `${String(v ?? '').length}/${spec.max}`}>
                <Input value={String(v ?? '')} maxLength={spec.max} onChange={(e) => setProp(spec.key, e.target.value)} />
              </Field>
            )
          case 'textarea':
            return (
              <Field key={spec.key} label={spec.label} hint={spec.hint ?? `${String(v ?? '').length}/${spec.max}`}>
                <Textarea rows={3} maxLength={spec.max} value={String(v ?? '')} onChange={(e) => setProp(spec.key, e.target.value)} />
              </Field>
            )
          case 'select':
            return (
              <Field key={spec.key} label={spec.label} hint={spec.hint}>
                <Select value={String(v)} onChange={(e) => setProp(spec.key, e.target.value)} options={spec.options} />
              </Field>
            )
          case 'number':
            return (
              <Field key={spec.key} label={spec.label}>
                <Select value={String(v)} onChange={(e) => setProp(spec.key, Number(e.target.value))} options={spec.options.map((n) => ({ value: String(n), label: String(n) }))} />
              </Field>
            )
          case 'limit':
            return (
              <Field key={spec.key} label={spec.label}>
                <Select value={v === null ? 'all' : String(v)} onChange={(e) => setProp(spec.key, e.target.value === 'all' ? null : Number(e.target.value))} options={[{ value: 'all', label: 'Todos' }, ...[2, 4, 5, 6, 8, 10, 12].map((n) => ({ value: String(n), label: `Até ${n}` }))]} />
              </Field>
            )
          case 'switch':
            return <Switch key={spec.key} checked={Boolean(v)} onCheckedChange={(x) => setProp(spec.key, x)} label={spec.label} description={spec.hint} />
          case 'category':
            return (
              <Field key={spec.key} label={spec.label} error={!catalog.categories.some((c) => c.id === v) ? 'Escolha uma categoria deste catálogo.' : null}>
                <Select value={String(v ?? '')} placeholder="Escolha" onChange={(e) => setProp(spec.key, e.target.value || null)} options={catalog.categories.map((c) => ({ value: c.id, label: c.name }))} />
              </Field>
            )
          case 'coupon':
            return (
              <Field key={spec.key} label={spec.label} hint="Cupons são cadastrados na aba Pedido." error={config.commerce.coupons.some((c) => c.code === v) ? null : 'Este cupom não existe na aba Pedido.'}>
                <Select value={String(v ?? '')} onChange={(e) => setProp(spec.key, e.target.value)} options={config.commerce.coupons.map((c) => ({ value: c.code, label: `${c.code} · ${c.label}` }))} placeholder={config.commerce.coupons.length ? undefined : 'Nenhum cupom'} />
              </Field>
            )
          case 'cta':
            return <CtaEditor key={spec.key} label={spec.label} value={(v as Cta | null) ?? null} nullable={spec.nullable} onChange={(c) => setProp(spec.key, c)} config={config} catalog={catalog} page={page} />
          case 'items':
            return <ItemsEditor key={spec.key} spec={spec} value={(v as Record<string, string>[]) ?? []} onChange={(x) => setProp(spec.key, x)} />
        }
      })}
    </div>
  )
}
