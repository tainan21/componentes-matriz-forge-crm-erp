'use client'

import { Archive, ArchiveRestore, Flag, Lock, Medal, Pencil, Plus, Target, Trash2, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { useState } from 'react'
import { type GoalProgress, type GoalStatus, METRIC_META, achievementsFor, goalProgress, leaderboard, periodOf, salesFrom } from '@/domain/goals/goals'
import { money } from '@/formatters'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { Goal, GoalMetric } from '@/mocks/types'
import { useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, SegmentedControl, Select } from '@matriz/primitives'
import { EmptyState } from '@matriz/ui'
import { cn } from '@matriz/react-utils'

const STATUS: Record<GoalStatus, { label: string; tone: 'success' | 'brand' | 'neutral' | 'warning' }> = {
  achieved: { label: 'Meta batida', tone: 'success' },
  ahead: { label: 'Acima do ritmo', tone: 'brand' },
  on_track: { label: 'No ritmo', tone: 'neutral' },
  behind: { label: 'Abaixo do ritmo', tone: 'warning' },
}

const fmt = (metric: GoalMetric, v: number) => (METRIC_META[metric].unit === 'money' ? money(v) : new Intl.NumberFormat('pt-BR').format(v))

export function GoalsScreen() {
  const state = useErp()
  const actions = useErpActions()
  const now = useNow(60_000)
  const { toast } = useToast()
  const [view, setView] = useState<'active' | 'archived'>('active')
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  const goals = state.goals ?? []
  const sales = salesFrom(state.orders, state.appointments)
  const list = goals.filter((g) => (view === 'active' ? !g.archived : g.archived))
  const progress = list.map((g) => goalProgress(g, sales, now))
  const month = periodOf('month', now)
  const people = [
    ...state.members.filter((m) => m.status === 'active').map((m) => ({ id: m.id, name: m.name, kind: 'member' as const })),
    ...state.professionals.map((p) => ({ id: p.id, name: p.name, kind: 'professional' as const })),
  ]
  const ranking = leaderboard(sales, month, people)
  const achievedCount = progress.filter((p) => p.status === 'achieved').length

  const suggest = () => {
    const last30 = sales.filter((s) => s.cents > 0 && Date.parse(`${s.day}T12:00:00Z`) > now - 30 * 86_400_000)
    const revenue = last30.reduce((t, s) => t + s.cents, 0)
    const base = Math.max(100_000, Math.round((revenue * 1.1) / 10_000) * 10_000)
    actions.saveGoal({ name: 'Faturamento do mês', metric: 'revenue', scope: { kind: 'company' }, period: 'month', target: base })
    actions.saveGoal({ name: 'Vendas da semana', metric: 'sales', scope: { kind: 'company' }, period: 'week', target: Math.max(10, Math.round((last30.length / 4) * 1.1)) })
    toast({ title: 'Metas sugeridas criadas', description: 'Baseadas nos últimos 30 dias + 10%. Ajuste quando quiser.', tone: 'success' })
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Metas"
        description="Acompanhe o ritmo do mês e da semana. Só conta dinheiro que entrou: vendas pagas e atendimentos recebidos, sem simulações."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing('new')}>
            Nova meta
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label="Mostrar" value={view} onValueChange={setView} options={[{ value: 'active', label: `Ativas (${goals.filter((g) => !g.archived).length})` }, { value: 'archived', label: 'Arquivadas' }]} />
        {view === 'active' && progress.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {achievedCount > 0 ? `${achievedCount} de ${progress.length} batida(s)` : `${progress.filter((p) => p.status === 'ahead' || p.status === 'on_track').length} de ${progress.length} no ritmo`} · {month.label}, dia {month.elapsedDays} de {month.days}
          </p>
        )}
      </div>

      {list.length === 0 ? (
        view === 'active' ? (
          <EmptyState
            title="Nenhuma meta ativa"
            description="Metas dão direção para a equipe. Comece com uma sugestão baseada no seu histórico ou crie a sua."
            action={
              <span className="flex flex-wrap justify-center gap-2">
                <Button variant="primary" onClick={suggest}>
                  Criar metas sugeridas
                </Button>
                <Button variant="ghost" onClick={() => setEditing('new')}>
                  Criar do zero
                </Button>
              </span>
            }
          />
        ) : (
          <EmptyState title="Nada arquivado" description="Metas arquivadas ficam aqui com o histórico preservado." />
        )
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <ul className="flex flex-col gap-4">
            {progress.map((p) => (
              <li key={p.goal.id}>
                <GoalCard p={p} onEdit={() => setEditing(p.goal)} scopeLabel={scopeLabel(p.goal, state)} />
              </li>
            ))}
          </ul>
          <aside className="flex flex-col gap-4">
            <Ranking rows={ranking} label={month.label} />
            <Panel title="Como funciona">
              <ul className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
                <li><strong className="text-foreground">Ritmo</strong> compara o progresso com o tempo já passado no período.</li>
                <li><strong className="text-foreground">Projeção</strong> estende a média diária até o fim do período.</li>
                <li><strong className="text-foreground">Conquistas</strong> saem dos dados: não dá para marcar à mão.</li>
                <li>Vendas por pessoa usam quem registrou o pedido; atendimentos, o profissional.</li>
              </ul>
            </Panel>
          </aside>
        </div>
      )}
      {editing && <GoalDialog goal={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function scopeLabel(g: Goal, state: ReturnType<typeof useErp>) {
  if (g.scope.kind === 'member') return state.members.find((m) => m.id === (g.scope as { id: string }).id)?.name ?? 'Pessoa removida'
  if (g.scope.kind === 'professional') return state.professionals.find((p) => p.id === (g.scope as { id: string }).id)?.name ?? 'Profissional removido'
  return 'Empresa toda'
}

function GoalCard({ p, onEdit, scopeLabel }: { p: GoalProgress; onEdit: () => void; scopeLabel: string }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { goal } = p
  const meta = METRIC_META[goal.metric]
  const st = STATUS[p.status]
  const cumulative = goal.metric !== 'avg_ticket'
  const badges = achievementsFor(p)
  const unlocked = badges.filter((b) => b.unlocked).length
  const next = badges.find((b) => !b.unlocked)
  const visibleDays = p.daily.slice(0, p.period.elapsedDays)
  const maxDay = Math.max(1, ...visibleDays.map((d) => d.value))
  const barPct = Math.min(100, p.pct)
  return (
    <article className={cn('flex flex-col gap-5 rounded-2xl border bg-card p-5', p.status === 'achieved' ? 'border-success' : 'border-border')} aria-labelledby={`goal-${goal.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {meta.label} · {scopeLabel} · {goal.period === 'week' ? 'semana' : p.period.label.toLowerCase()}
          </p>
          <h2 id={`goal-${goal.id}`} className="text-balance font-display text-lg font-semibold">
            {goal.name}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <Badge tone={st.tone} icon={p.status === 'achieved' ? <Trophy aria-hidden="true" /> : p.status === 'behind' ? <TrendingDown aria-hidden="true" /> : <TrendingUp aria-hidden="true" />}>
            {st.label}
          </Badge>
          {!goal.archived && (
            <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Editar ${goal.name}`}>
              <Pencil aria-hidden="true" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              actions.setGoalArchived(goal.id, !goal.archived)
              undoToast(goal.archived ? 'Meta reativada' : 'Meta arquivada', goal.name)
            }}
            aria-label={goal.archived ? `Reativar ${goal.name}` : `Arquivar ${goal.name}`}
          >
            {goal.archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
          </Button>
          {goal.archived && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                actions.deleteGoal(goal.id)
                undoToast('Meta excluída', goal.name)
              }}
              aria-label={`Excluir ${goal.name}`}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-2">
          <span className="tabular font-display text-3xl font-semibold">{fmt(goal.metric, p.current)}</span>
          <span className="tabular text-sm text-muted-foreground">de {fmt(goal.metric, p.target)}</span>
        </p>
        <span className={cn('tabular font-display text-2xl font-semibold', p.status === 'achieved' ? 'text-success' : p.status === 'behind' ? 'text-warning' : 'text-foreground')}>{p.pct}%</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="relative h-3 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={barPct} aria-label={`Progresso de ${goal.name}`}>
          <div className={cn('h-full rounded-full transition-[width] duration-700', p.status === 'achieved' ? 'bg-success' : p.status === 'behind' ? 'bg-warning' : 'bg-primary')} style={{ width: `${barPct}%` }} />
          {cumulative && p.status !== 'achieved' && <span className="absolute inset-y-0 w-0.5 bg-foreground/70" style={{ left: `${Math.min(100, p.expectedPct)}%` }} aria-hidden="true" />}
        </div>
        {cumulative && p.status !== 'achieved' && (
          <p className="text-xs text-muted-foreground">
            A marca indica onde deveria estar hoje ({p.expectedPct}%). {p.pct >= p.expectedPct ? `Você está ${p.pct - p.expectedPct} p.p. à frente.` : `Faltam ${p.expectedPct - p.pct} p.p. para alcançar o ritmo.`}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cumulative && (
          <div className="flex flex-col gap-0.5 rounded-xl bg-sunken/70 px-3 py-2">
            <dt className="text-xs text-muted-foreground">Projeção no fim</dt>
            <dd className="tabular font-semibold">{fmt(goal.metric, p.projected)} <span className="text-xs font-normal text-muted-foreground">({Math.round((p.projected / p.target) * 100)}%)</span></dd>
          </div>
        )}
        <div className="flex flex-col gap-0.5 rounded-xl bg-sunken/70 px-3 py-2">
          <dt className="text-xs text-muted-foreground">{p.status === 'achieved' ? 'Passou do alvo em' : cumulative ? 'Precisa por dia' : 'Diferença para o alvo'}</dt>
          <dd className="tabular font-semibold">{p.status === 'achieved' ? fmt(goal.metric, p.current - p.target) : cumulative ? fmt(goal.metric, p.perDayNeeded) : fmt(goal.metric, p.target - p.current)}</dd>
        </div>
        <div className="flex flex-col gap-0.5 rounded-xl bg-sunken/70 px-3 py-2">
          <dt className="text-xs text-muted-foreground">Dias restantes</dt>
          <dd className="tabular font-semibold">{p.daysLeft}</dd>
        </div>
      </dl>

      {visibleDays.length > 1 && (
        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-xs text-muted-foreground">{goal.metric === 'avg_ticket' ? 'Faturamento por dia' : 'Por dia'}</figcaption>
          <div className="flex h-14 items-end gap-0.5" role="img" aria-label={`Evolução diária: melhor dia ${fmt(goal.metric === 'avg_ticket' ? 'revenue' : goal.metric, maxDay)}`}>
            {visibleDays.map((d) => (
              <span key={d.day} className={cn('min-w-1 flex-1 rounded-t-sm', d.value > 0 ? (d.value === maxDay ? 'bg-primary' : 'bg-primary/40') : 'bg-sunken')} style={{ height: `${Math.max(6, (d.value / maxDay) * 100)}%` }} title={`${d.day.slice(8)}/${d.day.slice(5, 7)}: ${fmt(goal.metric === 'avg_ticket' ? 'revenue' : goal.metric, d.value)}`} />
            ))}
          </div>
        </figure>
      )}

      <section aria-label="Conquistas" className="flex flex-col gap-2 border-t border-border pt-4">
        <p className="flex items-center justify-between text-xs">
          <span className="font-semibold">Conquistas {unlocked}/{badges.length}</span>
          {next && <span className="text-muted-foreground">Próxima: {next.label}, {next.description.toLowerCase()}</span>}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <li key={b.id} title={b.description} className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium', b.unlocked ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-dashed border-border text-muted-foreground')}>
              {b.unlocked ? <Medal className="size-3.5" aria-hidden="true" /> : <Lock className="size-3.5" aria-hidden="true" />}
              {b.label}
              <span className="sr-only">{b.unlocked ? ' (conquistada)' : ' (bloqueada)'}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}

function Ranking({ rows, label }: { rows: ReturnType<typeof leaderboard>; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Flag className="size-4" aria-hidden="true" />
          Ranking · {label}
        </span>
      }
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ainda sem vendas atribuídas a pessoas neste mês.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.slice(0, 8).map((r, i) => (
            <li key={r.id} className="flex flex-col gap-1">
              <span className="flex items-center gap-2 text-sm">
                <span className={cn('tabular flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', i === 0 ? 'bg-primary text-primary-foreground' : 'bg-sunken text-muted-foreground')}>{i === 0 ? <Trophy className="size-3.5" aria-label="1º lugar" /> : i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
                <span className="tabular font-semibold">{money(r.value)}</span>
              </span>
              <span className="ml-8 h-1.5 overflow-hidden rounded-full bg-sunken">
                <span className="block h-full rounded-full bg-primary/60" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="ml-8 text-xs text-muted-foreground">{r.sales} venda(s)</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function GoalDialog({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const [name, setName] = useState(goal?.name ?? '')
  const [metric, setMetric] = useState<GoalMetric>(goal?.metric ?? 'revenue')
  const [period, setPeriod] = useState<Goal['period']>(goal?.period ?? 'month')
  const [scopeKey, setScopeKey] = useState(goal ? (goal.scope.kind === 'company' ? 'company' : `${goal.scope.kind}:${goal.scope.id}`) : 'company')
  const [target, setTarget] = useState(goal?.target ?? 0)
  const [error, setError] = useState<string | null>(null)
  const isMoney = METRIC_META[metric].unit === 'money'
  const scopeOptions = [
    { value: 'company', label: 'Empresa toda' },
    ...state.members.filter((m) => m.status === 'active').map((m) => ({ value: `member:${m.id}`, label: `Pessoa · ${m.name}` })),
    ...state.professionals.map((p) => ({ value: `professional:${p.id}`, label: `Profissional · ${p.name}` })),
  ]
  const toScope = (): Goal['scope'] => {
    if (scopeKey === 'company') return { kind: 'company' }
    const [kind, id] = scopeKey.split(':')
    return kind === 'member' ? { kind: 'member', id } : { kind: 'professional', id }
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={goal ? 'Editar meta' : 'Nova meta'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<Target aria-hidden="true" />}
            onClick={() => {
              const r = actions.saveGoal({ id: goal?.id, name, metric, period, scope: toScope(), target })
              if (!r.ok) return setError(r.error)
              toast({ title: goal ? 'Meta atualizada' : 'Meta criada', description: name.trim(), tone: 'success' })
              onClose()
            }}
          >
            Salvar meta
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Callout tone="danger">{error}</Callout>}
        <Field label="Nome" required>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError(null) }} placeholder="Ex.: Faturamento de novembro" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="O que medir" hint={METRIC_META[metric].hint}>
            <Select
              value={metric}
              onChange={(e) => {
                const m = e.target.value as GoalMetric
                if (METRIC_META[m].unit !== METRIC_META[metric].unit) setTarget(0)
                setMetric(m)
                setError(null)
              }}
              options={(Object.keys(METRIC_META) as GoalMetric[]).filter((m) => m !== 'appointments' || state.appointments.length > 0).map((m) => ({ value: m, label: METRIC_META[m].label }))}
            />
          </Field>
          <Field label="Período">
            <Select value={period} onChange={(e) => setPeriod(e.target.value as Goal['period'])} options={[{ value: 'month', label: 'Mês atual' }, { value: 'week', label: 'Semana atual' }]} />
          </Field>
          <Field label="Para quem">
            <Select value={scopeKey} onChange={(e) => setScopeKey(e.target.value)} options={scopeOptions} />
          </Field>
          <Field label="Alvo" required>
            {isMoney ? <CurrencyInput valueCents={target} onValueChange={(v) => { setTarget(v ?? 0); setError(null) }} /> : <Input type="number" min={1} step={1} value={target || ''} onChange={(e) => { setTarget(Number(e.target.value)); setError(null) }} />}
          </Field>
        </div>
      </div>
    </Dialog>
  )
}
