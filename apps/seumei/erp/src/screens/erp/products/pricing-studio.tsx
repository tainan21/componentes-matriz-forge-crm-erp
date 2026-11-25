'use client'

import { Calculator, RotateCcw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { dayKey, money, moneyCompact, percent } from '@/formatters'
import { derive, periodRange } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import { comboCostOf } from '@/domain/catalog/combos'
import { breakdown, priceForContribution } from '@/domain/catalog/pricing'
import { LinkButton, ModuleGate } from '@/screens/erp/common/helpers'
import { toDraft } from '@/screens/erp/products/product-form'
import { Callout, ConfirmDialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, SearchInput, SegmentedControl, Slider } from '@matriz/primitives'
import { ProductThumb } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'
import { ProvenanceBadge, StatCard, statGridClass } from '@matriz/ui'

interface Row {
  productId: string
  variantId: string
  name: string
  variant: string
  color: number
  price: number
  cost: number
  volume30: number
  combo: boolean
}

/** Pricing studio: what-if scenarios on cost and price. Nothing changes until "Aplicar preços". */
export function PricingStudio() {
  return (
    <ModuleGate module="catalog">
      <PricingInner />
    </ModuleGate>
  )
}

function PricingInner() {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const [costShock, setCostShock] = useState(0)
  const [target, setTarget] = useState(0.65)
  const [feeRate, setFeeRate] = useState(0)
  const [rounding, setRounding] = useState<'10' | '50' | '90'>('50')
  const [overrides, setOverrides] = useState<Record<string, number>>({})
  const [search, setSearch] = useState('')
  const [confirm, setConfirm] = useState(false)

  const rows = useMemo<Row[]>(() => {
    const { keys } = periodRange('30d')
    const set = new Set(keys)
    const vol = new Map<string, number>()
    for (const o of state.orders) if (!o.simulated && o.status !== 'canceled' && set.has(dayKey(o.createdAt))) for (const it of o.items) vol.set(it.variantId, (vol.get(it.variantId) ?? 0) + it.quantity)
    const cats = new Map(state.categories.map((c) => [c.id, c.color]))
    const comboByProduct = new Map((state.combos ?? []).filter((c) => c.status !== 'archived' && c.legacyProductId).map((c) => [c.legacyProductId!, c]))
    return state.products
      .filter((p) => p.status === 'active' && p.type !== 'resale')
      .flatMap((p) =>
        p.variants.flatMap((v) => {
          // A combo's cost is the sum of its components; without a composition it stays out (no fake 99% margin).
          const combo = p.type === 'combo' ? comboByProduct.get(p.id) : undefined
          const cost = p.type === 'combo' ? (combo ? comboCostOf(combo, (id) => d.recipeCost.get(id)).cents : null) : d.recipeCost.get(v.id)
          return typeof cost === 'number' ? [{ productId: p.id, variantId: v.id, name: p.name, variant: p.variants.length > 1 ? v.name : '', color: cats.get(p.categoryId) ?? 1, price: v.priceCents, cost, volume30: vol.get(v.id) ?? 0, combo: p.type === 'combo' }] : []
        }),
      )
  }, [state.orders, state.products, state.categories, state.combos, d.recipeCost])
  const combosWithoutCost = state.products.filter((p) => p.status === 'active' && p.type === 'combo' && !rows.some((r) => r.productId === p.id)).length

  const roundTo = (cents: number) => {
    if (rounding === '10') return Math.ceil(cents / 10) * 10
    if (rounding === '50') return Math.ceil(cents / 50) * 50
    return Math.ceil((cents + 10) / 100) * 100 - 10
  }
  const shocked = (r: Row) => Math.round(r.cost * (1 + costShock / 100))
  const suggestion = (r: Row) => roundTo(priceForContribution(shocked(r), target, feeRate) ?? r.price)
  const contributionOf = (price: number, cost: number) => breakdown(price, cost, feeRate).contributionRatio ?? 0
  const newPrice = (r: Row) => overrides[r.variantId] ?? r.price
  const visible = rows.filter((r) => `${r.name} ${r.variant}`.toLowerCase().includes(search.toLowerCase()))

  const totals = rows.reduce(
    (a, r) => {
      const c = shocked(r)
      a.revNow += r.price * r.volume30
      a.revNew += newPrice(r) * r.volume30
      a.marginNow += breakdown(r.price, r.cost, feeRate).contribution * r.volume30
      a.marginNew += breakdown(newPrice(r), c, feeRate).contribution * r.volume30
      return a
    },
    { revNow: 0, revNew: 0, marginNow: 0, marginNew: 0 },
  )
  const changed = rows.filter((r) => overrides[r.variantId] !== undefined && overrides[r.variantId] !== r.price)

  const apply = () => {
    const byProduct = new Map<string, Row[]>()
    for (const r of changed) byProduct.set(r.productId, [...(byProduct.get(r.productId) ?? []), r])
    for (const [productId, list] of byProduct) {
      const p = state.products.find((x) => x.id === productId)
      if (!p) continue
      const draft = toDraft(p)
      draft.variants = draft.variants.map((v) => {
        const r = list.find((x) => x.variantId === v.id)
        return r ? { ...v, priceCents: newPrice(r) } : v
      })
      actions.updateProduct(productId, draft, p.revision)
    }
    toast({ title: 'Preços aplicados', description: `${changed.length} variante(s) atualizada(s). O balcão e a loja já usam os novos valores.`, tone: 'success' })
    setOverrides({})
    setConfirm(false)
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Estúdio de preços"
        description="Simule aumento de insumos, defina a margem que você quer e veja o efeito no faturamento antes de mexer em qualquer preço."
        meta={<ProvenanceBadge kind="estimate" />}
        actions={
          <>
            <Button variant="ghost" icon={<RotateCcw aria-hidden="true" />} onClick={() => { setOverrides({}); setCostShock(0) }} disabled={changed.length === 0 && costShock === 0}>
              Zerar cenário
            </Button>
            <Button variant="primary" onClick={() => setConfirm(true)} disabled={changed.length === 0}>
              Aplicar {changed.length || ''} preço(s)
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title="Cenário" className="lg:sticky lg:top-20 lg:self-start">
          <div className="flex flex-col gap-6">
            <Slider label="Variação no custo dos insumos" value={costShock} min={-20} max={40} display={`${costShock > 0 ? '+' : ''}${costShock}%`} onValueChange={setCostShock} hint="Ex.: o leite subiu 12%? Simule aqui." />
            <Slider label="Margem de contribuição desejada" value={Math.round(target * 100)} min={30} max={85} display={percent(target)} onValueChange={(n) => setTarget(n / 100)} hint="O que sobra do preço depois do custo e das taxas." />
            <Slider label="Taxas sobre a venda" value={Math.round(feeRate * 100)} min={0} max={30} display={percent(feeRate)} onValueChange={(n) => setFeeRate(n / 100)} hint="Cartão, app de delivery, comissão. 0% = só o custo." />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Arredondar sugestões</span>
              <SegmentedControl label="Arredondamento" value={rounding} onValueChange={setRounding} size="sm" options={[{ value: '10', label: 'R$ 0,10' }, { value: '50', label: 'R$ 0,50' }, { value: '90', label: 'Final ,90' }]} />
            </div>
            <Button
              variant="ink"
              icon={<Sparkles aria-hidden="true" />}
              onClick={() => setOverrides(Object.fromEntries(rows.filter((r) => suggestion(r) > r.price).map((r) => [r.variantId, suggestion(r)])))}
            >
              Usar sugestões abaixo da meta
            </Button>
            <p className="text-[11px] leading-relaxed text-muted-foreground">Projeção assume o mesmo volume dos últimos 30 dias. Na vida real, preço afeta volume: use como referência, não como promessa.</p>
          </div>
        </Panel>

        <div className="flex flex-col gap-4">
          <section aria-label="Efeito do cenário" className={statGridClass()}>
            <StatCard label="Faturamento projetado (30d)" value={moneyCompact(totals.revNew)} delta={totals.revNow ? ((totals.revNew - totals.revNow) / totals.revNow) * 100 : null} deltaLabel="vs. preços atuais" provenance="forecast" />
            <StatCard label="Contribuição projetada (30d)" value={moneyCompact(totals.marginNew)} delta={totals.marginNow ? ((totals.marginNew - totals.marginNow) / totals.marginNow) * 100 : null} deltaLabel="vs. hoje" provenance="estimate" tone={totals.marginNew < totals.marginNow ? 'attention' : 'default'} />
            <StatCard label="Itens abaixo da meta" value={String(rows.filter((r) => contributionOf(newPrice(r), shocked(r)) < target).length)} footer={<span>de {rows.length} com ficha técnica</span>} provenance="estimate" />
          </section>
          {costShock !== 0 && (
            <Callout tone="warning" icon={<Calculator aria-hidden="true" />}>
              Custos simulados com {costShock > 0 ? '+' : ''}
              {costShock}%. Os custos reais dos ingredientes não mudam.
            </Callout>
          )}

          {combosWithoutCost > 0 && (
            <Callout tone="info" icon={<Calculator aria-hidden="true" />} action={<LinkButton href="/erp/combos" size="sm" variant="secondary">Abrir combos</LinkButton>}>
              {combosWithoutCost} combo(s) ficaram de fora: o custo de um combo vem dos itens dele. Defina a composição em Combos.
            </Callout>
          )}

          <Panel flush title="Variantes com ficha técnica" actions={<SearchInput value={search} onValueChange={setSearch} placeholder="Filtrar" className="w-48" />}>
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[52rem] text-sm">
                <caption className="sr-only">Preços, custos e margens por variante</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2.5 font-medium">Produto</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Custo</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Preço atual</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Markup</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Contribuição</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Sugerido</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Novo preço</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Nova contribuição</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const c = shocked(r)
                    const now = breakdown(r.price, r.cost, feeRate)
                    const mNow = now.contributionRatio ?? 0
                    const np = newPrice(r)
                    const mNew = contributionOf(np, c)
                    const sug = suggestion(r)
                    const edited = overrides[r.variantId] !== undefined && overrides[r.variantId] !== r.price
                    return (
                      <tr key={r.variantId} className={cn('border-b border-border last:border-0', edited && 'bg-primary/8')}>
                        <td className="px-4 py-2">
                          <span className="flex items-center gap-2.5">
                            <ProductThumb name={r.name} color={r.color} size="sm" />
                            <span className="flex flex-col">
                              <span className="flex items-center gap-1.5 font-medium">
                                {r.name}
                                {r.combo && <Badge tone="neutral">Combo</Badge>}
                              </span>
                              {r.variant && <span className="text-xs text-muted-foreground">{r.variant}</span>}
                            </span>
                          </span>
                        </td>
                        <td className="tabular px-3 py-2 text-right">
                          {money(c)}
                          {costShock !== 0 && <span className="block text-[11px] text-muted-foreground line-through">{money(r.cost)}</span>}
                        </td>
                        <td className="tabular px-3 py-2 text-right">{money(r.price)}</td>
                        <td className="tabular px-3 py-2 text-right text-muted-foreground">{now.markup ? `${now.markup.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}×` : '—'}</td>
                        <td className={cn('tabular px-3 py-2 text-right', mNow < target ? 'text-warning' : 'text-success')}>{percent(mNow)}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setOverrides({ ...overrides, [r.variantId]: sug })}
                            className="tabular rounded-md px-1.5 py-0.5 font-medium underline decoration-dotted underline-offset-4 hover:bg-accent"
                            aria-label={`Usar preço sugerido ${money(sug)} para ${r.name} ${r.variant}`}
                          >
                            {money(sug)}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <CurrencyInput
                            valueCents={np}
                            onValueChange={(cents) => setOverrides({ ...overrides, [r.variantId]: cents ?? r.price })}
                            aria-label={`Novo preço de ${r.name} ${r.variant}`}
                            className="w-32"
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span className={cn('tabular font-semibold', mNew < target ? 'text-warning' : 'text-success')}>{percent(mNew)}</span>
                          {edited && <Badge tone="brand" className="ml-2">{np > r.price ? '+' : ''}{money(np - r.price)}</Badge>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Aplicar ${changed.length} novo(s) preço(s)?`}
        consequences={[
          'Balcão e loja passam a usar os novos valores imediatamente.',
          'Pedidos já registrados mantêm o preço da hora da venda.',
          'Cada produto alterado ganha uma nova versão no histórico.',
        ]}
        confirmLabel="Aplicar preços"
        onConfirm={apply}
      >
        <ul className="mt-3 flex max-h-48 flex-col gap-1 overflow-y-auto text-sm scrollbar-thin">
          {changed.map((r) => (
            <li key={r.variantId} className="flex justify-between gap-2">
              <span className="truncate">
                {r.name} {r.variant}
              </span>
              <span className="tabular">
                {money(r.price)} → <strong>{money(newPrice(r))}</strong>
              </span>
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </PageLayout>
  )
}
