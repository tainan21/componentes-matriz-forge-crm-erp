'use client'

import { CalendarClock, Check, ChevronRight, Factory, Plus, Timer, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { dayKey, decimal, fmtDateTime, fmtTime, minutesSince, qty, relative } from '@/formatters'
import { derive, itemLabel } from '@/mocks/selectors'
import { useErp, useErpActions, useNow } from '@/mocks/store'
import type { ProductionBatch } from '@/mocks/types'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, ConfirmDialog, Dialog, PageHeader, PageLayout, Panel, SectionTabs, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, Field, Input, Select } from '@matriz/primitives'
import { BATCH_STAGE, BATCH_STATUS, ProductThumb, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'
import { EmptyState, ProvenanceBadge } from '@matriz/ui'

const STAGES: ProductionBatch['stage'][] = ['prep', 'cooking', 'finishing', 'done']
const TABS = [
  { href: '/erp/production', label: 'Bancada' },
  { href: '/erp/production/planning', label: 'Planejamento' },
]

/* ====================== Bench ====================== */

export function ProductionBench() {
  return (
    <ModuleGate requires="food.production">
      <BenchInner />
    </ModuleGate>
  )
}

function BenchInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const now = useNow(30_000)
  const d = derive(state)
  const [creating, setCreating] = useState(false)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const today = dayKey(now)
  const active = state.production.filter((b) => b.status === 'in_progress')
  const planned = state.production.filter((b) => b.status === 'planned').sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor))
  const done = state.production.filter((b) => b.status === 'done' && b.finishedAt && dayKey(b.finishedAt) === today)
  const cats = new Map(state.categories.map((c) => [c.id, c.color]))

  const card = (b: ProductionBatch) => {
    const product = d.productById.get(b.productId)
    const stageIdx = STAGES.indexOf(b.stage)
    const late = b.status === 'planned' && Date.parse(b.scheduledFor) < now
    return (
      <li key={b.id} className={cn('flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-elev-1', b.status === 'in_progress' ? 'border-2 border-border-strong' : 'border-border', late && 'border-warning/60')}>
        <div className="flex items-start gap-3">
          <ProductThumb name={product?.name ?? '?'} color={cats.get(product?.categoryId ?? '')} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold leading-snug">{itemLabel(b, d)}</span>
            <span className="tabular text-xs text-muted-foreground">
              {b.code} · {decimal(b.quantity)} un
            </span>
          </div>
          <VocabBadge meta={BATCH_STATUS[b.status]} pulse={b.status === 'in_progress'} />
        </div>
        {b.status === 'in_progress' && (
          <ol className="flex items-center gap-1" aria-label="Etapas do lote">
            {STAGES.slice(0, 3).map((s, i) => (
              <li key={s} className="flex flex-1 flex-col gap-1">
                <span className={cn('h-1.5 rounded-full', i < stageIdx ? 'bg-success' : i === stageIdx ? 'bg-primary' : 'bg-muted')} aria-hidden="true" />
                <span className={cn('text-[11px]', i === stageIdx ? 'font-semibold' : 'text-muted-foreground')} aria-current={i === stageIdx ? 'step' : undefined}>
                  {BATCH_STAGE[s]}
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Avatar name={d.memberName.get(b.assigneeId) ?? '?'} size="xs" />
          {d.memberName.get(b.assigneeId)}
          <span aria-hidden="true">·</span>
          {b.status === 'in_progress' && b.startedAt ? (
            <span className="flex items-center gap-1">
              <Timer className="size-3" aria-hidden="true" /> {minutesSince(b.startedAt, now)} min
            </span>
          ) : (
            <span className={cn(late && 'font-semibold text-warning')}>
              {late ? 'Atrasado · ' : ''}para {fmtDateTime(b.scheduledFor)}
            </span>
          )}
        </div>
        {b.notes && <p className="rounded-lg bg-sunken/70 px-3 py-2 text-sm">{b.notes}</p>}
        {(b.status === 'planned' || b.status === 'in_progress') && (
          <div className="flex gap-2">
            <Button
              variant={b.status === 'planned' ? 'ink' : 'primary'}
              size="sm"
              className="flex-1"
              iconRight={b.stage === 'finishing' ? <Check aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              onClick={() => {
                actions.advanceBatch(b.id)
                undoToast(b.status === 'planned' ? `${b.code} iniciado` : b.stage === 'finishing' ? `${b.code} concluído` : `${b.code}: ${BATCH_STAGE[STAGES[stageIdx + 1]]}`)
              }}
            >
              {b.status === 'planned' ? 'Iniciar' : b.stage === 'finishing' ? 'Concluir lote' : `Ir para ${BATCH_STAGE[STAGES[stageIdx + 1]].toLowerCase()}`}
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setCancelId(b.id)} aria-label={`Cancelar ${b.code}`}>
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
      </li>
    )
  }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Produção"
        description="A bancada do dia: o que está no fogo, o que vem a seguir e quem cuida de cada lote."
        actions={
          <>
            <LinkButton href="/erp/production/planning" variant="secondary" icon={<CalendarClock aria-hidden="true" />}>
              Planejar amanhã
            </LinkButton>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setCreating(true)}>
              Novo lote
            </Button>
          </>
        }
        tabs={<SectionTabs items={TABS} active="/erp/production" label="Produção" />}
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <Lane title="No fogo" count={active.length} tone="bg-primary">
          {active.length ? active.map(card) : <LaneEmpty text="Nenhum lote em produção." />}
        </Lane>
        <Lane title="A seguir" count={planned.length} tone="bg-info">
          {planned.length ? planned.map(card) : <LaneEmpty text="Nada planejado. Use o planejamento para sugerir lotes." />}
        </Lane>
        <Lane title="Concluídos hoje" count={done.length} tone="bg-success">
          {done.length ? (
            done.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-xl bg-sunken/70 px-3 py-2.5 text-sm">
                <Check className="size-4 text-success" aria-hidden="true" />
                <span className="flex-1 truncate">{itemLabel(b, d)}</span>
                <span className="tabular text-xs text-muted-foreground">
                  {decimal(b.quantity)} un · {b.finishedAt ? fmtTime(b.finishedAt) : ''}
                </span>
              </li>
            ))
          ) : (
            <LaneEmpty text="Ainda nada concluído hoje." />
          )}
        </Lane>
      </div>
      {creating && <NewBatchDialog onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={cancelId !== null}
        onOpenChange={(o) => !o && setCancelId(null)}
        tone="danger"
        title="Cancelar este lote?"
        consequences={['O lote sai da bancada e fica no histórico como cancelado.', 'Nenhum ingrediente é devolvido automaticamente ao estoque.']}
        confirmLabel="Cancelar lote"
        cancelLabel="Manter"
        onConfirm={() => {
          if (cancelId) actions.cancelBatch(cancelId)
          setCancelId(null)
          undoToast('Lote cancelado')
        }}
      />
    </PageLayout>
  )
}

function Lane({ title, count, tone, children }: { title: string; count: number; tone: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <span className={cn('size-2.5 rounded-full', tone)} aria-hidden="true" />
        {title}
        <span className="tabular rounded-full bg-muted px-2 text-xs">{count}</span>
      </h2>
      <ul className="flex flex-col gap-3">{children}</ul>
    </section>
  )
}

function LaneEmpty({ text }: { text: string }) {
  return <li className="rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{text}</li>
}

function NewBatchDialog({ onClose, preset }: { onClose: () => void; preset?: { variantId: string; quantity: number } }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const options = state.products
    .filter((p) => p.status === 'active' && p.type === 'prepared')
    .flatMap((p) => p.variants.map((v) => ({ value: v.id, label: p.variants.length > 1 ? `${p.name} · ${v.name}` : p.name })))
  const [variantId, setVariantId] = useState(preset?.variantId ?? options[0]?.value ?? '')
  const [quantity, setQuantity] = useState(preset?.quantity ?? 12)
  const kitchen = state.members.filter((m) => m.status === 'active' && (m.role === 'kitchen' || m.role === 'owner' || m.role === 'manager'))
  const [assigneeId, setAssigneeId] = useState(kitchen[0]?.id ?? state.currentMemberId)
  const [when, setWhen] = useState(() => {
    const t = new Date(Date.now() + 60 * 60_000)
    t.setMinutes(0, 0, 0)
    return new Date(t.getTime() - t.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  })
  const [notes, setNotes] = useState('')
  const pv = d.variantById.get(variantId)
  const recipe = d.recipeByVariant.get(variantId)
  const needs = (recipe?.items ?? []).map((it) => {
    const ing = d.ingredientById.get(it.ingredientId)
    const need = (it.quantity / (recipe?.yield ?? 1)) * quantity
    return { ing, need, short: ing ? need > ing.balance : false }
  })
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Novo lote de produção"
      description="O lote entra na fila “A seguir”. Ingredientes são conferidos, não baixados, até a venda."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!pv || quantity <= 0}
            onClick={() => {
              if (!pv) return
              const id = actions.createBatch({ productId: pv.product.id, variantId, quantity, assigneeId, scheduledFor: new Date(when).toISOString(), notes })
              toast({ title: 'Lote planejado', description: `${state.production.find((b) => b.id === id)?.code ?? ''} ${itemLabel({ productId: pv.product.id, variantId }, d)}`, tone: 'success' })
              onClose()
            }}
          >
            Planejar lote
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Produto" className="sm:col-span-2">
          <Select value={variantId} onChange={(e) => setVariantId(e.target.value)} options={options} />
        </Field>
        <Field label="Quantidade">
          <Input type="number" min={1} max={999} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} suffix="un" />
        </Field>
        <Field label="Responsável">
          <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} options={kitchen.map((m) => ({ value: m.id, label: m.name }))} />
        </Field>
        <Field label="Começar em">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Observação" optional>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: separar 6 para encomenda" />
        </Field>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <p className="text-sm font-semibold">Ingredientes necessários</p>
        {!recipe ? (
          <Callout tone="warning">Este produto não tem ficha técnica. O lote pode ser criado, mas sem conferência de insumos.</Callout>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {needs.map(({ ing, need, short }) =>
              ing ? (
                <li key={ing.id} className={cn('flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm', short ? 'bg-destructive/8' : 'bg-sunken/70')}>
                  <span className="flex items-center gap-1.5 truncate">
                    {short && <TriangleAlert className="size-3.5 text-destructive" aria-label="Saldo insuficiente" />}
                    {ing.name}
                  </span>
                  <span className={cn('tabular', short && 'font-semibold text-destructive')}>
                    {qty(need, ing.unit)} <span className="text-muted-foreground">/ {qty(ing.balance, ing.unit)}</span>
                  </span>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </div>
    </Dialog>
  )
}

/* ====================== Planning ====================== */

export function ProductionPlanning() {
  return (
    <ModuleGate requires="food.production">
      <PlanningInner />
    </ModuleGate>
  )
}

function PlanningInner() {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const d = derive(state)
  const [buffer, setBuffer] = useState(10)
  const [chosen, setChosen] = useState<Record<string, number>>({})
  const tomorrow = new Date(now + 86400_000)
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }).format(tomorrow)

  const demand = useMemo(() => {
    const targetDow = new Date(dayKey(tomorrow) + 'T12:00:00-03:00').getDay()
    const byVariant = new Map<string, number[]>()
    const weeks = new Set<string>()
    for (const o of state.orders) {
      if (o.status === 'canceled' || o.simulated) continue
      const k = dayKey(o.createdAt)
      if (new Date(k + 'T12:00:00-03:00').getDay() !== targetDow) continue
      weeks.add(k)
      for (const it of o.items) {
        const pv = d.variantById.get(it.variantId)
        if (!pv || pv.product.type !== 'prepared') continue
        const arr = byVariant.get(it.variantId) ?? []
        arr.push(it.quantity)
        byVariant.set(it.variantId, arr)
      }
    }
    const n = Math.max(1, weeks.size)
    return [...byVariant.entries()]
      .map(([variantId, arr]) => ({ variantId, avg: arr.reduce((a, b) => a + b, 0) / n }))
      .filter((x) => x.avg >= 1)
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 14)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.orders, d])

  const suggested = (avg: number) => Math.ceil(avg * (1 + buffer / 100))
  const plan = demand.map((x) => ({ ...x, qty: chosen[x.variantId] ?? suggested(x.avg) }))
  const selectedIds = Object.keys(chosen)

  const requirements = new Map<string, number>()
  for (const p of plan) {
    if (!(p.variantId in chosen)) continue
    const r = d.recipeByVariant.get(p.variantId)
    if (!r) continue
    for (const it of r.items) requirements.set(it.ingredientId, (requirements.get(it.ingredientId) ?? 0) + (it.quantity / r.yield) * p.qty)
  }
  const reqList = [...requirements.entries()].map(([id, need]) => ({ ing: d.ingredientById.get(id)!, need })).filter((x) => x.ing).sort((a, b) => b.need / Math.max(0.001, b.ing.balance) - a.need / Math.max(0.001, a.ing.balance))
  const shortfalls = reqList.filter((r) => r.need > r.ing.balance)

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Planejamento de produção"
        description={`Sugestão para ${weekday}, com base na média das últimas ${weekday}s. Você escolhe o que produzir; nada é criado sem confirmar.`}
        meta={<ProvenanceBadge kind="forecast" />}
        actions={
          <Button
            variant="primary"
            icon={<Factory aria-hidden="true" />}
            disabled={selectedIds.length === 0}
            onClick={() => {
              const start = new Date(tomorrow)
              start.setHours(6, 0, 0, 0)
              for (const p of plan) {
                if (!(p.variantId in chosen)) continue
                const pv = d.variantById.get(p.variantId)!
                actions.createBatch({ productId: pv.product.id, variantId: p.variantId, quantity: p.qty, assigneeId: state.members.find((m) => m.role === 'kitchen')?.id ?? state.currentMemberId, scheduledFor: start.toISOString(), notes: 'Criado pelo planejamento' })
              }
              toast({ title: `${selectedIds.length} lote(s) planejado(s)`, description: 'Estão na bancada, em “A seguir”.', tone: 'success' })
              setChosen({})
            }}
          >
            Criar {selectedIds.length || ''} lote(s)
          </Button>
        }
        tabs={<SectionTabs items={TABS} active="/erp/production/planning" label="Produção" />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel
          flush
          title="Demanda prevista"
          actions={
            <label className="flex items-center gap-2 text-sm">
              Margem de segurança
              <Select size="sm" value={String(buffer)} onChange={(e) => setBuffer(Number(e.target.value))} options={[0, 10, 20, 30].map((n) => ({ value: String(n), label: `+${n}%` }))} />
            </label>
          }
        >
          {demand.length === 0 ? (
            <div className="p-5">
              <EmptyState variant="no-results" title="Sem histórico suficiente" description="Precisamos de algumas semanas de vendas neste dia da semana para sugerir quantidades." />
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {plan.map((p) => {
                const pv = d.variantById.get(p.variantId)!
                const on = p.variantId in chosen
                return (
                  <li key={p.variantId} className={cn('flex flex-wrap items-center gap-4 px-5 py-3', on && 'bg-primary/8')}>
                    <Checkbox checked={on} onCheckedChange={(c) => setChosen((cur) => (c ? { ...cur, [p.variantId]: suggested(p.avg) } : Object.fromEntries(Object.entries(cur).filter(([k]) => k !== p.variantId))))} aria-label={`Incluir ${itemLabel({ productId: pv.product.id, variantId: p.variantId }, d)}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{itemLabel({ productId: pv.product.id, variantId: p.variantId }, d)}</span>
                      <span className="text-xs text-muted-foreground">média {decimal(Math.round(p.avg * 10) / 10)} un · sugerido {suggested(p.avg)}</span>
                    </span>
                    {!d.recipeByVariant.has(p.variantId) && <Badge tone="warning">sem ficha</Badge>}
                    <Input
                      type="number"
                      min={0}
                      value={p.qty}
                      onChange={(e) => setChosen((cur) => ({ ...cur, [p.variantId]: Math.max(0, Number(e.target.value) || 0) }))}
                      aria-label="Quantidade a produzir"
                      suffix="un"
                      className="w-28"
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <Panel title="Insumos do plano" description={selectedIds.length ? 'Soma das fichas técnicas dos itens marcados.' : 'Marque itens para ver o que vai precisar.'}>
            {shortfalls.length > 0 && (
              <Callout tone="danger" title={`${shortfalls.length} insumo(s) não cobrem o plano`} className="mb-3">
                Reponha antes ou reduza as quantidades.
              </Callout>
            )}
            <ul className="flex flex-col gap-1.5 text-sm">
              {reqList.map(({ ing, need }) => (
                <li key={ing.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{ing.name}</span>
                  <span className={cn('tabular', need > ing.balance && 'font-semibold text-destructive')}>
                    {qty(need, ing.unit)} <span className="text-muted-foreground">/ {qty(ing.balance, ing.unit)}</span>
                  </span>
                </li>
              ))}
            </ul>
            {shortfalls.length > 0 && (
              <LinkButton href={`/erp/stock/${shortfalls[0].ing.id}/purchase`} variant="secondary" size="sm" className="mt-3 w-full">
                Planejar compra de {shortfalls[0].ing.name.toLowerCase()}
              </LinkButton>
            )}
          </Panel>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">Previsão simples por média do mesmo dia da semana {relative(new Date(now - 28 * 86400_000).toISOString())} até hoje. Não considera feriados nem clima.</p>
        </aside>
      </div>
    </PageLayout>
  )
}
