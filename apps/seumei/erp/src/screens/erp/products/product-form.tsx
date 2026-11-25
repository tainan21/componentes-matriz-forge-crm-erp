'use client'

import { ImagePlus, Plus, Star, Trash2, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useErp, useErpActions, type ProductInput } from '@/mocks/store'
import type { Product } from '@/mocks/types'
import { Dialog, Panel } from '@matriz/blocks'
import { Button, Checkbox, ChoiceCards, CurrencyInput, Field, Input, Select, Switch, Textarea } from '@matriz/primitives'
import { PRODUCT_TYPE, ProductThumb } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'

export type ProductDraft = ProductInput

export const emptyProduct = (categoryId: string): ProductDraft => ({
  name: '',
  description: '',
  categoryId,
  status: 'active',
  type: 'prepared',
  channels: ['counter', 'online'],
  variants: [{ name: 'Único', priceCents: 0, sku: '', stock: null, available: true }],
  tags: [],
  favorite: false,
  prepMinutes: 3,
  image: null,
})

export const toDraft = (p: Product): ProductDraft => ({
  name: p.name,
  description: p.description,
  categoryId: p.categoryId,
  status: p.status,
  type: p.type,
  channels: [...p.channels],
  variants: p.variants.map((v) => ({ ...v })),
  tags: [...p.tags],
  favorite: p.favorite,
  prepMinutes: p.prepMinutes,
  image: p.image,
  optionGroups: p.optionGroups?.map((g) => ({ ...g, options: g.options.map((o) => ({ ...o })) })),
})

export type ProductErrors = Partial<Record<'name' | 'categoryId' | `variant.${number}.price` | `variant.${number}.sku` | `variant.${number}.name`, string>>

export function validateProduct(draft: ProductDraft, allProducts: Product[], selfId?: string): ProductErrors {
  const e: ProductErrors = {}
  if (draft.name.trim().length < 2) e.name = 'Dê um nome com pelo menos 2 letras.'
  if (!draft.categoryId) e.categoryId = 'Escolha uma categoria.'
  const skus = new Map<string, string>()
  for (const p of allProducts) if (p.id !== selfId) for (const v of p.variants) skus.set(v.sku.toUpperCase(), p.name)
  draft.variants.forEach((v, i) => {
    if (!v.name.trim()) e[`variant.${i}.name`] = 'Nome da variante.'
    if (!v.priceCents || v.priceCents <= 0) e[`variant.${i}.price`] = 'Preço maior que zero.'
    const sku = v.sku.trim().toUpperCase()
    if (!sku) e[`variant.${i}.sku`] = 'SKU obrigatório.'
    else if (skus.has(sku)) e[`variant.${i}.sku`] = `Já usado em ${skus.get(sku)}.`
    else if (draft.variants.some((o, j) => j !== i && o.sku.trim().toUpperCase() === sku)) e[`variant.${i}.sku`] = 'Repetido neste produto.'
  })
  return e
}

const suggestSku = (name: string, variant: string) =>
  `${name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z ]/g, '')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.slice(0, 3))
    .join('-')
    .toUpperCase()
    .slice(0, 10)}${variant && variant !== 'Único' ? `-${variant.slice(0, 1).toUpperCase()}` : ''}`

/** Product editor body. Used by /products/new and /products/[id]. Owns no persistence. */
export function ProductForm({ draft, onChange, errors, showErrors }: { draft: ProductDraft; onChange: (d: ProductDraft) => void; errors: ProductErrors; showErrors: boolean }) {
  const state = useErp()
  const actions = useErpActions()
  const [catOpen, setCatOpen] = useState(false)
  const [catName, setCatName] = useState('')
  const [tagInput, setTagInput] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [imgError, setImgError] = useState<string | null>(null)
  const err = (k: keyof ProductErrors) => (showErrors ? (errors[k] ?? null) : null)
  const set = <K extends keyof ProductDraft>(k: K, v: ProductDraft[K]) => onChange({ ...draft, [k]: v })
  const setVariant = (i: number, patch: Partial<ProductDraft['variants'][number]>) => set('variants', draft.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  const category = state.categories.find((c) => c.id === draft.categoryId)
  const tagsId = useId()

  const onImage = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setImgError('Envie uma imagem (PNG, JPG ou WebP).')
    if (file.size > 600_000) return setImgError('Imagem acima de 600 KB. No ambiente real ela seria otimizada; aqui, use uma menor.')
    const reader = new FileReader()
    reader.onload = () => {
      setImgError(null)
      set('image', String(reader.result))
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Identidade" description="Como o produto aparece no balcão, na comanda e na loja.">
        <div className="grid gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group relative rounded-3xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
              aria-label={draft.image ? 'Trocar foto do produto' : 'Adicionar foto do produto'}
            >
              <ProductThumb name={draft.name || 'Novo produto'} image={draft.image} color={category?.color} size="xl" />
              <span className="absolute inset-0 flex items-center justify-center rounded-3xl bg-foreground/50 text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <ImagePlus className="size-6" aria-hidden="true" />
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => onImage(e.target.files?.[0])} />
            {draft.image && (
              <Button variant="ghost" size="xs" icon={<X aria-hidden="true" />} onClick={() => set('image', null)}>
                Remover foto
              </Button>
            )}
            {imgError && (
              <p role="alert" className="max-w-40 text-center text-xs text-destructive">
                {imgError}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Field label="Nome" required error={err('name')}>
              <Input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Cappuccino" autoComplete="off" maxLength={80} />
            </Field>
            <Field label="Descrição" optional hint="Aparece na loja online. Uma frase basta.">
              <Textarea value={draft.description} onChange={(e) => set('description', e.target.value)} rows={2} maxLength={240} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Categoria"
                required
                error={err('categoryId')}
                action={
                  <Button variant="link" size="xs" icon={<Plus aria-hidden="true" />} onClick={() => setCatOpen(true)}>
                    Nova categoria
                  </Button>
                }
              >
                <Select value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)} options={state.categories.map((c) => ({ value: c.id, label: c.name }))} placeholder="Escolha" />
              </Field>
              <Field label="Tags" optional hint="Enter para adicionar." id={tagsId}>
                <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-card px-2 py-1.5 focus-within:ring-3 focus-within:ring-primary/45">
                  {draft.tags.map((t) => (
                    <span key={t} className="inline-flex h-6 items-center gap-1 rounded-full bg-muted pl-2 pr-1 text-xs font-medium">
                      {t}
                      <button type="button" onClick={() => set('tags', draft.tags.filter((x) => x !== t))} className="rounded-full p-0.5 hover:bg-foreground/10" aria-label={`Remover tag ${t}`}>
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                  <input
                    id={tagsId}
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
                      e.preventDefault()
                      const t = tagInput.trim().toLowerCase()
                      if (t && !draft.tags.includes(t)) set('tags', [...draft.tags, t])
                      setTagInput('')
                    }}
                    className="h-6 min-w-20 flex-1 bg-transparent text-sm outline-none"
                    placeholder={draft.tags.length ? '' : 'quente, vegano…'}
                  />
                </div>
              </Field>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Tipo de produto">
        <ChoiceCards
          legend="Tipo de produto"
          value={draft.type}
          onValueChange={(type) => onChange({ ...draft, type, variants: draft.variants.map((v) => ({ ...v, stock: type === 'resale' ? (v.stock ?? 0) : null })) })}
          columns={3}
          options={[
            { value: 'prepared', label: PRODUCT_TYPE.prepared, description: 'Feito na casa. Custo vem da ficha técnica.' },
            { value: 'resale', label: PRODUCT_TYPE.resale, description: 'Comprado pronto. Controla estoque por unidade.' },
            { value: 'combo', label: PRODUCT_TYPE.combo, description: 'Junta outros produtos com preço próprio.' },
          ]}
        />
      </Panel>

      <Panel
        title="Variantes e preços"
        description="Tamanhos ou porções com preço e SKU próprios. Cada variante pode ter sua ficha técnica."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus aria-hidden="true" />}
            onClick={() => set('variants', [...draft.variants, { name: '', priceCents: 0, sku: '', stock: draft.type === 'resale' ? 0 : null, available: true }])}
            disabled={draft.variants.length >= 8}
          >
            Variante
          </Button>
        }
      >
        <ul className="flex flex-col gap-3">
          {draft.variants.map((v, i) => (
            <li key={v.id ?? `new-${i}`} className="grid gap-3 rounded-xl border border-border bg-sunken/40 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
              <Field label="Nome" error={showErrors ? (errors[`variant.${i}.name`] ?? null) : null}>
                <Input value={v.name} onChange={(e) => setVariant(i, { name: e.target.value })} placeholder="Médio, 500 ml…" />
              </Field>
              <Field label="Preço" error={showErrors ? (errors[`variant.${i}.price`] ?? null) : null}>
                <CurrencyInput valueCents={v.priceCents || null} onValueChange={(c) => setVariant(i, { priceCents: c ?? 0 })} placeholder="0,00" />
              </Field>
              <Field
                label="SKU"
                error={showErrors ? (errors[`variant.${i}.sku`] ?? null) : null}
                action={
                  !v.sku && draft.name ? (
                    <Button variant="link" size="xs" onClick={() => setVariant(i, { sku: suggestSku(draft.name, v.name) })}>
                      Sugerir
                    </Button>
                  ) : undefined
                }
              >
                <Input value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} placeholder="CAF-CAP-M" className="font-mono" />
              </Field>
              <div className="flex items-end gap-2 sm:pt-6">
                {draft.type === 'resale' && (
                  <Field label="Estoque">
                    <Input type="number" min={0} value={v.stock ?? 0} onChange={(e) => setVariant(i, { stock: Math.max(0, Number(e.target.value) || 0) })} className="w-20" />
                  </Field>
                )}
                <Checkbox checked={v.available} onCheckedChange={(available) => setVariant(i, { available })} label="À venda" className="pb-2.5" />
                <Button variant="danger-ghost" size="icon-sm" onClick={() => set('variants', draft.variants.filter((_, j) => j !== i))} disabled={draft.variants.length === 1} aria-label={`Remover variante ${v.name || i + 1}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Onde e como vende">
        <div className="grid gap-5 md:grid-cols-2">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-medium">Canais</legend>
            <Checkbox
              checked={draft.channels.includes('counter')}
              onCheckedChange={(on) => set('channels', on ? [...draft.channels, 'counter'] : draft.channels.filter((c) => c !== 'counter'))}
              label="Balcão"
              description="Aparece no PDV."
            />
            <Checkbox
              checked={draft.channels.includes('online')}
              onCheckedChange={(on) => set('channels', on ? [...draft.channels, 'online'] : draft.channels.filter((c) => c !== 'online'))}
              label="Loja online"
              description="Aparece na vitrine depois que a loja é publicada."
            />
          </fieldset>
          <div className="flex flex-col gap-4">
            <Switch
              checked={draft.favorite}
              onCheckedChange={(favorite) => set('favorite', favorite)}
              label={
                <span className="flex items-center gap-1.5">
                  <Star className={cn('size-4', draft.favorite && 'fill-primary text-primary')} aria-hidden="true" />
                  Favorito do balcão
                </span>
              }
              description="Fica na primeira tela do PDV."
            />
            <Field label="Tempo de preparo" hint="Usado para estimar o tempo na cozinha.">
              <Input type="number" min={0} max={240} value={draft.prepMinutes} onChange={(e) => set('prepMinutes', Math.max(0, Number(e.target.value) || 0))} suffix="min" />
            </Field>
            <Field label="Status">
              <Select
                value={draft.status}
                onChange={(e) => set('status', e.target.value as ProductDraft['status'])}
                options={[
                  { value: 'active', label: 'Ativo — disponível para venda' },
                  { value: 'draft', label: 'Rascunho — ainda não aparece' },
                  { value: 'archived', label: 'Arquivado — fora de venda' },
                ]}
              />
            </Field>
          </div>
        </div>
      </Panel>

      <Dialog
        open={catOpen}
        onOpenChange={setCatOpen}
        title="Nova categoria"
        description="Seu rascunho continua aqui. A categoria é criada e já fica selecionada."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCatOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="ink"
              disabled={catName.trim().length < 2 || state.categories.some((c) => c.name.toLowerCase() === catName.trim().toLowerCase())}
              onClick={() => {
                const id = actions.createCategory(catName)
                set('categoryId', id)
                setCatName('')
                setCatOpen(false)
              }}
            >
              Criar e selecionar
            </Button>
          </>
        }
      >
        <Field
          label="Nome da categoria"
          error={state.categories.some((c) => c.name.toLowerCase() === catName.trim().toLowerCase()) ? 'Já existe uma categoria com esse nome.' : null}
        >
          <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Ex.: Tortas" autoFocus />
        </Field>
      </Dialog>
    </div>
  )
}
