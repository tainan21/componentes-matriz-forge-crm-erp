'use client'

import { Archive, ArchiveRestore, ChefHat, Copy, GitBranch, MoreHorizontal, ShoppingCart } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { dayKey, decimal, fmtDate, fmtDateTime, money, percent, relative } from '@/formatters'
import { derive, periodRange } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Product } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { ImageUploadGallery, Menu, PageHeader, PageLayout, Panel, RevisionConflictDialog, SaveBar, Tabs, useToast } from '@matriz/blocks'
import { BarChart } from '@matriz/blocks/charts'
import { Badge, Button, Switch } from '@matriz/primitives'
import { PRODUCT_STATUS, ProductThumb, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, useUnsavedChangesGuard } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge, Timeline } from '@matriz/ui'
import { type ProductDraft, ProductForm, toDraft, validateProduct } from './product-form'

export function ProductDetail({ productId }: { productId: string }) {
  const state = useErp()
  const product = state.products.find((p) => p.id === productId)
  return (
    <ModuleGate module="catalog">
      {product ? <ProductDetailInner key={product.id} product={product} /> : <RecordNotFound entity="Produto" backHref="/erp/products" backLabel="Voltar para produtos" />}
    </ModuleGate>
  )
}

function ProductDetailInner({ product }: { product: Product }) {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const { toast } = useToast()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [tab, setTab] = useState<'edit' | 'performance' | 'history'>('edit')
  const [base, setBase] = useState(() => ({ revision: product.revision, draft: toDraft(product) }))
  const [draft, setDraft] = useState<ProductDraft>(base.draft)
  const [showErrors, setShowErrors] = useState(false)
  const [conflict, setConflict] = useState<Product | null>(null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(base.draft)
  const errors = validateProduct(draft, state.products, product.id)
  useUnsavedChangesGuard(dirty)
  const category = state.categories.find((c) => c.id === product.categoryId)

  const save = (revision = base.revision) => {
    setShowErrors(true)
    if (Object.keys(errors).length) {
      toast({ title: 'Revise os campos destacados', tone: 'warning' })
      return
    }
    const res = actions.updateProduct(product.id, draft, revision)
    if (!res.ok) {
      setConflict(res.conflict)
      return
    }
    setBase({ revision: revision + 1, draft })
    setShowErrors(false)
    undoToast('Produto salvo', `${draft.name} · versão ${revision + 1}`)
  }

  const sales = useMemo(() => {
    const { keys } = periodRange('30d')
    const set = new Set(keys)
    const byDay = new Map(keys.map((k) => [k, 0]))
    const byVariant = new Map<string, { qty: number; revenue: number }>()
    let qty = 0
    let revenue = 0
    for (const o of state.orders) {
      if (o.status === 'canceled' || o.simulated) continue
      const k = dayKey(o.createdAt)
      if (!set.has(k)) continue
      for (const it of o.items) {
        if (it.productId !== product.id) continue
        qty += it.quantity
        revenue += it.quantity * it.unitPriceCents
        byDay.set(k, (byDay.get(k) ?? 0) + it.quantity)
        const v = byVariant.get(it.variantId) ?? { qty: 0, revenue: 0 }
        v.qty += it.quantity
        v.revenue += it.quantity * it.unitPriceCents
        byVariant.set(it.variantId, v)
      }
    }
    return { qty, revenue, keys, byDay: keys.map((k) => byDay.get(k) ?? 0), byVariant }
  }, [state.orders, product.id])

  const history = state.audit.filter((a) => a.entity.id === product.id || a.entity.id.split(',').includes(product.id) || (a.entity.type === 'Receita' && product.variants.some((v) => v.id === a.entity.id)))

  return (
    <PageLayout>
      <PageHeader
        leading={<ProductThumb name={product.name} image={product.image} color={category?.color} size="lg" />}
        eyebrow={category?.name}
        title={product.name}
        meta={
          <>
            <VocabBadge meta={PRODUCT_STATUS[product.status]} />
            <Badge icon={<GitBranch aria-hidden="true" />}>Versão {product.revision}</Badge>
            <span className="text-xs text-muted-foreground">Atualizado {relative(product.updatedAt)}</span>
          </>
        }
        actions={
          <>
            {product.type !== 'resale' && (
              <LinkButton href={`/erp/products/${product.id}/recipe`} icon={<ChefHat aria-hidden="true" />}>
                Ficha técnica
              </LinkButton>
            )}
            <Menu
              label="Mais ações do produto"
              trigger={(p) => (
                <Button variant="secondary" size="icon" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" aria-controls={p['aria-controls']} aria-label="Mais ações">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              )}
              width="w-72"
              items={[
                {
                  label: 'Duplicar como rascunho',
                  icon: <Copy aria-hidden="true" />,
                  onSelect: () => {
                    const id = actions.duplicateProduct(product.id)
                    toast({ title: 'Cópia criada como rascunho', tone: 'success' })
                    router.push(`/erp/products/${id}`)
                  },
                },
                { label: 'Vender no balcão', icon: <ShoppingCart aria-hidden="true" />, href: `/erp/orders/new?produto=${product.id}` },
                { type: 'separator' },
                {
                  label: 'Simular edição de outra sessão',
                  icon: <GitBranch aria-hidden="true" />,
                  onSelect: () => {
                    actions.simulateConcurrentProductEdit(product.id)
                    toast({ title: 'Outra sessão salvou este produto', description: 'Edite algo e salve para ver o tratamento de conflito.', tone: 'info' })
                  },
                },
                { type: 'separator' },
                product.status === 'archived'
                  ? {
                      label: 'Restaurar produto',
                      icon: <ArchiveRestore aria-hidden="true" />,
                      onSelect: () => {
                        actions.setProductsStatus([product.id], 'active')
                        undoToast('Produto restaurado')
                      },
                    }
                  : {
                      label: 'Arquivar produto',
                      icon: <Archive aria-hidden="true" />,
                      tone: 'danger',
                      onSelect: () => {
                        actions.setProductsStatus([product.id], 'archived')
                        undoToast('Produto arquivado', 'Sai do balcão e da loja. Histórico preservado.')
                      },
                    },
              ]}
            />
          </>
        }
        tabs={
          <Tabs
            label="Seções do produto"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'edit', label: 'Dados' },
              { value: 'performance', label: 'Desempenho' },
              { value: 'history', label: 'Histórico', count: history.length },
            ]}
          />
        }
      />

      {product.revision !== base.revision && !conflict && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-info/30 bg-info/8 px-4 py-3 text-sm">
          <GitBranch className="size-4 text-info" aria-hidden="true" />
          <span className="flex-1">Existe uma versão mais nova deste produto (v{product.revision}). Suas alterações continuam aqui.</span>
          <Button size="sm" variant="ghost" onClick={() => setConflict(product)}>
            Comparar
          </Button>
        </div>
      )}

      {tab === 'edit' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex flex-col gap-6">
            <ProductForm draft={draft} onChange={setDraft} errors={errors} showErrors={showErrors} />
            <SaveBar dirty={dirty} onSave={() => save()} onDiscard={() => setDraft(base.draft)} />
          </div>
          <aside className="flex flex-col gap-4">
            <Panel title="Fotos" description="Clique numa foto para ver ampliada. Use as setas para navegar.">
              <ImageUploadGallery galleryLabel={`Fotos de ${product.name}`} />
            </Panel>
            <Panel title="Disponível agora" description="Liga e desliga na hora, sem passar pelo formulário.">
              <ul className="flex flex-col gap-3">
                {product.variants.map((v) => (
                  <li key={v.id}>
                    <Switch
                      size="sm"
                      checked={v.available}
                      onCheckedChange={(on) => {
                        actions.setVariantAvailability(product.id, v.id, on)
                        undoToast(on ? `${v.name} liberado para venda` : `${v.name} pausado`, on ? undefined : 'Some do balcão e da loja até você liberar.')
                      }}
                      label={product.variants.length > 1 ? v.name : 'Produto à venda'}
                      description={v.stock !== null ? `${v.stock} em estoque` : money(v.priceCents)}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
            {product.type !== 'resale' && (
              <Panel title="Margem por variante" actions={<ProvenanceBadge kind="estimate" />}>
                <ul className="flex flex-col divide-y divide-border">
                  {product.variants.map((v) => {
                    const cost = d.recipeCost.get(v.id)
                    const m = typeof cost === 'number' && v.priceCents ? (v.priceCents - cost) / v.priceCents : null
                    return (
                      <li key={v.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="flex flex-col">
                          <span className="font-medium">{v.name}</span>
                          <span className="tabular text-xs text-muted-foreground">{typeof cost === 'number' ? `custo ${money(cost)} · preço ${money(v.priceCents)}` : 'sem ficha técnica'}</span>
                        </span>
                        <span className={cn('tabular font-display text-base font-bold', m === null ? 'text-muted-foreground' : m < 0.55 ? 'text-warning' : 'text-success')}>{m === null ? '—' : percent(m)}</span>
                      </li>
                    )
                  })}
                </ul>
                <LinkButton href="/erp/pricing" variant="ghost" size="sm" className="mt-2 w-full">
                  Simular preços
                </LinkButton>
              </Panel>
            )}
            <Panel title="Últimos 30 dias" actions={<ProvenanceBadge kind="confirmed" />}>
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Vendidos</dt>
                  <dd className="tabular font-display text-xl font-bold">{decimal(sales.qty)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Receita</dt>
                  <dd className="tabular font-display text-xl font-bold">{money(sales.revenue)}</dd>
                </div>
              </dl>
            </Panel>
          </aside>
        </div>
      )}

      {tab === 'performance' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Panel title="Unidades vendidas por dia" description="Últimos 30 dias, sem simulações." className="lg:col-span-2">
            <BarChart labels={sales.keys.map((k) => fmtDate(`${k}T12:00:00-03:00`))} series={[{ id: 'q', label: 'Unidades', values: sales.byDay }]} height={220} ariaLabel={`Vendas diárias de ${product.name}`} />
          </Panel>
          <Panel title="Por variante">
            {sales.byVariant.size === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Sem vendas no período.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {product.variants.map((v) => {
                  const s = sales.byVariant.get(v.id)
                  return (
                    <li key={v.id} className="flex items-center justify-between py-2.5 text-sm">
                      <span>{v.name}</span>
                      <span className="tabular text-muted-foreground">
                        {decimal(s?.qty ?? 0)} un · <span className="font-medium text-foreground">{money(s?.revenue ?? 0)}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {tab === 'history' && (
        <Panel title="Histórico de alterações" description="Do registro de auditoria. Cada salvamento gera uma versão.">
          {history.length === 0 ? (
            <EmptyState variant="no-results" title="Sem alterações registradas" description="Quando alguém editar este produto, aparece aqui." />
          ) : (
            <Timeline items={history.map((a) => ({ id: a.id, title: a.action, time: fmtDateTime(a.at), description: a.detail ?? undefined, actor: d.memberName.get(a.actorId) ?? 'Sistema' }))} />
          )}
        </Panel>
      )}

      <RevisionConflictDialog
        open={conflict !== null}
        onOpenChange={(o) => !o && setConflict(null)}
        fields={
          conflict
            ? [
                { label: 'Nome', mine: draft.name, theirs: conflict.name },
                { label: 'Descrição', mine: draft.description, theirs: conflict.description },
                ...conflict.variants.map((v, i) => ({ label: `Preço ${v.name}`, mine: money(draft.variants[i]?.priceCents ?? 0), theirs: money(v.priceCents) })),
              ]
            : []
        }
        onKeepMine={() => {
          if (!conflict) return
          const rev = conflict.revision
          setConflict(null)
          setBase((b) => ({ ...b, revision: rev }))
          save(rev)
        }}
        onTakeTheirs={() => {
          if (!conflict) return
          const next = { revision: conflict.revision, draft: toDraft(conflict) }
          setBase(next)
          setDraft(next.draft)
          setConflict(null)
          toast({ title: 'Versão mais nova carregada', tone: 'info' })
        }}
      />
    </PageLayout>
  )
}
