'use client'

import { Percent } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Field, Input } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pf = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const num = (v: string) => {
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

const ROWS = [
  { key: 'tax', label: 'Impostos (Simples/MEI)', hint: 'DAS sobre o faturamento' },
  { key: 'card', label: 'Taxa da maquininha', hint: 'Média entre débito e crédito' },
  { key: 'commission', label: 'Comissão / marketplace', hint: 'iFood, vendedor, afiliado' },
  { key: 'fixed', label: 'Despesas fixas', hint: 'Aluguel, luz, internet ÷ faturamento' },
  { key: 'profit', label: 'Lucro desejado', hint: 'O que sobra limpo no bolso' },
] as const
type Key = (typeof ROWS)[number]['key']

export function MarkupScreen() {
  const [cost, setCost] = useState('25')
  const [pct, setPct] = useState<Record<Key, string>>({ tax: '6', card: '3.5', commission: '0', fixed: '15', profit: '20' })
  const [competitor, setCompetitor] = useState('')

  const c = num(cost)
  const sum = ROWS.reduce((t, r) => t + num(pct[r.key]), 0) / 100
  const valid = sum < 1
  const divisor = 1 - sum
  const multiplier = valid ? 1 / divisor : 0
  const price = valid ? c * multiplier : 0
  const parts = ROWS.map((r) => ({ ...r, value: (price * num(pct[r.key])) / 100 }))
  const comp = num(competitor)
  const compMargin = comp > 0 ? (comp - c - comp * (sum - num(pct.profit) / 100)) / comp : null

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Markup"
        description="Formação de preço pelo método do divisor: você diz o custo e quanto quer ganhar, o SeuMei diz por quanto vender."
        leading={<span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Percent className="size-5" aria-hidden="true" /></span>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
        <Panel title="Seus números">
          <div className="flex flex-col gap-5">
            <Field label="Custo do produto (R$)" hint="Matéria-prima + embalagem + mão de obra direta">
              <Input value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" className="h-12 text-lg tabular-nums" />
            </Field>
            <div className="flex flex-col gap-4">
              {ROWS.map((r) => (
                <div key={r.key} className="grid items-center gap-3 sm:grid-cols-[1fr_7rem]">
                  <label htmlFor={`mk-${r.key}`} className="flex flex-col">
                    <span className="text-sm font-medium text-foreground">{r.label}</span>
                    <span className="text-xs text-muted-foreground">{r.hint}</span>
                  </label>
                  <div className="relative">
                    <Input id={`mk-${r.key}`} value={pct[r.key]} onChange={(e) => setPct((p) => ({ ...p, [r.key]: e.target.value }))} inputMode="decimal" className="pr-8 text-right tabular-nums" />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                  </div>
                </div>
              ))}
            </div>
            <Field label="Preço do concorrente (opcional)" hint="Mostra quanto você lucraria vendendo pelo mesmo preço">
              <Input value={competitor} onChange={(e) => setCompetitor(e.target.value)} inputMode="decimal" placeholder="0,00" className="tabular-nums" />
            </Field>
          </div>
        </Panel>

        <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <div className={cn('flex flex-col gap-2 rounded-3xl p-6', valid ? 'bg-primary text-primary-foreground' : 'bg-destructive/15 text-destructive')}>
            <span className="text-sm opacity-80">{valid ? 'Preço de venda sugerido' : 'Percentuais somam 100% ou mais'}</span>
            <span className="text-5xl font-semibold tabular-nums tracking-tight" aria-live="polite">{valid ? brl.format(price) : '—'}</span>
            {valid ? (
              <span className="text-sm opacity-80 tabular-nums">Multiplicador {multiplier.toFixed(3).replace('.', ',')} · divisor {divisor.toFixed(3).replace('.', ',')}</span>
            ) : (
              <span className="text-sm">Reduza lucro ou despesas: não existe preço que cubra tudo.</span>
            )}
          </div>

          {valid && price > 0 ? (
            <Panel title="Para onde vai cada real">
              <div className="flex flex-col gap-4">
                <div className="flex h-4 overflow-hidden rounded-full" aria-hidden="true">
                  <span className="bg-muted-foreground/60" style={{ width: `${(c / price) * 100}%` }} />
                  {parts.map((p, i) => (
                    <span key={p.key} className={cn(p.key === 'profit' ? 'bg-success' : ['bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'][i % 4])} style={{ width: `${(p.value / price) * 100}%` }} />
                  ))}
                </div>
                <dl className="flex flex-col gap-2 text-sm">
                  <Row label="Custo" value={c} total={price} />
                  {parts.map((p) => <Row key={p.key} label={p.label} value={p.value} total={price} strong={p.key === 'profit'} />)}
                </dl>
              </div>
            </Panel>
          ) : null}

          {compMargin !== null ? (
            <div className="rounded-2xl border border-border bg-card p-5 text-sm">
              <p className="text-muted-foreground">Vendendo a {brl.format(comp)} como o concorrente, seu lucro seria</p>
              <p className={cn('mt-1 text-2xl font-semibold tabular-nums', compMargin >= 0 ? 'text-success' : 'text-destructive')}>{pf.format(compMargin)}</p>
            </div>
          ) : null}
        </div>
      </div>
    </PageLayout>
  )
}

function Row({ label, value, total, strong }: { label: string; value: number; total: number; strong?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-3', strong && 'font-semibold text-success')}>
      <dt className={strong ? '' : 'text-muted-foreground'}>{label}</dt>
      <dd className="tabular-nums">{brl.format(value)} <span className="text-xs text-muted-foreground">({pf.format(value / total)})</span></dd>
    </div>
  )
}
