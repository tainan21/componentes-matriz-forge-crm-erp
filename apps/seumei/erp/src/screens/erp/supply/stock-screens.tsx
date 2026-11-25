'use client'

import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, ClipboardCheck, PackagePlus, ShoppingBag, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { dayKey, decimal, fmtDate, fmtDateTime, money, qty, relative } from '@/formatters'
import { type IngredientView, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { MovementType, StockMovement } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { CollectionToolbar, DataTable, type DataColumn, DescriptionList, Dialog, type FilterValues, PageHeader, PageLayout, Panel, SectionTabs, applyFilters, matchesSearch, useToast } from '@matriz/blocks'
import { AreaChart } from '@matriz/blocks/charts'
import { Button, CurrencyInput, Field, Input, SegmentedControl, Select } from '@matriz/primitives'
import { MOVEMENT_TYPE, STOCK_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge, StatCard, statGridClass, StockMeter, Timeline } from '@matriz/ui'

export const STOCK_TABS = [
  { href: '/erp/stock', label: 'Saldo' },
  { href: '/erp/ingredients', label: 'Ingredientes' },
  { href: '/erp/inventory-counts', label: 'Contagens' },
  { href: '/erp/stock-intelligence', label: 'Inteligência' },
  { href: '/erp/stock-history', label: 'Histórico' },
]

export const coverageLabel = (i: IngredientView) => (i.coverageDays === null ? 'sem consumo recente' : i.coverageDays < 1 ? 'menos de 1 dia' : `${decimal(Math.floor(i.coverageDays))} dias`)

/* ====================== Overview ====================== */

export function StockOverview() {
  return (
    <ModuleGate module="stock">
      <StockOverviewInner />
    </ModuleGate>
  )
}

function StockOverviewInner() {
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('attention')
  const [filters, setFilters] = useState<FilterValues>({})
  const [moving, setMoving] = useState<{ id: string; type: MovementType } | null>(null)
  const active = d.ingredients.filter((i) => i.active)
  const attention = active.filter((i) => i.status !== 'ok' || (i.coverageDays !== null && i.coverageDays < 3))
  const value = active.reduce((a, i) => a + Math.max(0, i.balance) * i.costCents, 0)
  const groups = [...new Set(active.map((i) => i.group))].sort()
  const rows = applyFilters(
    (view === 'attention' ? attention : active).filter((i) => matchesSearch(search, i.name, i.code ?? '', i.group)),
    filters,
    { status: (i) => i.status, group: (i) => i.group, supplier: (i) => i.supplierId ?? 'none' },
  )
  const columns: DataColumn<IngredientView>[] = [
    {
      id: 'name',
      header: 'Ingrediente',
      sortValue: (i) => i.name,
      cell: (i) => (
        <span className="flex flex-col">
          <span className="font-medium">{i.name}</span>
          <span className="text-xs text-muted-foreground">
            {i.group}
            {i.code ? ` · ${i.code}` : ''}
          </span>
        </span>
      ),
    },
    { id: 'meter', header: 'Saldo vs. mínimo', hideBelow: 'lg', cell: (i) => <StockMeter value={i.balance} min={i.minimum} max={Math.max(i.minimum * 3, i.balance)} label={`${i.name}: ${qty(i.balance, i.unit)} de mínimo ${qty(i.minimum, i.unit)}`} className="w-40" /> },
    { id: 'balance', header: 'Saldo', align: 'right', sortValue: (i) => i.balance / Math.max(0.001, i.minimum), cell: (i) => <span className={cn('tabular font-semibold', i.status === 'out' && 'text-destructive')}>{qty(i.balance, i.unit)}</span> },
    { id: 'coverage', header: 'Cobertura', sortValue: (i) => i.coverageDays ?? 9999, cell: (i) => <span className={cn('text-sm', i.coverageDays !== null && i.coverageDays < 3 && 'font-semibold text-warning')}>{coverageLabel(i)}</span> },
    { id: 'incoming', header: 'A caminho', hideBelow: 'xl', align: 'right', cell: (i) => (i.incoming > 0 ? <span className="tabular text-sm">{qty(i.incoming, i.unit)}</span> : <span className="text-muted-foreground">—</span>) },
    { id: 'status', header: 'Status', sortValue: (i) => i.status, cell: (i) => <VocabBadge meta={STOCK_STATUS[i.status]} /> },
    {
      id: 'act',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      cell: (i) => (
        <span className="relative z-10 flex justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Entrada de ${i.name}`} onClick={() => setMoving({ id: i.id, type: 'entry' })}>
            <ArrowDownToLine aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Saída de ${i.name}`} onClick={() => setMoving({ id: i.id, type: 'loss' })}>
            <ArrowUpFromLine aria-hidden="true" />
          </Button>
        </span>
      ),
    },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Estoque"
        description="Saldo é a soma das movimentações. Cobertura é estimada pelo consumo dos últimos 14 dias."
        actions={
          <>
            <LinkButton href="/erp/inventory-counts" variant="secondary" icon={<ClipboardCheck aria-hidden="true" />}>
              Contar estoque
            </LinkButton>
            <LinkButton href="/erp/purchases/new" variant="primary" icon={<ShoppingBag aria-hidden="true" />}>
              Nova compra
            </LinkButton>
          </>
        }
        tabs={<SectionTabs items={STOCK_TABS} active="/erp/stock" label="Estoque" />}
      />
      <section aria-label="Resumo do estoque" className={statGridClass(4)}>
        <StatCard label="Valor em estoque" value={money(value)} provenance="estimate" footer={<span>pelo custo médio cadastrado</span>} />
        <StatCard label="Abaixo do limite" value={String(active.filter((i) => i.status === 'low').length)} tone={active.some((i) => i.status === 'low') ? 'attention' : 'default'} footer={<span>de {active.length} ingredientes</span>} />
        <StatCard label="Zerados" value={String(active.filter((i) => i.status === 'out').length)} footer={<span>reponha antes do próximo turno</span>} />
        <StatCard label="Compras a caminho" value={String(state.purchases.filter((p) => p.status === 'ordered' || p.status === 'partial').length)} provenance="pending" footer={<span>pedidas ou recebidas em parte</span>} href="/erp/purchases" />
      </section>
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Nome, código ou grupo"
            views={[
              { id: 'attention', label: 'Precisa de atenção', count: attention.length },
              { id: 'all', label: 'Todos', count: active.length },
            ]}
            activeView={view}
            onViewChange={setView}
            filters={[
              { id: 'status', label: 'Status', multiple: true, options: Object.entries(STOCK_STATUS).map(([value, m]) => ({ value, label: m.label })) },
              { id: 'group', label: 'Grupo', multiple: true, options: groups.map((g) => ({ value: g, label: g })) },
              { id: 'supplier', label: 'Fornecedor', options: [...state.suppliers.map((s) => ({ value: s.id, label: s.name })), { value: 'none', label: 'Sem fornecedor' }] },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
            trailing={
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    'estoque.csv',
                    ['Ingrediente', 'Grupo', 'Unidade', 'Saldo', 'Mínimo', 'Status', 'Cobertura (dias)'],
                    rows.map((i) => [i.name, i.group, i.unit, String(i.balance).replace('.', ','), String(i.minimum).replace('.', ','), STOCK_STATUS[i.status].label, i.coverageDays === null ? '' : i.coverageDays.toFixed(1).replace('.', ',')]),
                  )
                }
              >
                CSV
              </Button>
            }
          />
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(i) => i.id}
          caption="Saldo de estoque"
          rowHref={(i) => `/erp/stock/${i.id}`}
          defaultSort={{ id: 'balance', dir: 'asc' }}
          empty={<EmptyState variant="no-results" title={view === 'attention' ? 'Tudo em dia' : 'Nada encontrado'} description={view === 'attention' ? 'Nenhum ingrediente abaixo do limite ou com cobertura curta.' : 'Ajuste a busca ou os filtros.'} />}
          mobileCard={(i) => (
            <span className="flex items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{i.name}</span>
                <span className="text-xs text-muted-foreground">{coverageLabel(i)}</span>
              </span>
              <span className="tabular font-semibold">{qty(i.balance, i.unit)}</span>
              <VocabBadge meta={STOCK_STATUS[i.status]} />
            </span>
          )}
        />
      </Panel>
      {moving && <MoveStockDialog ingredientId={moving.id} initialType={moving.type} onClose={() => setMoving(null)} />}
    </PageLayout>
  )
}

/* ====================== Movement dialog ====================== */

const REASONS: Record<MovementType, string[]> = {
  entry: ['Compra avulsa', 'Doação / brinde', 'Transferência recebida', 'Produção interna'],
  exit: ['Uso interno', 'Transferência enviada'],
  loss: ['Vencido', 'Quebra / avaria', 'Erro de preparo', 'Furto ou extravio'],
  consumption: ['Consumo na produção'],
  adjustment: ['Correção de saldo'],
}

export function MoveStockDialog({ ingredientId, initialType = 'entry', onClose }: { ingredientId: string; initialType?: MovementType; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const ing = derive(state).ingredientById.get(ingredientId)
  const [type, setType] = useState<MovementType>(initialType === 'consumption' ? 'exit' : initialType)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState(REASONS[type][0])
  const [note, setNote] = useState('')
  if (!ing) return null
  const n = Number(amount.replace(',', '.'))
  const valid = Number.isFinite(n) && (type === 'adjustment' ? n >= 0 : n > 0)
  const after = !valid ? null : type === 'adjustment' ? n : type === 'entry' ? ing.balance + n : ing.balance - n
  const step = ing.unit === 'un' ? '1' : '0.001'
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Movimentar ${ing.name}`}
      description={`Saldo atual: ${qty(ing.balance, ing.unit)}. Toda movimentação fica no histórico com autor e motivo.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!valid}
            onClick={() => {
              actions.moveStock({ ingredientId, type, quantity: type === 'adjustment' ? Math.round((n - ing.balance) * 1000) / 1000 : n, reason, note: note || undefined })
              undoToast(`${MOVEMENT_TYPE[type].label} registrada`, `${ing.name}: ${qty(after ?? 0, ing.unit)}`)
              onClose()
            }}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl
          label="Tipo"
          value={type}
          onValueChange={(t) => {
            setType(t)
            setReason(REASONS[t][0])
          }}
          options={[
            { value: 'entry', label: 'Entrada' },
            { value: 'loss', label: 'Perda' },
            { value: 'exit', label: 'Saída' },
            { value: 'adjustment', label: 'Corrigir saldo' },
          ]}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === 'adjustment' ? 'Saldo correto' : 'Quantidade'} error={amount && !valid ? 'Informe um número válido' : undefined}>
            <Input type="number" inputMode="decimal" min={0} step={step} value={amount} onChange={(e) => setAmount(e.target.value)} suffix={ing.unit} autoFocus />
          </Field>
          <Field label="Motivo">
            <Select value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS[type].map((r) => ({ value: r, label: r }))} />
          </Field>
        </div>
        <Field label="Observação" optional>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: lote 0423, NF 1182" />
        </Field>
        {after !== null && (
          <p className={cn('rounded-xl px-3 py-2 text-sm', after < 0 ? 'bg-destructive/10 text-destructive' : after < ing.minimum ? 'bg-warning/12' : 'bg-sunken/70')}>
            Saldo depois: <span className="tabular font-semibold">{qty(after, ing.unit)}</span>
            {after < 0 ? ' · ficará negativo' : after < ing.minimum ? ' · abaixo do mínimo' : ''}
          </p>
        )}
      </div>
    </Dialog>
  )
}

/* ====================== Item detail ====================== */

export function StockItemDetail({ ingredientId }: { ingredientId: string }) {
  const state = useErp()
  const ing = derive(state).ingredientById.get(ingredientId)
  return <ModuleGate module="stock">{ing ? <StockItemInner ing={ing} /> : <RecordNotFound entity="Ingrediente" backHref="/erp/stock" backLabel="Voltar para estoque" />}</ModuleGate>
}

function StockItemInner({ ing }: { ing: IngredientView }) {
  const now = useNow()
  const state = useErp()
  const d = derive(state)
  const [moving, setMoving] = useState<MovementType | null>(null)
  const [typeFilter, setTypeFilter] = useState<'all' | MovementType>('all')
  const movements = state.movements.filter((m) => m.ingredientId === ing.id)
  const shown = movements.filter((m) => typeFilter === 'all' || m.type === typeFilter).slice(0, 40)
  const usedBy = state.recipes.filter((r) => r.items.some((it) => it.ingredientId === ing.id))

  // Balance curve: walk movements backwards from today's balance for the last 21 days.
  const days = Array.from({ length: 21 }, (_, i) => dayKey(now - (20 - i) * 86400_000))
  const deltaByDay = new Map<string, number>()
  for (const m of movements) deltaByDay.set(dayKey(m.at), (deltaByDay.get(dayKey(m.at)) ?? 0) + m.quantity)
  const curve: number[] = []
  let running = ing.balance
  for (let i = days.length - 1; i >= 0; i--) {
    curve.unshift(Math.max(0, Math.round(running * 100) / 100))
    running -= deltaByDay.get(days[i]) ?? 0
  }

  return (
    <PageLayout>
      <PageHeader
        eyebrow={ing.group}
        title={ing.name}
        description={`${ing.code ? `${ing.code} · ` : ''}unidade ${ing.unit} · custo ${money(ing.costCents)}/${ing.unit}`}
        meta={
          <>
            <VocabBadge meta={STOCK_STATUS[ing.status]} />
            <ProvenanceBadge kind="estimate" compact />
            <span className="text-xs text-muted-foreground">cobertura {coverageLabel(ing)}</span>
          </>
        }
        actions={
          <>
            <LinkButton href="/erp/stock" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Estoque
            </LinkButton>
            <Button variant="secondary" icon={<SlidersHorizontal aria-hidden="true" />} onClick={() => setMoving('adjustment')}>
              Corrigir saldo
            </Button>
            <Button variant="secondary" icon={<ArrowUpFromLine aria-hidden="true" />} onClick={() => setMoving('loss')}>
              Saída
            </Button>
            <Button variant="primary" icon={<ArrowDownToLine aria-hidden="true" />} onClick={() => setMoving('entry')}>
              Entrada
            </Button>
          </>
        }
      />
      {ing.status !== 'ok' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-border-strong bg-warning/12 px-4 py-3">
          <TriangleAlert className="size-5 text-warning" aria-hidden="true" />
          <p className="flex-1 text-sm">
            <span className="font-semibold">{ing.status === 'out' ? 'Zerado.' : 'Abaixo do mínimo.'}</span> {ing.incoming > 0 ? `${qty(ing.incoming, ing.unit)} já estão a caminho.` : 'Nenhuma compra aberta para este item.'}
          </p>
          <LinkButton href={`/erp/stock/${ing.id}/purchase`} variant="ink" size="sm" icon={<PackagePlus aria-hidden="true" />}>
            Planejar reposição
          </LinkButton>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Saldo nos últimos 21 dias" description="Reconstruído a partir das movimentações.">
            <AreaChart labels={days.map((k) => fmtDate(k + 'T12:00:00-03:00'))} series={[{ id: 'bal', label: 'Saldo', values: curve }]} format={(n) => qty(n, ing.unit)} ariaLabel={`Saldo de ${ing.name} nos últimos 21 dias`} height={200} />
          </Panel>
          <Panel
            title="Movimentações"
            flush
            actions={
              <Select
                size="sm"
                aria-label="Filtrar por tipo"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | MovementType)}
                options={[{ value: 'all', label: 'Todos os tipos' }, ...Object.entries(MOVEMENT_TYPE).map(([value, m]) => ({ value, label: m.label }))]}
              />
            }
          >
            {shown.length === 0 ? (
              <div className="p-5">
                <EmptyState variant="no-results" title="Sem movimentações deste tipo" />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {shown.map((m) => (
                  <MovementRow key={m.id} m={m} unit={ing.unit} actor={d.memberName.get(m.actorId)} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel title="Números">
            <DescriptionList
              columns={1}
              items={[
                { label: 'Saldo', value: <span className="tabular font-display text-2xl font-bold">{qty(ing.balance, ing.unit)}</span> },
                { label: 'Mínimo', value: qty(ing.minimum, ing.unit) },
                { label: 'Consumo médio', value: `${qty(Math.round(ing.dailyUse * 100) / 100, ing.unit)}/dia`, hint: 'Estimativa, últimos 14 dias' },
                { label: 'A caminho', value: ing.incoming ? qty(ing.incoming, ing.unit) : '—' },
                { label: 'Última movimentação', value: ing.lastMovementAt ? relative(ing.lastMovementAt) : '—' },
                {
                  label: 'Fornecedor',
                  value: ing.supplierId ? (
                    <MzLink href={`/erp/suppliers/${ing.supplierId}`} className="font-medium underline-offset-4 hover:underline">
                      {d.supplierName.get(ing.supplierId)}
                    </MzLink>
                  ) : (
                    'Não definido'
                  ),
                },
              ]}
            />
          </Panel>
          <Panel title="Usado em" description={usedBy.length ? `${usedBy.length} ficha(s) técnica(s)` : undefined}>
            {usedBy.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma receita usa este ingrediente.</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {usedBy.map((r) => {
                  const pv = d.variantById.get(r.variantId)
                  const it = r.items.find((x) => x.ingredientId === ing.id)!
                  return pv ? (
                    <li key={r.variantId}>
                      <MzLink href={`/erp/products/${pv.product.id}/recipe`} className="flex justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-accent">
                        <span className="truncate">
                          {pv.product.name}
                          {pv.product.variants.length > 1 ? ` · ${pv.variant.name}` : ''}
                        </span>
                        <span className="tabular text-muted-foreground">{qty(it.quantity / r.yield, ing.unit)}</span>
                      </MzLink>
                    </li>
                  ) : null
                })}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
      {moving && <MoveStockDialog ingredientId={ing.id} initialType={moving} onClose={() => setMoving(null)} />}
    </PageLayout>
  )
}

export function MovementRow({ m, unit, actor, showName }: { m: StockMovement; unit: IngredientView['unit']; actor?: string; showName?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
      <VocabBadge meta={MOVEMENT_TYPE[m.type]} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">
          {showName ? `${showName} · ` : ''}
          {m.reason}
        </span>
        <span className="text-xs text-muted-foreground">
          {fmtDateTime(m.at)} · {actor ?? 'Sistema'}
          {m.ref ? ` · ${m.ref.label}` : ''}
          {m.note ? ` · ${m.note}` : ''}
        </span>
      </span>
      <span className={cn('tabular font-semibold', m.quantity > 0 ? 'text-success' : 'text-foreground')}>
        {m.quantity > 0 ? '+' : ''}
        {qty(m.quantity, unit)}
      </span>
    </li>
  )
}

/* ====================== Replenishment planner (single item) ====================== */

export function StockItemPurchase({ ingredientId }: { ingredientId: string }) {
  const state = useErp()
  const ing = derive(state).ingredientById.get(ingredientId)
  return <ModuleGate module="stock">{ing ? <PurchasePlanner ing={ing} /> : <RecordNotFound entity="Ingrediente" backHref="/erp/stock" backLabel="Voltar para estoque" />}</ModuleGate>
}

function PurchasePlanner({ ing }: { ing: IngredientView }) {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const { toast } = useToast()
  const [days, setDays] = useState(7)
  const supplier = state.suppliers.find((s) => s.id === ing.supplierId)
  const lead = supplier?.leadDays ?? 2
  const target = ing.minimum + ing.dailyUse * (days + lead)
  const suggestion = Math.max(0, Math.ceil((target - ing.balance - ing.incoming) * (ing.unit === 'un' ? 1 : 10)) / (ing.unit === 'un' ? 1 : 10))
  const [quantity, setQuantity] = useState<string>('')
  const [cost, setCost] = useState<number | null>(ing.costCents)
  const [supplierId, setSupplierId] = useState(ing.supplierId ?? state.suppliers[0]?.id ?? '')
  const q = quantity === '' ? suggestion : Number(quantity.replace(',', '.'))
  const expected = new Date(now + lead * 86400_000).toISOString()
  const create = (status: 'draft' | 'planned') => {
    if (!(q > 0) || !supplierId) return
    const id = actions.createPurchase({ supplierId, items: [{ ingredientId: ing.id, quantity: q, unitCostCents: cost ?? ing.costCents }], expectedAt: expected, notes: `Reposição para ${days} dias de cobertura`, status })
    toast({ title: status === 'draft' ? 'Rascunho de compra criado' : 'Compra planejada', description: 'Revise e envie ao fornecedor quando quiser.', tone: 'success' })
    router.push(`/erp/purchases/${id}`)
  }
  return (
    <PageLayout width="narrow">
      <PageHeader
        eyebrow="Reposição"
        title={`Comprar ${ing.name.toLowerCase()}`}
        description="Sugestão para cobrir o consumo do período mais o prazo do fornecedor, sem passar do necessário."
        meta={<ProvenanceBadge kind="forecast" />}
        actions={
          <LinkButton href={`/erp/stock/${ing.id}`} variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
            Voltar
          </LinkButton>
        }
      />
      <Panel title="Cálculo">
        <SegmentedControl
          label="Cobrir quantos dias"
          value={String(days)}
          onValueChange={(v) => {
            setDays(Number(v))
            setQuantity('')
          }}
          options={[3, 7, 14, 30].map((n) => ({ value: String(n), label: `${n} dias` }))}
        />
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          {[
            ['Saldo agora', qty(ing.balance, ing.unit)],
            ['Já a caminho', qty(ing.incoming, ing.unit)],
            ['Consumo previsto', `${qty(Math.round(ing.dailyUse * (days + lead) * 10) / 10, ing.unit)} (${days}+${lead} dias)`],
            ['Manter mínimo de', qty(ing.minimum, ing.unit)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 rounded-xl bg-sunken/70 px-3 py-2">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="tabular font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 rounded-2xl border-2 border-border-strong bg-primary/15 px-4 py-3 text-sm">
          Sugerido: <span className="tabular font-display text-xl font-bold">{qty(suggestion, ing.unit)}</span>
          {suggestion === 0 && ' · o saldo e as compras abertas já cobrem o período.'}
        </p>
      </Panel>
      <Panel title="Pedido">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Quantidade">
            <Input type="number" min={0} step={ing.unit === 'un' ? 1 : 0.1} value={quantity === '' ? String(suggestion) : quantity} onChange={(e) => setQuantity(e.target.value)} suffix={ing.unit} />
          </Field>
          <Field label={`Custo por ${ing.unit}`}>
            <CurrencyInput valueCents={cost} onValueChange={setCost} />
          </Field>
          <Field label="Fornecedor">
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} options={state.suppliers.filter((s) => s.active).map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Total estimado <span className="tabular font-semibold text-foreground">{money(Math.round((q || 0) * (cost ?? 0)))}</span> · chegada prevista {fmtDate(expected)}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={!(q > 0)} onClick={() => create('draft')}>
            Salvar rascunho
          </Button>
          <Button variant="primary" disabled={!(q > 0)} onClick={() => create('planned')} icon={<ShoppingBag aria-hidden="true" />}>
            Planejar compra
          </Button>
        </div>
      </Panel>
    </PageLayout>
  )
}

export function MovementTimeline({ movements }: { movements: StockMovement[] }) {
  const state = useErp()
  const d = derive(state)
  return (
    <Timeline
      items={movements.map((m) => {
        const ing = d.ingredientById.get(m.ingredientId)
        return { id: m.id, title: `${MOVEMENT_TYPE[m.type].label}: ${ing?.name ?? '?'} ${m.quantity > 0 ? '+' : ''}${ing ? qty(m.quantity, ing.unit) : m.quantity}`, description: m.reason, time: fmtDateTime(m.at), actor: d.memberName.get(m.actorId), tone: MOVEMENT_TYPE[m.type].tone }
      })}
    />
  )
}
