'use client'

import { ChevronLeft, ChevronRight, ClipboardList, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pf = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

interface Month {
  gross: number; deductions: number; cogs: number
  expenses: { label: string; value: number }[]
  financial: number
}

function seedMonth(offset: number): Month {
  const f = 1 + Math.sin(offset * 1.3) * 0.12 - offset * 0.02
  return {
    gross: Math.round(48_600 * f),
    deductions: Math.round(48_600 * f * 0.085),
    cogs: Math.round(48_600 * f * 0.36),
    expenses: [
      { label: 'Aluguel e condomínio', value: 4_200 },
      { label: 'Pessoal e pró-labore', value: Math.round(9_800 * (1 + offset * 0.01)) },
      { label: 'Marketing', value: Math.round(1_900 * f) },
      { label: 'Energia, água, internet', value: Math.round(1_350 * f) },
      { label: 'Sistemas e assinaturas', value: 420 },
      { label: 'Outras despesas', value: Math.round(1_100 * f) },
    ],
    financial: Math.round(-640 * f),
  }
}

export function DreScreen() {
  const [offset, setOffset] = useState(0)
  const m = seedMonth(offset)
  const prev = seedMonth(offset + 1)
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() - offset)
  const monthLabel = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  const calc = (x: Month) => {
    const net = x.gross - x.deductions
    const grossProfit = net - x.cogs
    const opex = x.expenses.reduce((t, e) => t + e.value, 0)
    const ebitda = grossProfit - opex
    const result = ebitda + x.financial
    return { net, grossProfit, opex, ebitda, result }
  }
  const r = calc(m)
  const p = calc(prev)
  const delta = p.result === 0 ? 0 : (r.result - p.result) / Math.abs(p.result)

  const lines: { label: string; value: number; kind: 'total' | 'minus' | 'result'; pctOf?: number }[] = [
    { label: 'Receita bruta', value: m.gross, kind: 'total' },
    { label: '(−) Impostos e deduções', value: -m.deductions, kind: 'minus' },
    { label: '= Receita líquida', value: r.net, kind: 'total' },
    { label: '(−) Custo do que foi vendido', value: -m.cogs, kind: 'minus' },
    { label: '= Lucro bruto', value: r.grossProfit, kind: 'total' },
    { label: '(−) Despesas operacionais', value: -r.opex, kind: 'minus' },
    { label: '= Resultado operacional', value: r.ebitda, kind: 'total' },
    { label: '(±) Resultado financeiro', value: m.financial, kind: 'minus' },
    { label: '= Lucro líquido', value: r.result, kind: 'result' },
  ]

  return (
    <PageLayout width="wide">
      <PageHeader
        title="DRE simplificado"
        description="Demonstrativo de resultado em linguagem de gente: quanto entrou, quanto saiu e quanto sobrou."
        leading={<span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="size-5" aria-hidden="true" /></span>}
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-border p-1">
            <Button variant="ghost" size="sm" onClick={() => setOffset((o) => o + 1)} aria-label="Mês anterior"><ChevronLeft className="size-4" aria-hidden="true" /></Button>
            <span className="min-w-36 text-center text-sm font-medium capitalize text-foreground">{monthLabel}</span>
            <Button variant="ghost" size="sm" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 1))} aria-label="Próximo mês"><ChevronRight className="size-4" aria-hidden="true" /></Button>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Panel title="Demonstrativo" flush>
          <table className="w-full text-sm">
            <caption className="sr-only">DRE de {monthLabel}</caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-5 py-3 text-left font-medium">Linha</th>
                <th scope="col" className="px-5 py-3 text-right font-medium">Valor</th>
                <th scope="col" className="w-40 px-5 py-3 text-right font-medium">% da receita</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.label} className={cn('border-b border-border last:border-0', l.kind === 'total' && 'bg-muted/40 font-medium', l.kind === 'result' && 'bg-primary/10 text-base font-semibold')}>
                  <th scope="row" className={cn('px-5 py-3 text-left font-[inherit]', l.kind === 'minus' && 'pl-9 text-muted-foreground')}>{l.label}</th>
                  <td className={cn('px-5 py-3 text-right tabular-nums', l.value < 0 && 'text-destructive', l.kind === 'result' && (l.value >= 0 ? 'text-success' : 'text-destructive'))}>{brl.format(l.value)}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"><span className={cn('block h-full', l.value < 0 ? 'bg-destructive/70' : 'bg-primary')} style={{ width: `${Math.min(100, (Math.abs(l.value) / m.gross) * 100)}%` }} /></span>
                      <span className="w-12 text-right tabular-nums text-muted-foreground">{pf.format(Math.abs(l.value) / m.gross)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <div className="flex flex-col gap-4">
          <div className={cn('flex flex-col gap-2 rounded-3xl p-6', r.result >= 0 ? 'bg-success/15' : 'bg-destructive/15')}>
            <span className="text-sm text-muted-foreground">Sobrou no mês</span>
            <span className={cn('text-4xl font-semibold tabular-nums tracking-tight', r.result >= 0 ? 'text-success' : 'text-destructive')}>{brl.format(r.result)}</span>
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              {delta >= 0 ? <TrendingUp className="size-4 text-success" aria-hidden="true" /> : <TrendingDown className="size-4 text-destructive" aria-hidden="true" />}
              {delta >= 0 ? '+' : ''}{pf.format(delta)} vs. mês anterior
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Mini label="Margem bruta" value={pf.format(r.grossProfit / r.net)} />
            <Mini label="Margem líquida" value={pf.format(r.result / m.gross)} />
            <Mini label="Ponto de equilíbrio" value={brl.format(r.opex / (r.grossProfit / m.gross))} />
            <Mini label="Custo / receita" value={pf.format(m.cogs / m.gross)} />
          </div>
          <Panel title="Despesas operacionais">
            <ul className="flex flex-col gap-2.5 text-sm">
              {m.expenses.toSorted((a, b) => b.value - a.value).map((e) => (
                <li key={e.label} className="flex flex-col gap-1">
                  <span className="flex justify-between"><span className="text-foreground">{e.label}</span><span className="tabular-nums text-muted-foreground">{brl.format(e.value)}</span></span>
                  <span className="h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-chart-2" style={{ width: `${(e.value / r.opex) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </Panel>
          <p className="text-xs text-muted-foreground">Números de exemplo até o Financeiro estar ligado ao banco. Regime de competência.</p>
        </div>
      </div>
    </PageLayout>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tabular-nums text-foreground">{value}</span>
    </div>
  )
}
