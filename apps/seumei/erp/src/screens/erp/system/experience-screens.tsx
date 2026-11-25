'use client'

import { Check, ChefHat, CircleDashed, Compass, FlaskConical, ListPlus, Lock, PackageOpen, Sun, Sunrise, Sunset, Wallet, X, Zap } from 'lucide-react'
import { useState } from 'react'
import { dayKey, money, qty } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { ChecklistPhase } from '@/mocks/types'
import { LinkButton } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, Dialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Checkbox, Input, Progress, Textarea } from '@matriz/primitives'
import { cn, MzLink, useNow } from '@matriz/react-utils'
import { StatCard, statGridClass } from '@matriz/ui'

/* Appearance moved to ./appearance (gallery, company policy, personal look, suggestions). */
export { DesignScreen } from './appearance/appearance-screen'

/* ====================== Operations of the day ====================== */

type CheckItem = { id: string; label: string; hint: string; done: boolean; auto: boolean; href?: string; cta?: string; customId?: string }

const PHASE_LABEL: Record<ChecklistPhase, string> = { open: 'Abertura', run: 'Durante o dia', close: 'Fechamento' }

export function OperationsScreen() {
  const now = useNow()
  const state = useErp()
  const d = derive(state)
  const actions = useErpActions()
  const today = dayKey(now)
  const record = state.checklistDays?.find((x) => x.day === today)
  const manual = new Set(Object.keys(record?.checks ?? {}))
  const [editing, setEditing] = useState(false)
  const [signing, setSigning] = useState<{ phase: ChecklistPhase; pending: number } | null>(null)
  const cashOpen = state.cashSessions.some((c) => c.status === 'open')
  const closedToday = state.cashSessions.some((c) => c.status === 'closed' && c.closedAt && dayKey(c.closedAt) === today)
  const critical = d.ingredients.filter((i) => i.active && i.status === 'out')
  const low = d.ingredients.filter((i) => i.active && i.status === 'low')
  const batchesToday = state.production.filter((b) => dayKey(b.scheduledFor) === today && b.status !== 'canceled')
  const openOrders = state.orders.filter((o) => ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status) && !o.simulated)
  const deliveriesToday = state.purchases.filter((p) => (p.status === 'ordered' || p.status === 'partial') && dayKey(p.expectedAt) === today)
  const unpaid = state.orders.filter((o) => o.payment.status === 'pending' && o.status === 'completed' && !o.simulated)
  const hour = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()))
  const phase: 'open' | 'run' | 'close' = hour < 11 ? 'open' : hour < 18 ? 'run' : 'close'
  const toggle = (id: string) => actions.toggleChecklistItem(today, id)
  const custom = (phase: ChecklistPhase): CheckItem[] => (state.checklistItems ?? []).filter((c) => c.phase === phase).map((c) => ({ id: c.id, label: c.label, hint: 'Item da sua casa', done: manual.has(c.id), auto: false, customId: c.id }))
  const memberName = (id: string) => state.members.find((m) => m.id === id)?.name.split(' ')[0] ?? 'Alguém'
  const fmtHour = (iso: string) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

  const opening: CheckItem[] = [
    { id: 'cash', label: 'Abrir o caixa com o troco', hint: cashOpen ? 'Caixa aberto' : 'Nenhum turno aberto', done: cashOpen || closedToday, auto: true, href: '/erp/cash-register', cta: 'Abrir caixa' },
    { id: 'stock', label: 'Repor itens zerados', hint: critical.length ? critical.map((i) => i.name).slice(0, 3).join(', ') : 'Nada zerado', done: critical.length === 0, auto: true, href: '/erp/stock', cta: 'Ver estoque' },
    { id: 'deliveries', label: 'Conferir entregas de fornecedores', hint: deliveriesToday.length ? `${deliveriesToday.length} compra(s) chegam hoje` : 'Nenhuma entrega prevista', done: deliveriesToday.length === 0, auto: true, href: '/erp/purchases', cta: 'Receber' },
    { id: 'prod', label: 'Iniciar a produção do dia', hint: batchesToday.length ? `${batchesToday.filter((b) => b.status !== 'planned').length}/${batchesToday.length} lotes iniciados` : 'Nenhum lote planejado', done: batchesToday.length > 0 && batchesToday.every((b) => b.status !== 'planned'), auto: true, href: '/erp/production', cta: 'Bancada' },
    { id: 'clean', label: 'Higienizar bancadas e conferir validade', hint: 'Marque quando concluir', done: manual.has('clean'), auto: false },
  ]
  const running: CheckItem[] = [
    { id: 'queue', label: 'Fila da cozinha sob controle', hint: `${openOrders.length} pedido(s) em aberto`, done: openOrders.length <= 5, auto: true, href: '/erp/kitchen', cta: 'Cozinha' },
    { id: 'low', label: 'Planejar compra do que está acabando', hint: low.length ? `${low.length} abaixo do mínimo` : 'Tudo acima do mínimo', done: low.length === 0, auto: true, href: '/erp/purchases/new?sugerir=1', cta: 'Compra sugerida' },
    { id: 'lunch', label: 'Reforçar troco antes do almoço', hint: 'Suprimento, se precisar', done: manual.has('lunch'), auto: false },
  ]
  const closing: CheckItem[] = [
    { id: 'unpaid', label: 'Cobrar pedidos entregues sem pagamento', hint: unpaid.length ? `${unpaid.length} pendente(s)` : 'Nada pendente', done: unpaid.length === 0, auto: true, href: '/erp/orders', cta: 'Pedidos' },
    { id: 'loss', label: 'Registrar perdas do dia', hint: 'Sobras, vencidos e quebras', done: manual.has('loss'), auto: false, href: '/erp/stock', cta: 'Estoque' },
    { id: 'close', label: 'Fechar o caixa', hint: closedToday ? 'Fechado hoje' : cashOpen ? 'Ainda aberto' : 'Sem turno hoje', done: closedToday, auto: true, href: '/erp/cash-register', cta: 'Fechar' },
  ]
  opening.push(...custom('open'))
  running.push(...custom('run'))
  closing.push(...custom('close'))
  const all = [...opening, ...running, ...closing]
  const done = all.filter((c) => c.done).length

  const block = (phase: ChecklistPhase, icon: React.ReactNode, items: CheckItem[], current: boolean) => {
    const title = PHASE_LABEL[phase]
    const signed = record?.signOffs.find((x) => x.phase === phase)
    const pending = items.filter((c) => !c.done).length
    return (
    <Panel
      footer={
        <div className="flex flex-col gap-2">
          {editing && <AddChecklistItem phase={phase} />}
          {signed ? (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
              <span>
                Assinado por <strong className="text-foreground">{memberName(signed.by)}</strong> às {fmtHour(signed.at)}
                {signed.pending > 0 && ` com ${signed.pending} pendente(s): “${signed.note}”`}
              </span>
            </p>
          ) : (
            <Button variant={pending === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => setSigning({ phase, pending })}>
              Assinar {title.toLowerCase()}
            </Button>
          )}
        </div>
      }
      title={
        <span className="flex items-center gap-2">
          {icon}
          {title}
          {current && <Badge tone="brand">agora</Badge>}
        </span>
      }
      className={cn(current && 'border-2 border-border-strong')}
    >
      <ul className="flex flex-col gap-1">
        {items.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-accent/40">
            {c.auto ? (
              <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full', c.done ? 'bg-success text-background' : 'text-muted-foreground')} aria-label={c.done ? 'Concluído' : 'Pendente'}>
                {c.done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : <CircleDashed className="size-5" aria-hidden="true" />}
              </span>
            ) : (
              <Checkbox checked={c.done} onCheckedChange={() => toggle(c.id)} aria-label={c.label} />
            )}
            <span className="min-w-0 flex-1">
              <span className={cn('block text-sm font-medium', c.done && 'text-muted-foreground line-through')}>{c.label}</span>
              <span className="block text-xs text-muted-foreground">
                {c.hint}
                {c.auto && ' · verificado pelo sistema'}
                {!c.auto && record?.checks[c.id] && ` · ${memberName(record.checks[c.id].by)} às ${fmtHour(record.checks[c.id].at)}`}
              </span>
            </span>
            {c.href && !c.done && (
              <MzLink href={c.href} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold underline-offset-4 hover:underline">
                {c.cta}
              </MzLink>
            )}
            {editing && c.customId && (
              <Button variant="ghost" size="icon-sm" onClick={() => actions.removeChecklistItem(c.customId!)} aria-label={`Remover ${c.label}`}>
                <X aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
    )
  }

  return (
    <PageLayout>
      <PageHeader title="Operações do dia" description="O roteiro de abrir, tocar e fechar a casa. O que o sistema consegue verificar se marca sozinho." meta={<span className="text-sm text-muted-foreground">{new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date())}</span>} />
      <div className="flex flex-col gap-2 rounded-2xl bg-sunken/70 px-5 py-4">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-lg font-semibold">
            {done} de {all.length} itens
          </span>
          <span className="text-sm text-muted-foreground">{done === all.length ? 'Dia redondo.' : `${all.length - done} pendente(s)`}</span>
        </div>
        <Progress value={(done / all.length) * 100} label="Progresso do dia" />
      </div>
      <section aria-label="Pulso agora" className={statGridClass(4)}>
        <StatCard label="Pedidos em aberto" value={String(openOrders.length)} href="/erp/kitchen" icon={<ChefHat aria-hidden="true" />} />
        <StatCard label="Caixa" value={cashOpen ? 'Aberto' : 'Fechado'} href="/erp/cash-register" icon={<Wallet aria-hidden="true" />} tone={cashOpen ? 'default' : 'attention'} />
        <StatCard label="Itens zerados" value={String(critical.length)} href="/erp/stock" icon={<PackageOpen aria-hidden="true" />} tone={critical.length ? 'attention' : 'default'} footer={critical[0] ? <span>{critical[0].name}: {qty(critical[0].balance, critical[0].unit)}</span> : undefined} />
        <StatCard label="Lotes de hoje" value={`${batchesToday.filter((b) => b.status === 'done').length}/${batchesToday.length}`} href="/erp/production" icon={<Zap aria-hidden="true" />} footer={<span>concluídos</span>} />
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        {block('open', <Sunrise className="size-4" aria-hidden="true" />, opening, phase === 'open')}
        {block('run', <Sun className="size-4" aria-hidden="true" />, running, phase === 'run')}
        {block('close', <Sunset className="size-4" aria-hidden="true" />, closing, phase === 'close')}
      </div>
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" icon={<ListPlus aria-hidden="true" />} onClick={() => setEditing((v) => !v)}>
          {editing ? 'Concluir edição' : 'Personalizar itens'}
        </Button>
      </div>
      <ChecklistHistory today={today} />
      <TrainingRush />
      <p className="text-xs text-muted-foreground">Cada marcação e assinatura fica registrada com nome e horário. Itens automáticos são conferidos pelo sistema e não podem ser marcados à mão.</p>
      {signing && <SignOffDialog day={today} phase={signing.phase} pending={signing.pending} onClose={() => setSigning(null)} />}
    </PageLayout>
  )
}

function AddChecklistItem({ phase }: { phase: ChecklistPhase }) {
  const actions = useErpActions()
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        const r = actions.addChecklistItem(phase, label)
        if (!r.ok) return setError(r.error)
        setLabel('')
      }}
    >
      <div className="flex gap-2">
        <Input value={label} onChange={(e) => { setLabel(e.target.value); setError(null) }} placeholder="Novo item" aria-label={`Novo item em ${PHASE_LABEL[phase]}`} />
        <Button type="submit" variant="secondary" size="sm">
          Adicionar
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </form>
  )
}

function SignOffDialog({ day, phase, pending, onClose }: { day: string; phase: ChecklistPhase; pending: number; onClose: () => void }) {
  const actions = useErpActions()
  const { toast } = useToast()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Assinar ${PHASE_LABEL[phase].toLowerCase()}`}
      description={pending ? `Ainda há ${pending} item(ns) pendente(s). Explique o motivo para registrar.` : 'Tudo concluído. Sua assinatura fica no histórico do dia.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = actions.signOffChecklist(day, phase, pending, note)
              if (!r.ok) return setError(r.error)
              toast({ title: `${PHASE_LABEL[phase]} assinada`, tone: 'success' })
              onClose()
            }}
          >
            Assinar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && <Callout tone="danger">{error}</Callout>}
        {pending > 0 && <Textarea rows={3} value={note} onChange={(e) => { setNote(e.target.value); setError(null) }} placeholder="Ex.: entrega do fornecedor atrasou para amanhã" aria-label="Motivo dos pendentes" />}
      </div>
    </Dialog>
  )
}

function ChecklistHistory({ today }: { today: string }) {
  const state = useErp()
  const days = (state.checklistDays ?? []).filter((d) => d.day !== today && (d.signOffs.length > 0 || Object.keys(d.checks).length > 0)).slice(0, 7)
  if (days.length === 0) return null
  const name = (id: string) => state.members.find((m) => m.id === id)?.name.split(' ')[0] ?? 'Alguém'
  return (
    <Panel title="Últimos dias" description="Quem abriu e fechou a casa.">
      <ul className="divide-y divide-border">
        {days.map((d) => (
          <li key={d.day} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
            <span className="tabular w-16 font-semibold">{d.day.slice(8)}/{d.day.slice(5, 7)}</span>
            {(['open', 'close'] as const).map((p) => {
              const s = d.signOffs.find((x) => x.phase === p)
              return (
                <span key={p} className="flex items-center gap-1.5">
                  <Badge tone={s ? (s.pending ? 'warning' : 'success') : 'neutral'}>{PHASE_LABEL[p]}</Badge>
                  <span className="text-xs text-muted-foreground">{s ? `${name(s.by)}${s.pending ? ` · ${s.pending} pendente(s)` : ''}` : 'sem assinatura'}</span>
                </span>
              )
            })}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/* ====================== Training rush (used in Operations) ====================== */

function TrainingRush() {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const [count, setCount] = useState(5)
  const sellable = state.products.filter((p) => p.status === 'active' && p.variants.some((v) => v.available))
  const simulated = state.orders.filter((o) => o.simulated && ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status))
  const rush = () => {
    for (let i = 0; i < count; i++) {
      const p = sellable[(i * 7 + simulated.length) % sellable.length]
      const v = p.variants.find((x) => x.available) ?? p.variants[0]
      const order = actions.createOrder({ items: [{ productId: p.id, variantId: v.id, quantity: (i % 3) + 1, unitPriceCents: v.priceCents }], channel: i % 3 === 0 ? 'online' : 'counter', fulfillment: i % 2 ? 'pickup' : 'dine_in', method: 'pix', paid: true, customerId: null, customerName: `Treino ${i + 1}`, discountCents: 0, notes: '', simulated: true })
      if (i % 2 === 0) actions.setOrderStatus(order.id, 'preparing')
    }
    toast({ title: `${count} pedidos de treino na fila`, description: 'Aparecem hachurados e ficam fora dos números.', tone: 'success' })
  }
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <FlaskConical className="size-4" aria-hidden="true" />
          Treinar a equipe
        </span>
      }
      description="Gera um pico de pedidos de simulação para praticar cozinha, retirada e display sem sujar vendas, estoque ou financeiro."
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Pedidos
          <Input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} className="w-24" />
        </label>
        <Button variant="secondary" icon={<Zap aria-hidden="true" />} onClick={rush} disabled={sellable.length === 0}>
          Simular horário de pico
        </Button>
        <LinkButton href="/erp/kitchen" variant="ghost">
          Abrir cozinha
        </LinkButton>
        <span className="pb-2 text-sm text-muted-foreground">{simulated.length} de treino em aberto</span>
      </div>
    </Panel>
  )
}

/* ====================== Demo (read-only showroom) ====================== */

const SHOWROOM = [
  { href: '/erp/dashboard', title: 'Dashboard', text: 'Métricas que o dono escolhe acompanhar.' },
  { href: '/erp/orders/new', title: 'Balcão', text: 'Venda rápida com favoritos e atalhos.' },
  { href: '/erp/kitchen', title: 'Cozinha', text: 'Fila por etapa, com alerta de atraso.' },
  { href: '/erp/stock', title: 'Estoque', text: 'Saldo, cobertura e compra sugerida.' },
  { href: '/erp/products', title: 'Cardápio', text: 'Produtos, receitas e margem real.' },
  { href: '/erp/finance', title: 'Financeiro', text: 'Recebimentos e despesas com fonte clara.' },
]

export function DemoScreen() {
  const now = useNow()
  const state = useErp()
  const d = derive(state)
  const { snapshot, startTour } = useExperience()
  const today = dayKey(now)
  const ordersToday = state.orders.filter((o) => dayKey(o.createdAt) === today && o.status !== 'canceled' && !o.simulated)
  const revenueToday = ordersToday.reduce((a, o) => a + (d.orderTotal.get(o.id) ?? 0), 0)
  const blocked = [
    { label: 'Publicar a loja', reason: 'Publicação desligada na demonstração.' },
    { label: 'Excluir produtos ou clientes', reason: 'Ações destrutivas ficam bloqueadas.' },
    { label: 'Convidar pessoas', reason: 'Nenhum e-mail sai daqui.' },
    { label: 'Cobrar ou estornar de verdade', reason: 'Sem integração de pagamento.' },
  ]
  return (
    <PageLayout>
      <div className="bg-hatch flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-simulation/60 px-5 py-4">
        <FlaskConical className="size-5 text-simulation" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm">
          <strong className="font-semibold">Ambiente de demonstração · somente leitura.</strong> Uma operação fictícia da {snapshot.company.name} para conhecer o ERP sem medo. Nada aqui publica, cobra ou apaga.
        </p>
        <Button variant="secondary" size="sm" icon={<Compass aria-hidden="true" />} onClick={startTour}>
          Fazer o tour
        </Button>
      </div>
      <PageHeader title="Demonstração" description="Passeie pelas áreas principais. Números abaixo são do conjunto de exemplo." />
      <section aria-label="Operação de exemplo hoje" className={statGridClass(4)}>
        <StatCard label="Vendas de hoje" value={money(revenueToday)} provenance="simulation" />
        <StatCard label="Pedidos de hoje" value={String(ordersToday.length)} provenance="simulation" />
        <StatCard label="Produtos ativos" value={String(state.products.filter((p) => p.status === 'active').length)} />
        <StatCard label="Clientes" value={String(d.customers.length)} />
      </section>
      <section aria-label="Áreas para conhecer">
        <h2 className="mb-3 font-display text-lg font-semibold">Por onde começar</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWROOM.map((s, i) => (
            <li key={s.href}>
              <MzLink href={s.href} className="group flex h-full flex-col gap-1 rounded-2xl border border-border bg-card p-4 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-border-strong motion-reduce:transition-none">
                <span className="tabular text-xs font-semibold text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-semibold">{s.title}</span>
                <span className="text-sm text-muted-foreground">{s.text}</span>
              </MzLink>
            </li>
          ))}
        </ul>
      </section>
      <Panel title="Bloqueado na demonstração">
        <ul className="grid gap-3 sm:grid-cols-2">
          {blocked.map((b) => (
            <li key={b.label} className="flex items-start gap-3 rounded-xl bg-sunken/70 p-3">
              <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="block text-sm font-medium">{b.label}</span>
                <span className="block text-xs text-muted-foreground">{b.reason}</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <Callout tone="info" title="Quer praticar com pedidos?">
        Em <LinkButton href="/erp/operations" variant="link" size="sm" className="h-auto p-0">Operações do dia</LinkButton> dá para simular um horário de pico só com pedidos de treino.
      </Callout>
    </PageLayout>
  )
}
