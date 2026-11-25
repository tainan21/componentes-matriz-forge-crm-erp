'use client'

import { StockHealthPanels } from './stock-health'
import { ArrowLeft, Check, Download, Eye, EyeOff, FileClock, Plus, Send, Upload } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmtDate, fmtDateTime, money, qty, relative } from '@/formatters'
import { type IngredientView, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { CountSession, StockRule } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, CollectionToolbar, ConfirmDialog, Dialog, type FilterValues, ImportWizard, PageHeader, PageLayout, Panel, SectionTabs, applyFilters, matchesSearch, useToast } from '@matriz/blocks'
import { BarChart, RankedBars } from '@matriz/blocks/charts'
import { Badge, Button, Checkbox, Field, Input, SegmentedControl, Select, Switch } from '@matriz/primitives'
import { MOVEMENT_TYPE, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge, StatCard, statGridClass } from '@matriz/ui'
import { MovementRow, STOCK_TABS, coverageLabel } from './stock-screens'

/* ====================== Counts list ====================== */

const COUNT_STATUS = {
  open: { label: 'Em contagem', tone: 'brand' },
  reviewing: { label: 'Em revisão', tone: 'warning' },
  applied: { label: 'Aplicada', tone: 'success' },
} as const

export function CountsList() {
  return (
    <ModuleGate module="stock">
      <CountsInner />
    </ModuleGate>
  )
}

function CountsInner() {
  const state = useErp()
  const [creating, setCreating] = useState(false)
  return (
    <PageLayout>
      <PageHeader
        title="Contagens"
        description="Conte o que existe de verdade na prateleira. A diferença vira uma reconciliação no histórico, nunca um ajuste escondido."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
            Nova contagem
          </Button>
        }
        tabs={<SectionTabs items={STOCK_TABS} active="/erp/inventory-counts" label="Estoque" />}
      />
      {state.counts.length === 0 ? (
        <EmptyState title="Nenhuma contagem ainda" description="Comece pelos itens mais caros ou que mais somem: laticínios, carnes e embalagens." action={<Button variant="primary" onClick={() => setCreating(true)}>Primeira contagem</Button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {state.counts.map((c) => {
            const done = c.lines.filter((l) => l.counted !== null).length
            return (
              <li key={c.id}>
                <MzLink href={`/erp/inventory-counts/${c.id}`} className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-elev-1 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-foreground/30">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-display text-lg font-semibold">{c.name}</span>
                    <VocabBadge meta={COUNT_STATUS[c.status]} />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(done / Math.max(1, c.lines.length)) * 100}%` }} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {done} de {c.lines.length} itens contados · {c.appliedAt ? `aplicada ${relative(c.appliedAt)}` : `aberta ${relative(c.createdAt)}`}
                  </p>
                </MzLink>
              </li>
            )
          })}
        </ul>
      )}
      {creating && <NewCountDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

function NewCountDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const d = derive(state)
  const active = d.ingredients.filter((i) => i.active)
  const groups = [...new Set(active.map((i) => i.group))].sort()
  const [scope, setScope] = useState<'attention' | 'groups' | 'all'>('attention')
  const [picked, setPicked] = useState<Set<string>>(new Set(groups.slice(0, 1)))
  const [name, setName] = useState(`Contagem ${fmtDate(new Date().toISOString())}`)
  const ids = (scope === 'all' ? active : scope === 'groups' ? active.filter((i) => picked.has(i.group)) : active.filter((i) => i.status !== 'ok' || (i.coverageDays ?? 99) < 5)).map((i) => i.id)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova contagem"
      description="Escolha o que contar agora. Contagens menores e frequentes erram menos."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={ids.length === 0 || !name.trim()}
            onClick={() => {
              const id = actions.createCount(name.trim(), ids)
              router.push(`/erp/inventory-counts/${id}`)
            }}
          >
            Começar com {ids.length} itens
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <SegmentedControl
          label="O que contar"
          value={scope}
          onValueChange={setScope}
          options={[
            { value: 'attention', label: 'Itens em alerta' },
            { value: 'groups', label: 'Por grupo' },
            { value: 'all', label: 'Tudo' },
          ]}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
        />
        {scope === 'groups' && (
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">Grupos</legend>
            {groups.map((g) => (
              <Checkbox
                key={g}
                label={g}
                checked={picked.has(g)}
                onCheckedChange={(c) =>
                  setPicked((cur) => {
                    const n = new Set(cur)
                    if (c) n.add(g)
                    else n.delete(g)
                    return n
                  })
                }
              />
            ))}
          </fieldset>
        )}
      </div>
    </Dialog>
  )
}

/* ====================== Count session ====================== */

export function CountSessionScreen({ countId }: { countId: string }) {
  const state = useErp()
  const c = state.counts.find((x) => x.id === countId)
  return <ModuleGate module="stock">{c ? <SessionInner c={c} /> : <RecordNotFound entity="Contagem" backHref="/erp/inventory-counts" backLabel="Voltar para contagens" />}</ModuleGate>
}

function SessionInner({ c }: { c: CountSession }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [blind, setBlind] = useState(c.status === 'open')
  const [applying, setApplying] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(c.lines.map((l) => [l.ingredientId, l.counted === null ? '' : String(l.counted)])))
  const locked = c.status === 'applied'
  const lines = c.lines.map((l) => {
    const ing = d.ingredientById.get(l.ingredientId)!
    const expected = locked ? l.expected : (ing?.balance ?? 0)
    const diff = l.counted === null ? null : Math.round((l.counted - expected) * 1000) / 1000
    return { ...l, ing, expected, diff, value: diff === null ? 0 : diff * (ing?.costCents ?? 0) }
  })
  const counted = lines.filter((l) => l.counted !== null)
  const divergent = counted.filter((l) => l.diff !== 0)
  const net = counted.reduce((a, l) => a + l.value, 0)
  const commit = (id: string) => {
    const raw = drafts[id]?.replace(',', '.') ?? ''
    const n = raw === '' ? null : Number(raw)
    if (n !== null && (!Number.isFinite(n) || n < 0)) return
    const cur = c.lines.find((l) => l.ingredientId === id)?.counted ?? null
    if (cur !== n) actions.updateCountLine(c.id, id, { counted: n })
  }
  const showExpected = !blind || c.status !== 'open'
  return (
    <PageLayout>
      <PageHeader
        eyebrow="Contagem"
        title={c.name}
        description={locked ? `Aplicada ${c.appliedAt ? fmtDateTime(c.appliedAt) : ''} por ${d.memberName.get(c.actorId)}.` : 'Digite o que você vê. O sistema compara com o saldo só na revisão.'}
        meta={<VocabBadge meta={COUNT_STATUS[c.status]} />}
        actions={
          <>
            <LinkButton href="/erp/inventory-counts" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Contagens
            </LinkButton>
            {c.status === 'open' && (
              <Button
                variant="primary"
                icon={<Send aria-hidden="true" />}
                disabled={counted.length === 0}
                onClick={() => {
                  actions.setCountStatus(c.id, 'reviewing')
                  setBlind(false)
                }}
              >
                Revisar diferenças
              </Button>
            )}
            {c.status === 'reviewing' && (
              <Button variant="primary" icon={<Check aria-hidden="true" />} onClick={() => setApplying(true)}>
                Aplicar contagem
              </Button>
            )}
          </>
        }
      />
      <section aria-label="Progresso" className={statGridClass()}>
        <StatCard label="Contados" value={`${counted.length}/${lines.length}`} footer={<span>itens vazios ficam como estão</span>} />
        <StatCard label="Com diferença" value={showExpected ? String(divergent.length) : '—'} footer={<span>{showExpected ? 'entre contado e sistema' : 'oculto na contagem cega'}</span>} tone={showExpected && divergent.length ? 'attention' : 'default'} />
        <StatCard label="Impacto estimado" value={showExpected ? money(Math.round(net)) : '—'} provenance="estimate" footer={<span>pelo custo cadastrado</span>} />
      </section>
      {c.status === 'open' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sunken/70 px-4 py-3">
          <p className="text-sm">
            <span className="font-semibold">Contagem cega</span> evita que o número do sistema influencie quem conta.
          </p>
          <Button variant="ghost" size="sm" icon={blind ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />} onClick={() => setBlind((b) => !b)}>
            {blind ? 'Mostrar saldo do sistema' : 'Voltar à contagem cega'}
          </Button>
        </div>
      )}
      <Panel flush>
        <ul className="divide-y divide-border">
          {lines.map((l) => (
            <li key={l.ingredientId} className={cn('grid items-center gap-3 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_8rem]', showExpected && l.diff !== null && l.diff !== 0 && 'bg-warning/6')}>
              <div className="min-w-0">
                <p className="truncate font-medium">{l.ing?.name}</p>
                <p className="text-xs text-muted-foreground">{l.ing?.group}</p>
              </div>
              <p className="tabular text-sm text-muted-foreground">{showExpected ? `sistema ${qty(l.expected, l.ing.unit)}` : <span aria-label="Saldo oculto">••••</span>}</p>
              <Input
                type="number"
                min={0}
                step={l.ing?.unit === 'un' ? 1 : 0.01}
                value={drafts[l.ingredientId] ?? ''}
                onChange={(e) => setDrafts((cur) => ({ ...cur, [l.ingredientId]: e.target.value }))}
                onBlur={() => commit(l.ingredientId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    commit(l.ingredientId)
                    const next = (e.currentTarget.closest('li')?.nextElementSibling?.querySelector('input') as HTMLInputElement | null) ?? null
                    next?.focus()
                  }
                }}
                disabled={locked}
                suffix={l.ing?.unit}
                aria-label={`Quantidade contada de ${l.ing?.name}`}
                placeholder="—"
              />
              <p className={cn('tabular text-right text-sm font-semibold', l.diff !== null && l.diff < 0 && 'text-destructive', l.diff !== null && l.diff > 0 && 'text-success')}>
                {!showExpected || l.diff === null ? '' : l.diff === 0 ? 'confere' : `${l.diff > 0 ? '+' : ''}${qty(l.diff, l.ing.unit)}`}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
      <ConfirmDialog
        open={applying}
        onOpenChange={setApplying}
        title="Aplicar a contagem?"
        consequences={[`${divergent.length} reconciliação(ões) entram no histórico de estoque com o motivo "Reconciliação da contagem física".`, `Impacto estimado: ${money(Math.round(net))}.`, `${lines.length - counted.length} item(ns) sem contagem não mudam.`]}
        confirmLabel="Aplicar"
        onConfirm={() => {
          actions.applyCount(c.id)
          setApplying(false)
          undoToast('Contagem aplicada', 'Saldos reconciliados.')
        }}
      />
    </PageLayout>
  )
}

/* ====================== Stock intelligence ====================== */

const RULE_KIND = { reorder: 'Reposição', alert: 'Alerta', forecast: 'Previsão' }

export function StockIntelligence() {
  return (
    <ModuleGate module="stock">
      <IntelInner />
    </ModuleGate>
  )
}

function IntelInner() {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [creating, setCreating] = useState(false)
  const active = d.ingredients.filter((i) => i.active && i.coverageDays !== null)
  const runway = [...active].sort((a, b) => (a.coverageDays ?? 0) - (b.coverageDays ?? 0)).slice(0, 10)
  const since = now - 30 * 86400_000
  const losses = state.movements.filter((m) => m.type === 'loss' && Date.parse(m.at) >= since)
  const lossByReason = new Map<string, number>()
  const lossByItem = new Map<string, number>()
  for (const m of losses) {
    const cost = Math.abs(m.quantity) * (d.ingredientById.get(m.ingredientId)?.costCents ?? 0)
    lossByReason.set(m.reason, (lossByReason.get(m.reason) ?? 0) + cost)
    lossByItem.set(m.ingredientId, (lossByItem.get(m.ingredientId) ?? 0) + cost)
  }
  const lossTotal = [...lossByReason.values()].reduce((a, b) => a + b, 0)
  const weeks = Array.from({ length: 6 }, (_, i) => 5 - i)
  const consumptionByWeek = weeks.map((w) => {
    const from = now - (w + 1) * 7 * 86400_000
    const to = now - w * 7 * 86400_000
    return state.movements.filter((m) => (m.type === 'consumption' || m.type === 'exit') && Date.parse(m.at) >= from && Date.parse(m.at) < to).reduce((a, m) => a + Math.abs(m.quantity) * (d.ingredientById.get(m.ingredientId)?.costCents ?? 0), 0)
  })
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Inteligência de estoque"
        description="Quando cada item acaba no ritmo atual, onde está o desperdício e quais regras vigiam por você."
        meta={<ProvenanceBadge kind="forecast" />}
        tabs={<SectionTabs items={STOCK_TABS} active="/erp/stock-intelligence" label="Estoque" />}
      />
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Acabam em até 3 dias" value={String(active.filter((i) => (i.coverageDays ?? 99) <= 3).length)} provenance="forecast" tone={active.some((i) => (i.coverageDays ?? 99) <= 3) ? 'attention' : 'default'} footer={<span>no consumo médio de 14 dias</span>} />
        <StatCard label="Perdas em 30 dias" value={money(Math.round(lossTotal))} provenance="estimate" footer={<span>{losses.length} registros de perda</span>} />
        <StatCard label="Regras ativas" value={String(state.stockRules.filter((r) => r.active).length)} footer={<span>de {state.stockRules.length} configuradas</span>} />
      </section>
      <StockHealthPanels now={now} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Pista até zerar" description="Dias de cobertura, do mais urgente ao mais tranquilo.">
          <ul className="flex flex-col gap-2.5">
            {runway.map((i) => (
              <RunwayRow key={i.id} i={i} />
            ))}
          </ul>
        </Panel>
        <Panel title="Consumo por semana" description="Custo dos insumos consumidos, últimas 6 semanas.">
          <BarChart labels={weeks.map((w) => (w === 0 ? 'Esta' : `-${w} sem`))} series={[{ id: 'c', label: 'Consumo', values: consumptionByWeek.map((v) => Math.round(v)) }]} format={(n) => money(n)} ariaLabel="Consumo semanal de insumos em reais" height={220} />
        </Panel>
        <Panel title="Perdas por motivo" description="Últimos 30 dias, pelo custo cadastrado.">
          {lossTotal === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma perda registrada no período.</p>
          ) : (
            <RankedBars items={[...lossByReason.entries()].sort((a, b) => b[1] - a[1]).map(([r, v]) => ({ id: r, label: r, value: Math.round(v) }))} format={money} ariaLabel="Perdas por motivo" color="var(--destructive)" />
          )}
          {lossByItem.size > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              Maior perda:{' '}
              {(() => {
                const [id, v] = [...lossByItem.entries()].sort((a, b) => b[1] - a[1])[0]
                return (
                  <MzLink href={`/erp/stock/${id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                    {d.ingredientById.get(id)?.name} ({money(Math.round(v))})
                  </MzLink>
                )
              })()}
            </p>
          )}
        </Panel>
        <Panel
          title="Regras"
          description="Gatilhos que viram notificação. Nada é comprado sozinho."
          actions={
            <Button size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
              Nova regra
            </Button>
          }
          flush
        >
          <ul className="divide-y divide-border">
            {state.stockRules.map((r) => (
              <RuleRow
                key={r.id}
                r={r}
                target={r.ingredientId ? d.ingredientById.get(r.ingredientId)?.name : 'Todos os ingredientes'}
                onToggle={() => {
                  actions.toggleRule(r.id)
                  undoToast(r.active ? 'Regra pausada' : 'Regra ativada', r.name)
                }}
              />
            ))}
          </ul>
        </Panel>
      </div>
      {creating && <NewRuleDialog onClose={() => setCreating(false)} />}
    </PageLayout>
  )
}

function RunwayRow({ i }: { i: IngredientView }) {
  const days = i.coverageDays ?? 0
  const pct = Math.min(100, (days / 14) * 100)
  return (
    <li>
      <MzLink href={`/erp/stock/${i.id}`} className="flex flex-col gap-1 rounded-lg px-1 py-0.5 hover:bg-accent/50">
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="truncate font-medium">{i.name}</span>
          <span className={cn('tabular shrink-0', days <= 3 ? 'font-semibold text-destructive' : days <= 7 ? 'text-warning' : 'text-muted-foreground')}>{coverageLabel(i)}</span>
        </span>
        <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <span className={cn('block h-full rounded-full', days <= 3 ? 'bg-destructive' : days <= 7 ? 'bg-warning' : 'bg-success')} style={{ width: `${Math.max(4, pct)}%` }} />
        </span>
      </MzLink>
    </li>
  )
}

function RuleRow({ r, target, onToggle }: { r: StockRule; target?: string; onToggle: () => void }) {
  return (
    <li className="flex items-center gap-4 px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-medium">
          {r.name} <Badge tone="neutral">{RULE_KIND[r.kind]}</Badge>
        </p>
        <p className="text-xs text-muted-foreground">
          {target} · dispara com menos de {r.coverageDays} dia(s) de cobertura{r.lastTriggeredAt ? ` · último aviso ${relative(r.lastTriggeredAt)}` : ''}
        </p>
      </div>
      <Switch checked={r.active} onCheckedChange={onToggle} aria-label={`${r.active ? 'Pausar' : 'Ativar'} ${r.name}`} size="sm" />
    </li>
  )
}

function NewRuleDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<StockRule['kind']>('alert')
  const [ingredientId, setIngredientId] = useState('')
  const [days, setDays] = useState('3')
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Nova regra de estoque"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim() || !(Number(days) > 0)}
            onClick={() => {
              actions.createRule({ name: name.trim(), kind, ingredientId: ingredientId || null, coverageDays: Number(days) })
              toast({ title: 'Regra criada', tone: 'success' })
              onClose()
            }}
          >
            Criar regra
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Leite acabando" autoFocus />
        </Field>
        <Field label="Tipo">
          <Select value={kind} onChange={(e) => setKind(e.target.value as StockRule['kind'])} options={Object.entries(RULE_KIND).map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label="Ingrediente">
          <Select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} options={[{ value: '', label: 'Todos os ingredientes' }, ...state.ingredients.filter((i) => i.active).map((i) => ({ value: i.id, label: i.name }))]} />
        </Field>
        <Field label="Disparar com cobertura menor que">
          <Input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} suffix="dias" />
        </Field>
      </div>
    </Dialog>
  )
}

/* ====================== Stock history (ledger + imports) ====================== */

export function StockHistory() {
  return (
    <ModuleGate module="stock">
      <HistoryInner />
    </ModuleGate>
  )
}

function HistoryInner() {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<FilterValues>({})
  const [period, setPeriod] = useState('30')
  const [importing, setImporting] = useState(false)
  const since = now - Number(period) * 86400_000
  const rows = applyFilters(
    state.movements.filter((m) => Date.parse(m.at) >= since).filter((m) => matchesSearch(search, d.ingredientById.get(m.ingredientId)?.name ?? '', m.reason, m.note ?? '', m.ref?.label ?? '')),
    filters,
    { type: (m) => m.type, actor: (m) => m.actorId },
  )
  const shown = rows.slice(0, 80)
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Histórico de estoque"
        description="O livro-razão: toda entrada, saída, perda e reconciliação, com autor e origem. Nada se apaga daqui."
        actions={
          <>
            <Button variant="secondary" icon={<Upload aria-hidden="true" />} onClick={() => setImporting(true)}>
              Importar histórico
            </Button>
            <Button
              variant="ghost"
              icon={<Download aria-hidden="true" />}
              onClick={() =>
                downloadCsv(
                  'movimentacoes.csv',
                  ['Data', 'Ingrediente', 'Tipo', 'Quantidade', 'Unidade', 'Motivo', 'Origem', 'Autor'],
                  rows.map((m) => {
                    const ing = d.ingredientById.get(m.ingredientId)
                    return [fmtDateTime(m.at), ing?.name ?? '', MOVEMENT_TYPE[m.type].label, String(m.quantity).replace('.', ','), ing?.unit ?? '', m.reason, m.ref?.label ?? '', d.memberName.get(m.actorId) ?? '']
                  }),
                )
              }
            >
              CSV
            </Button>
          </>
        }
        tabs={<SectionTabs items={STOCK_TABS} active="/erp/stock-history" label="Estoque" />}
      />
      {state.stockHistory.length > 0 && (
        <Panel title="Históricos importados" description="Planilhas de períodos anteriores ao SeuMei. Servem para previsão, não alteram o saldo de hoje.">
          <ul className="flex flex-wrap gap-2">
            {state.stockHistory.map((h) => (
              <li key={h.id} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                <FileClock className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="font-medium">{h.fileName}</span>
                <span className="text-muted-foreground">
                  {h.period} · {h.rows} linhas
                </span>
                <Badge tone={h.status === 'applied' ? 'success' : h.status === 'partial' ? 'warning' : 'danger'}>{h.status === 'applied' ? 'Aplicado' : h.status === 'partial' ? 'Parcial' : 'Recusado'}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Ingrediente, motivo ou origem"
            filters={[
              { id: 'type', label: 'Tipo', multiple: true, options: Object.entries(MOVEMENT_TYPE).map(([value, m]) => ({ value, label: m.label })) },
              { id: 'actor', label: 'Pessoa', options: state.members.map((m) => ({ value: m.id, label: m.name })) },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
            trailing={
              <Select
                size="sm"
                aria-label="Período"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                options={[
                  { value: '7', label: '7 dias' },
                  { value: '30', label: '30 dias' },
                  { value: '90', label: '90 dias' },
                ]}
              />
            }
          />
        </div>
        {shown.length === 0 ? (
          <div className="p-5">
            <EmptyState variant="no-results" title="Nenhuma movimentação no filtro" />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((m) => {
              const ing = d.ingredientById.get(m.ingredientId)
              return <MovementRow key={m.id} m={m} unit={ing?.unit ?? 'un'} actor={d.memberName.get(m.actorId)} showName={ing?.name} />
            })}
          </ul>
        )}
        {rows.length > shown.length && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">Mostrando 80 de {rows.length}. Exporte o CSV para ver tudo.</p>}
      </Panel>
      {importing && (
        <Dialog open onOpenChange={(o) => !o && setImporting(false)} title="Importar histórico de estoque" description="Use a planilha do sistema anterior. Os dados alimentam previsões; o saldo atual não muda." size="lg">
          <ImportWizard
            entity="linhas de histórico"
            sample={{
              fileName: 'estoque-2025.csv',
              rows: [
                ['data', 'ingrediente', 'tipo', 'quantidade'],
                ['2025-11-02', 'Leite integral', 'consumo', '14'],
                ['2025-11-02', 'Farinha de trigo', 'consumo', '6,5'],
                ['2025-11-03', 'Leite integral', 'entrada', '48'],
                ['2025-11-03', '', 'consumo', '2'],
                ['2025-11-04', 'Café em grão', 'consumo', '1,2'],
              ],
            }}
            fields={[
              { id: 'date', label: 'Data', required: true, aliases: ['data', 'date'] },
              { id: 'ingredient', label: 'Ingrediente', required: true, aliases: ['ingrediente', 'insumo', 'item'] },
              { id: 'type', label: 'Tipo', aliases: ['tipo', 'movimento'] },
              { id: 'quantity', label: 'Quantidade', required: true, aliases: ['quantidade', 'qtd'] },
            ]}
            validate={(row) => {
              if (!row.ingredient?.trim()) return { status: 'error', message: 'Sem ingrediente', field: 'ingredient' }
              if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date ?? '')) return { status: 'error', message: 'Data inválida (use AAAA-MM-DD)', field: 'date' }
              if (!(Number((row.quantity ?? '').replace(',', '.')) > 0)) return { status: 'error', message: 'Quantidade inválida', field: 'quantity' }
              return { status: 'ok' }
            }}
            confirmNotice={<Callout tone="info">O histórico importado aparece como referência para a inteligência de estoque.</Callout>}
            onConfirm={(rows) => {
              actions.importStockHistory('estoque-2025.csv', rows.length)
              return { accepted: rows.length, skipped: 0, rejected: 0 }
            }}
            onDone={() => setImporting(false)}
          />
        </Dialog>
      )}
    </PageLayout>
  )
}

