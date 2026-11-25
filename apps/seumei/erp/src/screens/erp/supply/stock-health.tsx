'use client'

import { ShoppingBag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { HEALTH_LABEL, type StockHealth, stockHealth, suggestPurchase } from '@/domain/supply/intelligence'
import { money } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import { LinkButton } from '@/screens/erp/common/helpers'
import { Panel } from '@matriz/blocks'
import { Badge, SegmentedControl } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

const TONE: Record<StockHealth, 'danger' | 'neutral' | 'warning' | 'success'> = { stockout: 'danger', idle: 'neutral', excess: 'warning', healthy: 'success' }
const FILTERS: { value: 'attention' | StockHealth | 'all'; label: string }[] = [
  { value: 'attention', label: 'Pedem atenção' },
  { value: 'stockout', label: 'Rupturas' },
  { value: 'idle', label: 'Parados' },
  { value: 'excess', label: 'Excesso' },
  { value: 'all', label: 'Todos' },
]

/** Turnover, idle/excess stock, stockouts and purchase suggestion by consumption (estimates). */
export function StockHealthPanels({ now }: { now: number }) {
  const state = useErp()
  const d = derive(state)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('attention')
  const [target, setTarget] = useState<'7' | '14' | '30'>('14')
  const health = useMemo(() => stockHealth(d.ingredients, state.movements, now), [d.ingredients, state.movements, now])
  const byId = new Map(health.map((h) => [h.id, h]))
  const tied = health.reduce((a, h) => a + h.tiedCents, 0)
  const stockouts = health.filter((h) => h.health === 'stockout').length
  const turnovers = health.map((h) => h.turnover).filter((t): t is number => t !== null)
  const avgTurnover = turnovers.length ? turnovers.reduce((a, b) => a + b, 0) / turnovers.length : null
  const rows = d.ingredients
    .filter((i) => i.active && byId.has(i.id))
    .filter((i) => {
      const h = byId.get(i.id)!.health
      return filter === 'all' ? true : filter === 'attention' ? h !== 'healthy' : h === filter
    })
    .sort((a, b) => byId.get(b.id)!.tiedCents - byId.get(a.id)!.tiedCents || (byId.get(b.id)!.stockoutDays - byId.get(a.id)!.stockoutDays))

  const lead = new Map(state.suppliers.map((s) => [s.id, s.leadDays]))
  const suggestions = d.ingredients
    .map((i) => ({ i, s: suggestPurchase(i, lead.get(i.supplierId ?? '') ?? 2, Number(target)) }))
    .filter((x): x is { i: (typeof x)['i']; s: NonNullable<(typeof x)['s']> } => x.s !== null)
  const bySupplier = new Map<string, typeof suggestions>()
  for (const x of suggestions) {
    const k = x.i.supplierId ?? ''
    bySupplier.set(k, [...(bySupplier.get(k) ?? []), x])
  }

  return (
    <>
      <section aria-label="Saúde do estoque" className={statGridClass()}>
        <StatCard label="Giro médio (30 dias)" value={avgTurnover === null ? '—' : `${avgTurnover.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`} provenance="estimate" footer={<span>vezes que o estoque médio foi usado</span>} />
        <StatCard label="Capital parado" value={money(tied)} provenance="estimate" tone={tied > 0 ? 'attention' : 'default'} footer={<span>em itens parados ou em excesso</span>} />
        <StatCard label="Rupturas em 30 dias" value={String(stockouts)} tone={stockouts ? 'attention' : 'default'} footer={<span>itens que chegaram a zerar</span>} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Giro e saúde por item" description="Parado: sem consumo em 30 dias. Excesso: mais de 45 dias de cobertura." actions={<SegmentedControl label="Filtro" size="sm" value={filter} onValueChange={setFilter} options={FILTERS} />} flush>
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState variant="no-results" title="Nada neste filtro" description="Bom sinal: o estoque está girando." />
            </div>
          ) : (
            <ul className="max-h-[26rem] divide-y divide-border overflow-y-auto scrollbar-thin">
              {rows.slice(0, 40).map((i) => {
                const h = byId.get(i.id)!
                return (
                  <li key={i.id}>
                    <MzLink href={`/erp/stock/${i.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 text-sm hover:bg-accent/50">
                      <span className="min-w-0 flex-1 truncate font-medium">{i.name}</span>
                      <Badge tone={TONE[h.health]}>{HEALTH_LABEL[h.health]}</Badge>
                      <span className="tabular w-16 text-right text-muted-foreground" title="Giro em 30 dias">
                        {h.turnover === null ? '—' : `${h.turnover.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`}
                      </span>
                      <span className={cn('tabular w-24 text-right', h.tiedCents > 0 ? 'font-semibold' : 'text-muted-foreground')}>{h.tiedCents > 0 ? money(h.tiedCents) : h.stockoutDays ? `${h.stockoutDays} dia(s) zerado` : '—'}</span>
                    </MzLink>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Sugestão de compra por consumo"
          description="Quanto comprar para durar o prazo do fornecedor mais a cobertura escolhida, mantendo o mínimo. Já desconta o que está a caminho."
          actions={<SegmentedControl label="Cobertura" size="sm" value={target} onValueChange={setTarget} options={[{ value: '7', label: '7 dias' }, { value: '14', label: '14 dias' }, { value: '30', label: '30 dias' }]} />}
          flush
        >
          {suggestions.length === 0 ? (
            <div className="p-5">
              <EmptyState variant="no-results" title="Nada a comprar agora" description="No ritmo atual, o estoque e o que está a caminho cobrem o período." />
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {[...bySupplier].map(([sid, list]) => (
                <section key={sid} aria-label={d.supplierName.get(sid) ?? 'Sem fornecedor'} className="flex flex-col gap-2 px-5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">
                      {d.supplierName.get(sid) ?? 'Sem fornecedor'} <span className="font-normal text-muted-foreground">· {lead.get(sid) ?? 2} dia(s) de prazo</span>
                    </span>
                    {sid && (
                      <LinkButton href={`/erp/purchases/new?fornecedor=${sid}&consumo=${target}`} size="sm" variant="secondary" icon={<ShoppingBag aria-hidden="true" />}>
                        Montar compra
                      </LinkButton>
                    )}
                  </div>
                  <ul className="flex flex-col gap-1 text-sm">
                    {list.map(({ i, s }) => (
                      <li key={i.id} className="flex justify-between gap-3">
                        <span className="truncate">{i.name}</span>
                        <span className="tabular shrink-0 text-muted-foreground">
                          {s.quantity.toLocaleString('pt-BR')} {i.unit} · {money(s.cents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
