'use client'

import { Archive, CheckCircle2, Download, LayoutGrid, List, Plus, Star, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { money, percent } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Product } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { BulkActionBar, CollectionToolbar, DataTable, type DataColumn, type FilterValues, PageHeader, PageLayout, Panel, applyFilters, matchesSearch } from '@matriz/blocks'
import { Badge, Button, SegmentedControl } from '@matriz/primitives'
import { CategoryDot, PRODUCT_STATUS, PRODUCT_TYPE, ProductThumb, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'

type View = 'all' | 'active' | 'draft' | 'archived' | 'no_recipe' | 'favorites'

export function ProductsList() {
  return (
    <ModuleGate module="catalog">
      <ProductsListInner />
    </ModuleGate>
  )
}

function ProductsListInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('active')
  const [filters, setFilters] = useState<FilterValues>({})
  const [layout, setLayout] = useState<'table' | 'grid'>('table')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const cats = useMemo(() => new Map(state.categories.map((c) => [c.id, c])), [state.categories])

  const hasRecipe = (p: Product) => p.type !== 'prepared' || p.variants.every((v) => d.recipeByVariant.has(v.id))
  const viewFilter: Record<View, (p: Product) => boolean> = {
    all: (p) => p.status !== 'archived',
    active: (p) => p.status === 'active',
    draft: (p) => p.status === 'draft',
    archived: (p) => p.status === 'archived',
    no_recipe: (p) => p.status !== 'archived' && !hasRecipe(p),
    favorites: (p) => p.favorite && p.status === 'active',
  }

  const rows = applyFilters(
    state.products.filter(viewFilter[view]).filter((p) => matchesSearch(search, p.name, p.description, ...p.tags, ...p.variants.map((v) => v.sku))),
    filters,
    { category: (p) => p.categoryId, type: (p) => p.type, channel: (p) => p.channels },
  )

  const marginOf = (p: Product) => {
    const v = p.variants[0]
    const c = d.recipeCost.get(v.id)
    return typeof c === 'number' && v.priceCents ? (v.priceCents - c) / v.priceCents : null
  }

  const columns: DataColumn<Product>[] = [
    {
      id: 'name',
      header: 'Produto',
      sortValue: (p) => p.name,
      cell: (p) => (
        <span className="flex items-center gap-3">
          <ProductThumb name={p.name} image={p.image} color={cats.get(p.categoryId)?.color} />
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5 font-medium">
              {p.name}
              {p.favorite && <Star className="size-3.5 fill-primary text-primary" aria-label="Favorito do balcão" />}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CategoryDot color={cats.get(p.categoryId)?.color ?? 1} />
              {cats.get(p.categoryId)?.name}
            </span>
          </span>
        </span>
      ),
    },
    {
      id: 'price',
      header: 'Preço',
      align: 'right',
      sortValue: (p) => p.variants[0]?.priceCents ?? 0,
      cell: (p) => {
        const prices = p.variants.map((v) => v.priceCents)
        const min = Math.min(...prices)
        const max = Math.max(...prices)
        return <span className="tabular font-medium">{min === max ? money(min) : `${money(min)} – ${money(max)}`}</span>
      },
    },
    { id: 'variants', header: 'Variantes', align: 'center', hideBelow: 'lg', sortValue: (p) => p.variants.length, cell: (p) => <span className="tabular">{p.variants.length}</span> },
    {
      id: 'margin',
      header: 'Margem est.',
      align: 'right',
      hideBelow: 'lg',
      sortValue: (p) => marginOf(p),
      cell: (p) => {
        const m = marginOf(p)
        if (p.type === 'resale') return <span className="text-xs text-muted-foreground">revenda</span>
        if (m === null)
          return (
            <MzLink href={`/erp/products/${p.id}/recipe`} className="relative z-10 text-xs font-medium text-warning underline-offset-4 hover:underline">
              sem ficha
            </MzLink>
          )
        return <span className={cn('tabular', m < 0.55 ? 'text-warning' : 'text-success')}>{percent(m)}</span>
      },
    },
    { id: 'type', header: 'Tipo', hideBelow: 'xl', cell: (p) => <span className="text-sm text-muted-foreground">{PRODUCT_TYPE[p.type]}</span> },
    {
      id: 'channels',
      header: 'Venda',
      hideBelow: 'xl',
      cell: (p) => (
        <span className="flex gap-1">
          {p.channels.includes('counter') && <Badge>Balcão</Badge>}
          {p.channels.includes('online') && <Badge tone="info">Loja</Badge>}
          {p.channels.length === 0 && <span className="text-xs text-muted-foreground">nenhum</span>}
        </span>
      ),
    },
    { id: 'status', header: 'Status', sortValue: (p) => p.status, cell: (p) => <VocabBadge meta={PRODUCT_STATUS[p.status]} /> },
  ]

  const counts: Record<View, number> = Object.fromEntries((Object.keys(viewFilter) as View[]).map((v) => [v, state.products.filter(viewFilter[v]).length])) as Record<View, number>
  const ids = [...selected]

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Catálogo"
        description="Todos os seus produtos: preços, variantes, fichas técnicas e onde cada item é vendido."
        actions={
          <>
            <LinkButton href="/erp/products/import" variant="ghost" icon={<Upload aria-hidden="true" />}>
              Importar
            </LinkButton>
            <LinkButton href="/erp/products/export" variant="ghost" icon={<Download aria-hidden="true" />}>
              Exportar
            </LinkButton>
            <LinkButton href="/erp/products/new" variant="primary" icon={<Plus aria-hidden="true" />}>
              Novo produto
            </LinkButton>
          </>
        }
      />
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar por nome, SKU ou tag"
            views={[
              { id: 'active', label: 'Ativos', count: counts.active },
              { id: 'all', label: 'Todos', count: counts.all },
              { id: 'draft', label: 'Rascunhos', count: counts.draft },
              { id: 'no_recipe', label: 'Sem ficha técnica', count: counts.no_recipe },
              { id: 'favorites', label: 'Favoritos do balcão', count: counts.favorites },
              { id: 'archived', label: 'Arquivados', count: counts.archived },
            ]}
            activeView={view}
            onViewChange={(v) => {
              setView(v as View)
              setSelected(new Set())
            }}
            filters={[
              { id: 'category', label: 'Categoria', multiple: true, options: state.categories.map((c) => ({ value: c.id, label: c.name, count: state.products.filter((p) => p.categoryId === c.id).length })) },
              { id: 'type', label: 'Tipo', options: Object.entries(PRODUCT_TYPE).map(([value, label]) => ({ value, label })) },
              { id: 'channel', label: 'Onde vende', multiple: true, options: [{ value: 'counter', label: 'Balcão' }, { value: 'online', label: 'Loja online' }] },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
            trailing={
              <SegmentedControl
                label="Visualização"
                size="sm"
                value={layout}
                onValueChange={setLayout}
                options={[
                  { value: 'table', label: <span className="sr-only">Tabela</span>, icon: <List className="size-4" aria-hidden="true" /> },
                  { value: 'grid', label: <span className="sr-only">Grade</span>, icon: <LayoutGrid className="size-4" aria-hidden="true" /> },
                ]}
              />
            }
          />
        </div>
        {layout === 'table' ? (
          <DataTable
            rows={rows}
            columns={columns}
            getRowId={(p) => p.id}
            caption="Lista de produtos"
            rowHref={(p) => `/erp/products/${p.id}`}
            selectable
            selected={selected}
            onSelectedChange={setSelected}
            defaultSort={{ id: 'name', dir: 'asc' }}
            empty={<Empty search={search} onClear={() => { setSearch(''); setFilters({}) }} />}
            mobileCard={(p) => (
              <span className="flex items-center gap-3">
                <ProductThumb name={p.name} image={p.image} color={cats.get(p.categoryId)?.color} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {cats.get(p.categoryId)?.name} · {p.variants.length} variante(s)
                  </span>
                </span>
                <span className="tabular text-sm font-semibold">{money(p.variants[0]?.priceCents ?? 0)}</span>
              </span>
            )}
          />
        ) : rows.length === 0 ? (
          <div className="p-4">
            <Empty search={search} onClear={() => { setSearch(''); setFilters({}) }} />
          </div>
        ) : (
          <ul className="grid gap-3 p-4 pt-0 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {rows.map((p) => (
              <li key={p.id}>
                <MzLink href={`/erp/products/${p.id}`} className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/30">
                  <div className="flex items-start justify-between gap-2">
                    <ProductThumb name={p.name} image={p.image} color={cats.get(p.categoryId)?.color} size="lg" />
                    <VocabBadge meta={PRODUCT_STATUS[p.status]} />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-display font-semibold tracking-tight">{p.name}</span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">{p.description}</span>
                  </div>
                  <div className="mt-auto flex items-center justify-between text-sm">
                    <span className="tabular font-semibold">{money(p.variants[0]?.priceCents ?? 0)}</span>
                    <span className="text-xs text-muted-foreground">{p.variants.length > 1 ? `${p.variants.length} variantes` : PRODUCT_TYPE[p.type]}</span>
                  </div>
                </MzLink>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <BulkActionBar count={selected.size} onClear={() => setSelected(new Set())} noun="produto selecionado">
        <Button
          size="sm"
          variant="secondary"
          icon={<CheckCircle2 aria-hidden="true" />}
          onClick={() => {
            actions.setProductsStatus(ids, 'active')
            setSelected(new Set())
            undoToast(`${ids.length} produto(s) ativado(s)`)
          }}
        >
          Ativar
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Archive aria-hidden="true" />}
          onClick={() => {
            actions.setProductsStatus(ids, 'archived')
            setSelected(new Set())
            undoToast(`${ids.length} produto(s) arquivado(s)`, 'Saem do balcão e da loja. O histórico de vendas fica.')
          }}
        >
          Arquivar
        </Button>
      </BulkActionBar>
    </PageLayout>
  )
}

function Empty({ search, onClear }: { search: string; onClear: () => void }) {
  return (
    <EmptyState
      variant="no-results"
      title={search ? `Nada encontrado para “${search}”` : 'Nenhum produto nesta visão'}
      description="Tente outra visão, limpe os filtros ou cadastre um produto novo."
      action={
        <Button variant="secondary" size="sm" onClick={onClear}>
          Limpar busca e filtros
        </Button>
      }
      secondary={
        <LinkButton href="/erp/products/new" variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>
          Novo produto
        </LinkButton>
      }
    />
  )
}
