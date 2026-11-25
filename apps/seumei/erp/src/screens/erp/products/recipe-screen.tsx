'use client'

import { ArrowLeft, Copy, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { decimal, money, percent, qty } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Product, RecipeItem } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel, SaveBar, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, Select, Slider } from '@matriz/primitives'
import { ProductThumb } from '@matriz/product-ui/seumei-erp'
import { cn, useUnsavedChangesGuard } from '@matriz/react-utils'
import { ProvenanceBadge } from '@matriz/ui'

export function RecipeScreen({ productId }: { productId: string }) {
  const state = useErp()
  const product = state.products.find((p) => p.id === productId)
  return (
    <ModuleGate requires="food.recipes">
      {product ? <RecipeInner product={product} /> : <RecordNotFound entity="Produto" backHref="/erp/products" backLabel="Voltar para produtos" />}
    </ModuleGate>
  )
}

interface Line extends RecipeItem {
  key: string
  /** Text as typed (keeps "0," while the user is still typing a decimal). */
  raw?: string
}

function RecipeInner({ product }: { product: Product }) {
  const state = useErp()
  const [variantId, setVariantId] = useState(product.variants[0].id)
  return (
    <PageLayout>
      <PageHeader
        leading={<ProductThumb name={product.name} image={product.image} color={state.categories.find((c) => c.id === product.categoryId)?.color} size="lg" />}
        eyebrow="Ficha técnica"
        title={product.name}
        description="Quanto de cada ingrediente vai em uma porção. É daqui que saem custo, margem e a baixa automática no estoque."
        actions={
          <LinkButton href={`/erp/products/${product.id}`} variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
            Voltar ao produto
          </LinkButton>
        }
        tabs={
          product.variants.length > 1 ? (
            <Tabs
              label="Variante"
              value={variantId}
              onValueChange={setVariantId}
              items={product.variants.map((v) => ({ value: v.id, label: v.name, count: derive(state).recipeByVariant.get(v.id)?.items.length ?? 0 }))}
            />
          ) : undefined
        }
      />
      <RecipeEditor key={variantId} product={product} variantId={variantId} />
    </PageLayout>
  )
}

function RecipeEditor({ product, variantId }: { product: Product; variantId: string }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const variant = product.variants.find((v) => v.id === variantId)!
  const saved = d.recipeByVariant.get(variantId)
  const toLines = (items: RecipeItem[]) => items.map((it, i) => ({ ...it, key: `${it.ingredientId}-${i}` }))
  const [lines, setLines] = useState<Line[]>(() => toLines(saved?.items ?? []))
  const [yieldN, setYieldN] = useState(saved?.yield ?? 1)
  const [target, setTarget] = useState(0.65)
  const [review, setReview] = useState(false)
  const baseline = JSON.stringify({ items: saved?.items ?? [], y: saved?.yield ?? 1 })
  const current = JSON.stringify({ items: lines.map(({ ingredientId, quantity }) => ({ ingredientId, quantity })), y: yieldN })
  const dirty = baseline !== current
  useUnsavedChangesGuard(dirty)

  const costOf = (l: RecipeItem) => (d.ingredientById.get(l.ingredientId)?.costCents ?? 0) * l.quantity
  const total = lines.reduce((a, l) => a + costOf(l), 0)
  const perPortion = Math.round(total / Math.max(1, yieldN))
  const margin = variant.priceCents ? (variant.priceCents - perPortion) / variant.priceCents : null
  const suggested = Math.ceil(perPortion / (1 - target) / 10) * 10
  const used = new Set(lines.map((l) => l.ingredientId))
  const invalid = lines.some((l) => !l.ingredientId || !(l.quantity > 0))
  const otherVariants = product.variants.filter((v) => v.id !== variantId && d.recipeByVariant.has(v.id))

  const savedItems = new Map((saved?.items ?? []).map((i) => [i.ingredientId, i.quantity]))
  const changes = [
    ...lines.filter((l) => !savedItems.has(l.ingredientId)).map((l) => ({ kind: 'add' as const, l })),
    ...lines.filter((l) => savedItems.has(l.ingredientId) && savedItems.get(l.ingredientId) !== l.quantity).map((l) => ({ kind: 'change' as const, l, before: savedItems.get(l.ingredientId)! })),
    ...[...savedItems.entries()].filter(([id]) => !used.has(id)).map(([id, q]) => ({ kind: 'remove' as const, l: { ingredientId: id, quantity: q, key: id } })),
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="flex flex-col gap-6">
        <Panel
          title={`Ingredientes · ${variant.name}`}
          description="Quantidades na unidade do ingrediente."
          actions={
            otherVariants.length > 0 ? (
              <Select
                size="sm"
                aria-label="Copiar de outra variante"
                value=""
                onChange={(e) => {
                  const src = d.recipeByVariant.get(e.target.value)
                  if (src) {
                    setLines(toLines(src.items))
                    setYieldN(src.yield)
                    toast({ title: 'Ingredientes copiados', description: 'Ajuste as quantidades para este tamanho.', tone: 'info' })
                  }
                }}
                placeholder="Copiar de…"
                options={otherVariants.map((v) => ({ value: v.id, label: v.name }))}
              />
            ) : undefined
          }
        >
          {lines.length === 0 && (
            <Callout tone="neutral" icon={<Copy aria-hidden="true" />} title="Ficha vazia" className="mb-3">
              Sem ficha técnica, o custo e a margem deste item ficam como indisponíveis no dashboard.
            </Callout>
          )}
          <ul className="flex flex-col gap-2">
            {lines.map((l, i) => {
              const ing = d.ingredientById.get(l.ingredientId)
              return (
                <li key={l.key} className="grid items-end gap-2 rounded-xl border border-border bg-sunken/40 p-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto]">
                  <Field label="Ingrediente">
                    <Select
                      value={l.ingredientId}
                      onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value } : x)))}
                      placeholder="Escolha"
                      options={d.ingredients.filter((x) => x.active).map((x) => ({ value: x.id, label: `${x.name} (${x.unit})`, disabled: used.has(x.id) && x.id !== l.ingredientId }))}
                    />
                  </Field>
                  <Field label="Quantidade">
                    <Input
                      inputMode="decimal"
                      value={l.raw ?? String(l.quantity).replace('.', ',')}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d,.]/g, '')
                        const n = Number(raw.replace(',', '.'))
                        setLines(lines.map((x, j) => (j === i ? { ...x, raw, quantity: Number.isNaN(n) ? x.quantity : n } : x)))
                      }}
                      suffix={ing?.unit ?? ''}
                      aria-invalid={!(l.quantity > 0) || undefined}
                    />
                  </Field>
                  <div className="flex h-10 min-w-24 flex-col items-end justify-center">
                    <span className="tabular text-sm font-semibold">{money(Math.round(costOf(l)))}</span>
                    {ing && <span className="tabular text-[11px] text-muted-foreground">{money(ing.costCents)}/{ing.unit}</span>}
                  </div>
                  <Button variant="danger-ghost" size="icon" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remover ${ing?.name ?? 'linha'}`}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              )
            })}
          </ul>
          <Button variant="secondary" size="sm" className="mt-3" icon={<Plus aria-hidden="true" />} onClick={() => setLines([...lines, { ingredientId: '', quantity: 0, key: `new-${Date.now()}` }])}>
            Adicionar ingrediente
          </Button>
        </Panel>
        <Panel title="Rendimento">
          <Field label="Esta receita rende" hint="Se a ficha descreve uma fornada, informe quantas porções ela gera.">
            <Input type="number" min={1} max={500} value={yieldN} onChange={(e) => setYieldN(Math.max(1, Number(e.target.value) || 1))} suffix="porções" className="max-w-48" />
          </Field>
        </Panel>
        <SaveBar dirty={dirty} saveLabel="Revisar e salvar" onSave={() => setReview(true)} onDiscard={() => { setLines(toLines(saved?.items ?? [])); setYieldN(saved?.yield ?? 1) }} message={invalid ? 'Complete as linhas para salvar' : 'Ficha alterada'} />
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Panel title="Custo e margem" actions={<ProvenanceBadge kind="estimate" />}>
          <dl className="flex flex-col gap-3">
            <Row label="Custo por porção" value={money(perPortion)} strong />
            <Row label="Preço de venda" value={money(variant.priceCents)} />
            <Row label="Margem estimada" value={margin === null ? '—' : percent(margin)} tone={margin === null ? undefined : margin < 0.55 ? 'warning' : 'success'} strong />
          </dl>
          <div className="mt-4 flex flex-col gap-2 rounded-xl bg-sunken/70 p-3">
            <Slider label="Margem desejada" value={Math.round(target * 100)} min={30} max={85} display={percent(target)} onValueChange={(n) => setTarget(n / 100)} />
            <p className="text-sm">
              Preço sugerido: <span className="tabular font-bold">{money(suggested)}</span>
              {suggested > variant.priceCents && <Badge tone="warning" className="ml-2">+{money(suggested - variant.priceCents)}</Badge>}
            </p>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Usa o último custo cadastrado de cada ingrediente. Não inclui embalagem, mão de obra ou taxas, a menos que você os liste aqui.</p>
        </Panel>
        <Panel title="Baixa por venda" description="O que sai do estoque a cada unidade vendida.">
          <ul className="flex flex-col gap-1.5 text-sm">
            {lines.filter((l) => l.ingredientId).map((l) => {
              const ing = d.ingredientById.get(l.ingredientId)
              return (
                <li key={l.key} className="flex justify-between gap-2">
                  <span className="truncate text-muted-foreground">{ing?.name}</span>
                  <span className="tabular">{ing ? qty(l.quantity / yieldN, ing.unit) : '—'}</span>
                </li>
              )
            })}
            {lines.length === 0 && <li className="text-muted-foreground">Nada é baixado do estoque.</li>}
          </ul>
        </Panel>
      </aside>

      <Dialog
        open={review}
        onOpenChange={setReview}
        title="Revisar ficha técnica"
        description={`${product.name} · ${variant.name}. Confira antes de aplicar: novas vendas passam a baixar estas quantidades.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReview(false)}>
              Voltar e ajustar
            </Button>
            <Button
              variant="primary"
              disabled={invalid}
              onClick={() => {
                actions.saveRecipe(product.id, variantId, lines.map(({ ingredientId, quantity }) => ({ ingredientId, quantity })), yieldN)
                setReview(false)
                toast({ title: 'Ficha técnica salva', description: `Custo estimado de ${money(perPortion)} por porção.`, tone: 'success' })
              }}
            >
              Confirmar e salvar
            </Button>
          </>
        }
      >
        {invalid && (
          <Callout tone="warning" className="mb-3">
            Há linhas sem ingrediente ou com quantidade zero.
          </Callout>
        )}
        <ul className="flex flex-col divide-y divide-border text-sm">
          {changes.length === 0 && <li className="py-2 text-muted-foreground">Só o rendimento mudou.</li>}
          {changes.map((c) => {
            const ing = d.ingredientById.get(c.l.ingredientId)
            return (
              <li key={`${c.kind}-${c.l.key}`} className="flex items-center gap-3 py-2">
                <Badge tone={c.kind === 'add' ? 'success' : c.kind === 'remove' ? 'danger' : 'warning'}>{c.kind === 'add' ? 'Novo' : c.kind === 'remove' ? 'Removido' : 'Alterado'}</Badge>
                <span className="flex-1">{ing?.name ?? 'Ingrediente'}</span>
                <span className={cn('tabular', c.kind === 'remove' && 'line-through text-muted-foreground')}>
                  {c.kind === 'change' && ing ? `${decimal(c.before)} → ` : ''}
                  {ing ? qty(c.l.quantity, ing.unit) : decimal(c.l.quantity)}
                </span>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-sunken/70 p-3 text-sm">
          <span className="text-muted-foreground">Custo por porção</span>
          <span className="tabular text-right font-semibold">
            {money(d.recipeCost.get(variantId) ?? 0)} → {money(perPortion)}
          </span>
          <span className="text-muted-foreground">Rende</span>
          <span className="tabular text-right font-semibold">
            {saved?.yield ?? 1} → {yieldN}
          </span>
        </div>
      </Dialog>
    </div>
  )
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'warning' | 'success' }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn('tabular', strong ? 'font-display text-xl font-bold' : 'font-medium', tone === 'warning' && 'text-warning', tone === 'success' && 'text-success')}>{value}</dd>
    </div>
  )
}
