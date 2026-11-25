'use client'

import { Award, Megaphone } from 'lucide-react'
import { useMemo, useState } from 'react'
import { type LoyaltyProgram, SEGMENTS, SEGMENT_ORDER, type SegmentId, pointsByCustomer, sanitizeLoyalty, segmentOf } from '@/domain/relationship/loyalty'
import { money } from '@/formatters'
import { useErp, useErpActions } from '@/mocks/store'
import { LinkButton, ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { PageHeader, PageLayout, Panel, SaveBar } from '@matriz/blocks'
import { Badge, Field, Input, SegmentedControl, Switch } from '@matriz/primitives'
import { MzLink, useNow, useUnsavedChangesGuard } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

export function LoyaltyScreen() {
  return (
    <ModuleGate requires="crm.relationships">
      <LoyaltyInner />
    </ModuleGate>
  )
}

function LoyaltyInner() {
  const state = useErp()
  const now = useNow()
  const saved = sanitizeLoyalty(state.loyalty)
  const [segment, setSegment] = useState<SegmentId>('champions')

  const { stats, segments } = useMemo(() => {
    const acc = new Map<string, { id: string; orderCount: number; totalCents: number; lastOrderAt: string | null; firstOrderAt: string | null }>()
    for (const o of state.orders) {
      if (!o.customerId || o.simulated || o.status === 'canceled') continue
      const total = o.items.reduce((a, it) => a + it.unitPriceCents * it.quantity, 0) - o.discountCents
      const s = acc.get(o.customerId) ?? { id: o.customerId, orderCount: 0, totalCents: 0, lastOrderAt: null, firstOrderAt: null }
      s.orderCount += 1
      s.totalCents += total
      if (!s.lastOrderAt || o.createdAt > s.lastOrderAt) s.lastOrderAt = o.createdAt
      if (!s.firstOrderAt || o.createdAt < s.firstOrderAt) s.firstOrderAt = o.createdAt
      acc.set(o.customerId, s)
    }
    const seg = new Map<SegmentId, string[]>()
    for (const s of acc.values()) {
      const id = segmentOf(s, now)
      if (id) seg.set(id, [...(seg.get(id) ?? []), s.id])
    }
    return { stats: acc, segments: seg }
  }, [state.orders, now])

  const customers = new Map(state.customers.filter((c) => !c.mergedInto).map((c) => [c.id, c]))
  const members = (segments.get(segment) ?? []).filter((id) => customers.has(id)).sort((a, b) => (stats.get(b)?.totalCents ?? 0) - (stats.get(a)?.totalCents ?? 0))

  return (
    <PageLayout width="wide">
      <PageHeader title="Fidelidade e segmentos" description="Quem são seus melhores clientes, quem está sumindo e um programa de pontos simples, calculado a partir dos pedidos." />

      <section aria-label="Segmentos" className={statGridClass()}>
        {SEGMENT_ORDER.slice(0, 4).map((id) => (
          <StatCard key={id} label={SEGMENTS[id].label} value={String((segments.get(id) ?? []).length)} footer={<span>{SEGMENTS[id].description}</span>} />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Panel
          flush
          title={SEGMENTS[segment].label}
          description={`${SEGMENTS[segment].description} ${SEGMENTS[segment].action}`}
          actions={<SegmentedControl label="Segmento" size="sm" value={segment} onValueChange={setSegment} options={SEGMENT_ORDER.map((id) => ({ value: id, label: SEGMENTS[id].label }))} />}
        >
          {members.length === 0 ? (
            <div className="p-5">
              <EmptyState variant="no-results" title="Ninguém neste segmento" description="Os segmentos mudam sozinhos conforme os pedidos acontecem." />
            </div>
          ) : (
            <>
              <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto scrollbar-thin">
                {members.slice(0, 50).map((id) => {
                  const c = customers.get(id)!
                  const s = stats.get(id)!
                  return (
                    <li key={id}>
                      <MzLink href={`/erp/customers/${id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 text-sm hover:bg-accent/50">
                        <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                        <span className="tabular text-muted-foreground">{s.orderCount} pedido(s)</span>
                        <span className="tabular w-24 text-right font-semibold">{money(s.totalCents)}</span>
                        {c.consent.marketing !== true && <Badge tone="neutral">Sem consentimento</Badge>}
                      </MzLink>
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-sm text-muted-foreground">
                <span>Campanhas só chegam a quem deu consentimento.</span>
                <LinkButton href="/erp/campaigns" size="sm" variant="secondary" icon={<Megaphone aria-hidden="true" />}>
                  Criar campanha
                </LinkButton>
              </div>
            </>
          )}
        </Panel>

        <ProgramPanel saved={saved} />
      </div>

      {saved.enabled && <PointsPanel program={saved} now={now} />}
    </PageLayout>
  )
}

function ProgramPanel({ saved }: { saved: LoyaltyProgram }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [draft, setDraft] = useState(saved)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  useUnsavedChangesGuard(dirty)
  const num = (v: string) => Number(v.replace(',', '.'))
  const set = <K extends keyof LoyaltyProgram>(k: K, v: LoyaltyProgram[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const reaisToReward = draft.pointsPerReal > 0 ? draft.rewardAt / draft.pointsPerReal : 0

  return (
    <Panel title="Programa de pontos" description="Os pontos são recalculados a partir dos pedidos. Mudar a regra vale para todo mundo.">
      <div className="flex flex-col gap-4">
        <Switch checked={draft.enabled} onCheckedChange={(v) => set('enabled', v)} label="Programa ativo" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pontos por R$ 1">
            <Input inputMode="decimal" value={String(draft.pointsPerReal).replace('.', ',')} onChange={(e) => set('pointsPerReal', num(e.target.value) || 0)} />
          </Field>
          <Field label="Pontos para trocar">
            <Input inputMode="numeric" value={String(draft.rewardAt)} onChange={(e) => set('rewardAt', Math.round(num(e.target.value) || 0))} />
          </Field>
        </div>
        <Field label="Recompensa">
          <Input value={draft.rewardLabel} maxLength={80} onChange={(e) => set('rewardLabel', e.target.value)} />
        </Field>
        <Field label="Validade dos pontos (dias)" hint="0 = não expiram.">
          <Input inputMode="numeric" value={String(draft.expiryDays)} onChange={(e) => set('expiryDays', Math.round(num(e.target.value) || 0))} />
        </Field>
        <p className="rounded-lg bg-sunken/60 p-3 text-sm text-muted-foreground">
          <Award aria-hidden="true" className="mr-1.5 inline size-4 align-[-3px]" />
          O cliente ganha a recompensa a cada {money(Math.round(reaisToReward * 100))} em compras.
        </p>
      </div>
      <SaveBar
        dirty={dirty}
        onDiscard={() => setDraft(saved)}
        onSave={() => {
          actions.updateLoyalty(draft)
          undoToast('Programa de fidelidade salvo')
        }}
      />
    </Panel>
  )
}

function PointsPanel({ program, now }: { program: LoyaltyProgram; now: number }) {
  const state = useErp()
  const points = useMemo(
    () =>
      pointsByCustomer(
        state.orders.map((o) => ({ customerId: o.customerId, createdAt: o.createdAt, simulated: o.simulated, canceled: o.status === 'canceled', totalCents: o.items.reduce((a, it) => a + it.unitPriceCents * it.quantity, 0) - o.discountCents })),
        program,
        now,
      ),
    [state.orders, program, now],
  )
  const name = new Map(state.customers.map((c) => [c.id, c.name]))
  const ranked = [...points].filter(([id]) => name.has(id)).sort((a, b) => b[1] - a[1])
  const ready = ranked.filter(([, p]) => p >= program.rewardAt).length

  return (
    <Panel flush title="Saldo de pontos" description={`${ready} cliente(s) já podem trocar: ${program.rewardLabel}.`}>
      <ul className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
        {ranked.slice(0, 20).map(([id, p]) => (
          <li key={id} className="flex items-center gap-3 border-border px-5 py-2.5 text-sm sm:border-b">
            <span className="min-w-0 flex-1 truncate">{name.get(id)}</span>
            <span className="tabular font-semibold">{p.toLocaleString('pt-BR')} pts</span>
            {p >= program.rewardAt && <Badge tone="success">Pode trocar</Badge>}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
