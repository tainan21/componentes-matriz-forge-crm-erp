'use client'

import { Bell, Check, Package, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { AreaChart, Sparkline } from '@matriz/blocks/charts'
import { Avatar, Badge, Button, Field, Input, Progress, SegmentedControl, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { findTheme } from '@matriz/themes'
import { brl, brlCompact, MONTHS, REVENUE, REVENUE_PREV, TEAM } from '../lab/fixtures'
import { Canvas } from '../lab/kit'
import { usePreview } from '../lab/state'

const FEATURED = ['balcao', 'linho', 'grafite', 'sobrado', 'barro', 'usina', 'circuito', 'atelie', 'forno', 'clinica']

/** Home showcase: one set of real components, re-skinned live by the chosen Design System. */
export function Showcase() {
  const preview = usePreview()
  const themes = FEATURED.map((id) => findTheme('seumei', id)).filter((t): t is NonNullable<typeof t> => Boolean(t))

  return (
    <section aria-labelledby="ml-showcase" className="flex flex-col gap-5 px-4 md:px-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="ml-showcase" className="font-display text-2xl tracking-tight">
            Os mesmos componentes, outra identidade
          </h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">Escolha um sistema: tudo abaixo é código de produção, não captura de tela.</p>
        </div>
        <div role="group" aria-label="Design System da prévia" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {themes.map((t) => {
            const on = preview.theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => preview.setTheme(t.id)}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-2 rounded-md border px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  on ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                <span className="size-2.5 rounded-full ring-1 ring-border" style={{ background: t.swatch.accent }} aria-hidden="true" />
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      <Canvas padded={false} className="bg-sunken">
        <div className="grid gap-4 p-4 md:grid-cols-2 md:p-6 xl:grid-cols-3">
          <RevenueCard />
          <SignInCard />
          <TeamCard />
          <ChartCard />
          <GoalCard />
        </div>
      </Canvas>
    </section>
  )
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-elev-1', className)}>{children}</div>
}

function RevenueCard() {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <TrendingUp className="size-4" aria-hidden="true" />
          Receita do mês
        </span>
        <Badge tone="success">+18,4%</Badge>
      </div>
      <div className="flex flex-col gap-1">
        <span className="tabular font-display text-3xl tracking-tight">{brl(16900)}</span>
        <span className="text-xs text-muted-foreground">{brl(13500)} no mesmo mês do ano passado</span>
      </div>
      <div className="mt-auto">
        <Sparkline values={REVENUE} height={72} ariaLabel="Receita nos últimos 12 meses" />
      </div>
    </Card>
  )
}

function SignInCard() {
  const [sent, setSent] = useState(false)
  return (
    <Card>
      <div className="flex flex-col gap-1">
        <span className="font-display text-lg tracking-tight">Entrar na loja</span>
        <span className="text-sm text-muted-foreground">Use o e-mail cadastrado no SeuMei.</span>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setSent(true)
        }}
      >
        <Field label="E-mail">
          <Input type="email" placeholder="voce@empresa.com.br" autoComplete="off" />
        </Field>
        <Field label="Senha">
          <Input type="password" placeholder="••••••••" autoComplete="off" />
        </Field>
        <Button type="submit" variant="primary" icon={sent ? <Check aria-hidden="true" /> : undefined}>
          {sent ? 'Tudo certo' : 'Entrar'}
        </Button>
      </form>
    </Card>
  )
}

function TeamCard() {
  const roles = ['Proprietária', 'Caixa', 'Atendimento', 'Estoque']
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-lg tracking-tight">Equipe</span>
        <Button variant="outline" size="sm">
          Convidar
        </Button>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {TEAM.slice(0, 4).map((name, i) => (
          <li key={name} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <Avatar name={name} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{roles[i]}</span>
            </span>
            {i === 0 ? <Badge tone="brand">Admin</Badge> : <Badge>Membro</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ChartCard() {
  return (
    <Card className="md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="font-display text-lg tracking-tight">Receita anual</span>
          <span className="text-sm text-muted-foreground">Comparada ao ano anterior</span>
        </div>
        <span className="tabular font-display text-xl">{brlCompact(REVENUE.reduce((a, b) => a + b, 0))}</span>
      </div>
      <AreaChart
        labels={MONTHS}
        series={[
          { id: 'a', label: 'Este ano', values: REVENUE },
          { id: 'b', label: 'Ano anterior', values: REVENUE_PREV, color: 'var(--chart-5)', dashed: true },
        ]}
        format={brlCompact}
        ariaLabel="Receita mensal comparada ao ano anterior"
        height={200}
      />
    </Card>
  )
}

function GoalCard() {
  const [period, setPeriod] = useState<'semana' | 'mes'>('mes')
  const [alerts, setAlerts] = useState(true)
  const [stock, setStock] = useState(false)
  const done = period === 'mes' ? 412 : 96
  const goal = period === 'mes' ? 500 : 120
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-display text-lg tracking-tight">
          <Package className="size-4" aria-hidden="true" />
          Meta de pedidos
        </span>
        <SegmentedControl
          label="Período da meta"
          size="sm"
          value={period}
          onValueChange={setPeriod}
          options={[
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mês' },
          ]}
        />
      </div>
      <div className="flex items-baseline justify-between">
        <span className="tabular font-display text-3xl tracking-tight">{done}</span>
        <span className="tabular text-sm text-muted-foreground">de {goal}</span>
      </div>
      <Progress value={done} max={goal} label="Progresso da meta de pedidos" />
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Bell className="size-3.5" aria-hidden="true" />
          Avisos
        </span>
        <Switch checked={alerts} onCheckedChange={setAlerts} label="Novos pedidos" size="sm" />
        <Switch checked={stock} onCheckedChange={setStock} label="Estoque baixo" size="sm" />
      </div>
    </Card>
  )
}
