'use client'

import { ArrowDownToLine, ArrowUpFromLine, Check, Lock, Undo2, Unlock, X } from 'lucide-react'
import { useState } from 'react'
import { dayKey, fmtDateTime, fmtTime, money, relative } from '@/formatters'
import { customerLabel, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { CashSession, ReturnRequest } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, CollectionToolbar, ConfirmDialog, Dialog, PageHeader, PageLayout, Panel, matchesSearch } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, Textarea } from '@matriz/primitives'
import { PAYMENT_METHOD, RETURN_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useNow } from '@matriz/react-utils'
import { EmptyState, StatCard, statGridClass } from '@matriz/ui'

/* ====================== Cash register ====================== */

export function CashRegister() {
  return (
    <ModuleGate requires="finance.cash-register">
      <CashInner />
    </ModuleGate>
  )
}

function sessionTotals(c: CashSession, state: ReturnType<typeof useErp>) {
  const d = derive(state)
  const end = c.closedAt ? Date.parse(c.closedAt) : Date.now()
  const cashSales = state.orders.filter((o) => !o.simulated && o.payment.method === 'cash' && o.payment.status === 'paid' && o.payment.paidAt && Date.parse(o.payment.paidAt) >= Date.parse(c.openedAt) && Date.parse(o.payment.paidAt) <= end)
  const sales = cashSales.reduce((a, o) => a + (d.orderTotal.get(o.id) ?? 0), 0)
  const deposits = c.movements.filter((m) => m.type === 'deposit').reduce((a, m) => a + m.amountCents, 0)
  const withdrawals = c.movements.filter((m) => m.type === 'withdrawal' || m.type === 'refund').reduce((a, m) => a + m.amountCents, 0)
  const byMethod = new Map<string, number>()
  for (const o of state.orders.filter((o) => !o.simulated && o.payment.status === 'paid' && o.payment.paidAt && Date.parse(o.payment.paidAt) >= Date.parse(c.openedAt) && Date.parse(o.payment.paidAt) <= end))
    byMethod.set(o.payment.method, (byMethod.get(o.payment.method) ?? 0) + (d.orderTotal.get(o.id) ?? 0))
  return { sales, deposits, withdrawals, expected: c.openingCents + sales + deposits - withdrawals, count: cashSales.length, byMethod }
}

function CashInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const open = state.cashSessions.find((c) => c.status === 'open')
  const closed = state.cashSessions.filter((c) => c.status === 'closed').slice(0, 8)
  const [opening, setOpening] = useState<number | null>(20000)
  const [movement, setMovement] = useState<'withdrawal' | 'deposit' | null>(null)
  const [closing, setClosing] = useState(false)
  const t = open ? sessionTotals(open, state) : null

  if (!open)
    return (
      <PageLayout width="narrow">
        <PageHeader title="Caixa" description="Abra o caixa no começo do turno com o troco da gaveta. No fechamento, o sistema compara o contado com o esperado." />
        <Panel>
          <div className="flex flex-col items-center gap-5 py-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl border-2 border-border-strong bg-primary text-primary-foreground shadow-hard">
              <Lock className="size-6" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-2xl font-bold">Caixa fechado</h2>
              <p className="text-sm text-muted-foreground">{closed[0]?.closedAt ? `Último fechamento ${relative(closed[0].closedAt)} por ${d.memberName.get(closed[0].closedBy ?? '')}.` : 'Nenhum turno registrado ainda.'}</p>
            </div>
            <div className="flex w-full max-w-xs flex-col gap-3">
              <Field label="Troco inicial na gaveta">
                <CurrencyInput valueCents={opening} onValueChange={setOpening} />
              </Field>
              <Button
                variant="primary"
                size="lg"
                icon={<Unlock aria-hidden="true" />}
                disabled={opening === null}
                onClick={() => {
                  actions.openCash(opening ?? 0)
                  undoToast('Caixa aberto', `Troco inicial ${money(opening ?? 0)}`)
                }}
              >
                Abrir caixa
              </Button>
            </div>
          </div>
        </Panel>
        <ClosedHistory sessions={closed} />
      </PageLayout>
    )

  return (
    <PageLayout>
      <PageHeader
        title="Caixa"
        description={`Aberto ${relative(open.openedAt)} por ${d.memberName.get(open.openedBy)} · ${fmtDateTime(open.openedAt)}`}
        meta={
          <Badge tone="success" size="md">
            Aberto
          </Badge>
        }
        actions={
          <>
            <Button variant="secondary" icon={<ArrowUpFromLine aria-hidden="true" />} onClick={() => setMovement('withdrawal')}>
              Sangria
            </Button>
            <Button variant="secondary" icon={<ArrowDownToLine aria-hidden="true" />} onClick={() => setMovement('deposit')}>
              Suprimento
            </Button>
            <Button variant="primary" icon={<Lock aria-hidden="true" />} onClick={() => setClosing(true)}>
              Fechar caixa
            </Button>
          </>
        }
      />
      {t && (
        <section aria-label="Totais do turno" className={statGridClass(4)}>
          <StatCard label="Esperado na gaveta" value={money(t.expected)} tone="ink" footer={<span>troco + vendas em dinheiro + suprimentos − sangrias</span>} />
          <StatCard label="Vendas em dinheiro" value={money(t.sales)} provenance="confirmed" footer={<span>{t.count} vendas</span>} />
          <StatCard label="Sangrias" value={money(t.withdrawals)} footer={<span>retiradas da gaveta</span>} />
          <StatCard label="Suprimentos" value={money(t.deposits)} footer={<span>reforços de troco</span>} />
        </section>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Movimentações do turno" flush>
          {open.movements.length === 0 ? (
            <div className="p-5">
              <EmptyState variant="no-results" title="Sem sangrias ou suprimentos" description="Vendas em dinheiro entram sozinhas no esperado." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {open.movements.map((m) => (
                <li key={m.id} className="flex items-center gap-4 px-5 py-3">
                  <Badge tone={m.type === 'deposit' ? 'success' : 'warning'}>{m.type === 'deposit' ? 'Suprimento' : m.type === 'withdrawal' ? 'Sangria' : 'Devolução'}</Badge>
                  <span className="flex-1 text-sm">
                    {m.note || '—'}
                    <span className="block text-xs text-muted-foreground">
                      {fmtTime(m.at)} · {d.memberName.get(m.actorId)}
                    </span>
                  </span>
                  <span className={cn('tabular font-semibold', m.type === 'deposit' ? 'text-success' : '')}>
                    {m.type === 'deposit' ? '+' : '−'}
                    {money(m.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recebido no turno" description="Todas as formas, só pedidos reais.">
          <ul className="flex flex-col gap-2 text-sm">
            {t &&
              [...t.byMethod.entries()].map(([m, v]) => (
                <li key={m} className="flex justify-between">
                  <span>{PAYMENT_METHOD[m]}</span>
                  <span className="tabular font-medium">{money(v)}</span>
                </li>
              ))}
            {t && t.byMethod.size === 0 && <li className="text-muted-foreground">Nenhum recebimento ainda.</li>}
          </ul>
        </Panel>
      </div>
      <ClosedHistory sessions={closed} />
      {movement && <MovementDialog type={movement} onClose={() => setMovement(null)} />}
      {closing && t && <CloseDialog expected={t.expected} onClose={() => setClosing(false)} />}
    </PageLayout>
  )
}

function ClosedHistory({ sessions }: { sessions: CashSession[] }) {
  const state = useErp()
  const d = derive(state)
  if (sessions.length === 0) return null
  return (
    <Panel title="Turnos anteriores" flush>
      <ul className="divide-y divide-border">
        {sessions.map((c) => {
          const t = sessionTotals(c, state)
          const diff = (c.countedCents ?? 0) - t.expected
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
              <span className="min-w-40 font-medium">{c.closedAt ? fmtDateTime(c.closedAt) : ''}</span>
              <span className="flex-1 text-muted-foreground">{d.memberName.get(c.closedBy ?? '')}</span>
              <span className="tabular">esperado {money(t.expected)}</span>
              <span className="tabular">contado {money(c.countedCents ?? 0)}</span>
              <Badge tone={diff === 0 ? 'success' : Math.abs(diff) <= 500 ? 'warning' : 'danger'}>{diff === 0 ? 'Bateu' : `${diff > 0 ? 'Sobra' : 'Falta'} ${money(Math.abs(diff))}`}</Badge>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function MovementDialog({ type, onClose }: { type: 'withdrawal' | 'deposit'; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [amount, setAmount] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const label = type === 'withdrawal' ? 'Sangria' : 'Suprimento'
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={label}
      description={type === 'withdrawal' ? 'Dinheiro que sai da gaveta (cofre, pagamento de entregador...).' : 'Dinheiro que entra para reforçar o troco.'}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!amount || !note.trim()}
            onClick={() => {
              actions.addCashMovement(type, amount ?? 0, note.trim())
              undoToast(`${label} registrada`, money(amount ?? 0))
              onClose()
            }}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Valor">
          <CurrencyInput valueCents={amount} onValueChange={setAmount} autoFocus />
        </Field>
        <Field label="Motivo" hint="Obrigatório: aparece no fechamento.">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'withdrawal' ? 'Ex.: depósito no cofre' : 'Ex.: troco extra para o almoço'} />
        </Field>
      </div>
    </Dialog>
  )
}

function CloseDialog({ expected, onClose }: { expected: number; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [counted, setCounted] = useState<number | null>(null)
  const diff = counted === null ? null : counted - expected
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Fechar caixa"
      description="Conte a gaveta antes de olhar o esperado. Diferenças ficam registradas no turno."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Continuar aberto
          </Button>
          <Button
            variant="primary"
            disabled={counted === null}
            onClick={() => {
              actions.closeCash(counted ?? 0)
              undoToast('Caixa fechado', diff === 0 ? 'Bateu certinho.' : `${(diff ?? 0) > 0 ? 'Sobra' : 'Falta'} de ${money(Math.abs(diff ?? 0))}`)
              onClose()
            }}
          >
            Fechar caixa
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Valor contado na gaveta">
          <CurrencyInput valueCents={counted} onValueChange={setCounted} autoFocus />
        </Field>
        {diff !== null && (
          <div className={cn('flex items-center justify-between rounded-xl px-4 py-3 text-sm', diff === 0 ? 'bg-success/12' : Math.abs(diff) <= 500 ? 'bg-warning/12' : 'bg-destructive/10')}>
            <span>Esperado {money(expected)}</span>
            <span className="tabular font-display text-lg font-bold">{diff === 0 ? 'Bateu' : `${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}`}</span>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/* ====================== Returns ====================== */

export function ReturnsScreen() {
  return (
    <ModuleGate requires="sales.returns">
      <ReturnsInner />
    </ModuleGate>
  )
}

function ReturnsInner() {
  const now = useNow()
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const d = derive(state)
  const [view, setView] = useState('open')
  const [search, setSearch] = useState('')
  const [resolving, setResolving] = useState<{ r: ReturnRequest; to: ReturnRequest['status'] } | null>(null)
  const [note, setNote] = useState('')
  const orderOf = (r: ReturnRequest) => state.orders.find((o) => o.id === r.orderId)
  const rows = state.returns
    .filter((r) => (view === 'open' ? r.status === 'requested' || r.status === 'approved' : view === 'done' ? r.status === 'refunded' || r.status === 'rejected' : true))
    .filter((r) => {
      const o = orderOf(r)
      return matchesSearch(search, r.code, r.reason, o ? `#${o.number}` : '', o ? customerLabel(o, d) : '')
    })
  const monthKey = dayKey(now).slice(0, 7)
  const refundedMonth = state.returns.filter((r) => r.status === 'refunded' && r.resolvedAt && dayKey(r.resolvedAt).startsWith(monthKey)).reduce((a, r) => a + r.amountCents, 0)
  return (
    <PageLayout>
      <PageHeader title="Devoluções" description="Pedidos com problema: aprove, recuse ou registre o estorno. Cada passo fica no pedido e no financeiro." />
      <section aria-label="Resumo" className={statGridClass()}>
        <StatCard label="Aguardando decisão" value={String(state.returns.filter((r) => r.status === 'requested').length)} tone={state.returns.some((r) => r.status === 'requested') ? 'attention' : 'default'} footer={<span>solicitadas</span>} />
        <StatCard label="Aprovadas sem estorno" value={String(state.returns.filter((r) => r.status === 'approved').length)} footer={<span>falta devolver o dinheiro</span>} />
        <StatCard label="Estornado no mês" value={money(refundedMonth)} provenance="confirmed" footer={<span>lançado no financeiro</span>} />
      </section>
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Código, pedido, cliente ou motivo"
            views={[
              { id: 'open', label: 'Em aberto', count: state.returns.filter((r) => r.status === 'requested' || r.status === 'approved').length },
              { id: 'done', label: 'Resolvidas', count: state.returns.filter((r) => r.status === 'refunded' || r.status === 'rejected').length },
              { id: 'all', label: 'Todas', count: state.returns.length },
            ]}
            activeView={view}
            onViewChange={setView}
            resultCount={rows.length}
          />
        </div>
        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyState variant="no-results" title="Nenhuma devolução aqui" description="Devoluções nascem no detalhe de um pedido pago." />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => {
              const o = orderOf(r)
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="tabular font-semibold">{r.code}</span>
                      <VocabBadge meta={RETURN_STATUS[r.status]} />
                      {r.restock && <Badge tone="neutral">volta à vitrine</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {r.reason} ·{' '}
                      {o ? (
                        <MzLink href={`/erp/orders/${o.id}`} className="underline-offset-4 hover:underline">
                          pedido #{o.number} · {customerLabel(o, d)}
                        </MzLink>
                      ) : (
                        'pedido removido'
                      )}{' '}
                      · {relative(r.createdAt)}
                    </p>
                    {r.note && <p className="mt-1 text-sm">“{r.note}”</p>}
                  </div>
                  <span className="tabular font-display text-lg font-bold">{money(r.amountCents)}</span>
                  {r.status === 'requested' && (
                    <span className="flex gap-2">
                      <Button size="sm" variant="ghost" icon={<X aria-hidden="true" />} onClick={() => setResolving({ r, to: 'rejected' })}>
                        Recusar
                      </Button>
                      <Button size="sm" variant="secondary" icon={<Check aria-hidden="true" />} onClick={() => setResolving({ r, to: 'approved' })}>
                        Aprovar
                      </Button>
                    </span>
                  )}
                  {r.status === 'approved' && (
                    <Button size="sm" variant="primary" icon={<Undo2 aria-hidden="true" />} onClick={() => setResolving({ r, to: 'refunded' })}>
                      Registrar estorno
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
      <Callout tone="info">Estornos são registros demonstrativos: nada é devolvido de verdade no protótipo. Em produção, o estorno segue o meio de pagamento original.</Callout>
      {resolving && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setResolving(null)}
          tone={resolving.to === 'rejected' ? 'danger' : 'default'}
          title={resolving.to === 'approved' ? `Aprovar ${resolving.r.code}?` : resolving.to === 'refunded' ? `Registrar estorno de ${money(resolving.r.amountCents)}?` : `Recusar ${resolving.r.code}?`}
          consequences={resolving.to === 'refunded' ? ['Cria um lançamento de estorno confirmado no financeiro.', 'A devolução fica como resolvida.'] : resolving.to === 'approved' ? ['O estorno ainda precisa ser registrado depois.'] : ['O cliente deve ser avisado por você: o protótipo não envia mensagens.']}
          confirmLabel={resolving.to === 'approved' ? 'Aprovar' : resolving.to === 'refunded' ? 'Registrar estorno' : 'Recusar'}
          onConfirm={() => {
            actions.resolveReturn(resolving.r.id, resolving.to, note.trim())
            undoToast(`${resolving.r.code}: ${RETURN_STATUS[resolving.to].label.toLowerCase()}`)
            setResolving(null)
            setNote('')
          }}
        >
          <Field label="Nota interna" optional className="mt-3">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </Field>
        </ConfirmDialog>
      )}
    </PageLayout>
  )
}
