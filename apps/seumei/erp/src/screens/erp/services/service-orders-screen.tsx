'use client'

import { ArrowRight, Clock, MessageCircle, Plus, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, PageLayout, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const STAGES = [
  { id: 'received', label: 'Recebido', tone: 'bg-muted-foreground' },
  { id: 'diagnosis', label: 'Diagnóstico', tone: 'bg-chart-3' },
  { id: 'approval', label: 'Aguardando aprovação', tone: 'bg-warning' },
  { id: 'working', label: 'Em execução', tone: 'bg-primary' },
  { id: 'ready', label: 'Pronto para retirar', tone: 'bg-success' },
] as const
type Stage = (typeof STAGES)[number]['id'] | 'delivered'

interface Item { desc: string; qty: number; price: number; kind: 'peça' | 'serviço' }
interface Order {
  id: number; customer: string; phone: string; device: string; issue: string
  stage: Stage; createdAt: number; due: number; items: Item[]; warrantyDays: number
}

const DAY = 86_400_000
const now = Date.now()
const SEED: Order[] = [
  { id: 1042, customer: 'Ana Souza', phone: '11988887777', device: 'iPhone 13', issue: 'Tela trincada, touch falhando', stage: 'approval', createdAt: now - 2 * DAY, due: now + DAY, warrantyDays: 90, items: [{ desc: 'Tela OLED', qty: 1, price: 780, kind: 'peça' }, { desc: 'Mão de obra', qty: 1, price: 150, kind: 'serviço' }] },
  { id: 1043, customer: 'Carlos Lima', phone: '11977776666', device: 'Notebook Dell G15', issue: 'Superaquecendo', stage: 'working', createdAt: now - 3 * DAY, due: now - 3_600_000, warrantyDays: 30, items: [{ desc: 'Limpeza + pasta térmica', qty: 1, price: 220, kind: 'serviço' }] },
  { id: 1044, customer: 'Mariana Reis', phone: '11966665555', device: 'Air Fryer Mondial', issue: 'Não liga', stage: 'received', createdAt: now - 3_600_000, due: now + 3 * DAY, warrantyDays: 30, items: [] },
  { id: 1045, customer: 'João Pedro', phone: '11955554444', device: 'PS5', issue: 'HDMI sem imagem', stage: 'diagnosis', createdAt: now - DAY, due: now + 2 * DAY, warrantyDays: 90, items: [] },
  { id: 1046, customer: 'Beatriz Alves', phone: '11944443333', device: 'Galaxy S22', issue: 'Bateria estufada', stage: 'ready', createdAt: now - 4 * DAY, due: now, warrantyDays: 90, items: [{ desc: 'Bateria', qty: 1, price: 260, kind: 'peça' }, { desc: 'Mão de obra', qty: 1, price: 90, kind: 'serviço' }] },
]

const total = (o: Order) => o.items.reduce((t, i) => t + i.qty * i.price, 0)
const nextStage = (s: Stage): Stage => {
  const i = STAGES.findIndex((x) => x.id === s)
  return i === -1 || i === STAGES.length - 1 ? 'delivered' : STAGES[i + 1].id
}
const relative = (t: number) => {
  const h = Math.round((t - Date.now()) / 3_600_000)
  if (h < 0) return { text: `atrasada ${Math.abs(h) < 24 ? `${Math.abs(h)}h` : `${Math.round(-h / 24)}d`}`, late: true }
  return { text: h < 24 ? `em ${h}h` : `em ${Math.round(h / 24)}d`, late: false }
}

export function ServiceOrdersScreen() {
  const { toast } = useToast()
  const [orders, setOrders] = useState(SEED)
  const [openId, setOpenId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [dragId, setDragId] = useState<number | null>(null)
  const open = orders.find((o) => o.id === openId) ?? null
  const update = (id: number, patch: Partial<Order>) => setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)))

  const advance = (o: Order) => {
    const s = nextStage(o.stage)
    update(o.id, { stage: s })
    toast({ title: `OS #${o.id} → ${s === 'delivered' ? 'Entregue' : STAGES.find((x) => x.id === s)?.label}`, tone: 'success' })
  }

  const whatsapp = (o: Order) => {
    const msg = o.stage === 'approval'
      ? `Olá ${o.customer.split(' ')[0]}! O orçamento da OS #${o.id} (${o.device}) ficou em ${brl.format(total(o))}. Podemos seguir?`
      : `Olá ${o.customer.split(' ')[0]}! Seu ${o.device} (OS #${o.id}) está pronto para retirada.`
    return `https://wa.me/55${o.phone}?text=${encodeURIComponent(msg)}`
  }

  const active = orders.filter((o) => o.stage !== 'delivered')
  const open$ = active.reduce((t, o) => t + total(o), 0)
  const late = active.filter((o) => o.due < Date.now()).length

  return (
    <PageLayout width="full">
      <PageHeader
        title="Ordens de serviço"
        description="Do balcão à entrega: recebimento, diagnóstico, orçamento aprovado pelo WhatsApp, execução e garantia."
        leading={<span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Wrench className="size-5" aria-hidden="true" /></span>}
        meta={<span className="text-sm text-muted-foreground">{active.length} abertas · {brl.format(open$)} em andamento{late ? <span className="text-destructive"> · {late} atrasada{late > 1 ? 's' : ''}</span> : null}</span>}
        actions={<Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden="true" /> Nova OS</Button>}
      />

      <div className="flex min-h-[60vh] gap-4 overflow-x-auto pb-4">
        {STAGES.map((st) => {
          const list = orders.filter((o) => o.stage === st.id)
          return (
            <section
              key={st.id}
              aria-label={st.label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (dragId !== null) update(dragId, { stage: st.id }); setDragId(null) }}
              className={cn('flex w-72 shrink-0 flex-col gap-3 rounded-2xl bg-muted/40 p-3 transition', dragId !== null && 'ring-1 ring-dashed ring-border')}
            >
              <header className="flex items-center justify-between px-1">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground"><span className={cn('size-2 rounded-full', st.tone)} />{st.label}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{list.length}</span>
              </header>
              {list.map((o) => {
                const r = relative(o.due)
                return (
                  <article
                    key={o.id}
                    draggable
                    onDragStart={() => setDragId(o.id)}
                    onDragEnd={() => setDragId(null)}
                    className={cn('group flex cursor-grab flex-col gap-3 rounded-xl border border-border bg-card p-3.5 shadow-sm transition hover:border-primary/40 active:cursor-grabbing', dragId === o.id && 'opacity-50')}
                  >
                    <button type="button" onClick={() => setOpenId(o.id)} className="flex flex-col gap-1 text-left">
                      <span className="flex items-center justify-between font-mono text-xs text-muted-foreground">#{o.id}<span className={cn('inline-flex items-center gap-1 font-sans', r.late && 'text-destructive')}><Clock className="size-3" aria-hidden="true" />{r.text}</span></span>
                      <span className="text-sm font-semibold text-foreground">{o.device}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{o.issue}</span>
                    </button>
                    <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                      <span className="text-muted-foreground">{o.customer}</span>
                      <span className="font-medium tabular-nums text-foreground">{total(o) ? brl.format(total(o)) : 'sem orçamento'}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => advance(o)}>
                        {st.id === 'ready' ? 'Entregar' : 'Avançar'} <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Button>
                      {(st.id === 'approval' || st.id === 'ready') ? (
                        <a href={whatsapp(o)} target="_blank" rel="noreferrer" aria-label={`Avisar ${o.customer} no WhatsApp`} className="inline-flex size-8 items-center justify-center rounded-lg bg-success/15 text-success hover:bg-success/25">
                          <MessageCircle className="size-4" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </article>
                )
              })}
              {list.length === 0 ? <p className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">Arraste uma OS para cá</p> : null}
            </section>
          )
        })}
      </div>

      {open ? <OrderDrawer order={open} onClose={() => setOpenId(null)} onChange={(p) => update(open.id, p)} /> : null}
      {creating ? (
        <NewOrderDialog
          nextId={Math.max(...orders.map((o) => o.id)) + 1}
          onClose={() => setCreating(false)}
          onCreate={(o) => { setOrders((os) => [o, ...os]); setCreating(false); toast({ title: `OS #${o.id} aberta`, tone: 'success' }) }}
        />
      ) : null}
    </PageLayout>
  )
}

function OrderDrawer({ order, onClose, onChange }: { order: Order; onClose: () => void; onChange: (p: Partial<Order>) => void }) {
  const [desc, setDesc] = useState('')
  const [price, setPrice] = useState('')
  const [kind, setKind] = useState<Item['kind']>('peça')
  const add = () => {
    const p = Number(price.replace(',', '.'))
    if (!desc.trim() || !(p > 0)) return
    onChange({ items: [...order.items, { desc: desc.trim(), qty: 1, price: p, kind }] })
    setDesc('')
    setPrice('')
  }
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/60 backdrop-blur-sm" onClick={onClose} role="presentation">
      <aside role="dialog" aria-modal="true" aria-labelledby="os-title" onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto border-l border-border bg-card p-6 shadow-2xl animate-in slide-in-from-right">
        <header className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs text-muted-foreground">OS #{order.id}</p>
            <h2 id="os-title" className="text-xl font-semibold text-foreground">{order.device}</h2>
            <p className="text-sm text-muted-foreground">{order.customer} · {order.issue}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fechar"><X className="size-4" aria-hidden="true" /></Button>
        </header>
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium text-foreground">Orçamento</h3>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {order.items.map((it, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2"><Badge tone="neutral">{it.kind}</Badge>{it.desc}</span>
                <span className="flex items-center gap-2 tabular-nums">{brl.format(it.price * it.qty)}
                  <button type="button" aria-label={`Remover ${it.desc}`} onClick={() => onChange({ items: order.items.filter((_, j) => j !== i) })} className="text-muted-foreground hover:text-destructive"><X className="size-3.5" aria-hidden="true" /></button>
                </span>
              </li>
            ))}
            <li className="flex justify-between px-3 py-2.5 text-sm font-semibold"><span>Total</span><span className="tabular-nums">{brl.format(total(order))}</span></li>
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <select value={kind} onChange={(e) => setKind(e.target.value as Item['kind'])} aria-label="Tipo" className="h-9 rounded-lg border border-input bg-background px-2 text-sm">
                <option value="peça">Peça</option><option value="serviço">Serviço</option>
              </select>
              <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição" aria-label="Descrição" />
            </div>
            <div className="flex gap-2">
              <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Valor" aria-label="Valor" inputMode="decimal" />
              <Button type="submit" variant="secondary">Adicionar</Button>
            </div>
          </form>
        </section>
        <Field label="Garantia (dias)">
          <Input value={order.warrantyDays} onChange={(e) => onChange({ warrantyDays: Math.max(0, Number(e.target.value) || 0) })} inputMode="numeric" />
        </Field>
        <Button variant="secondary" onClick={() => window.print()}>Imprimir comprovante</Button>
      </aside>
    </div>
  )
}

function NewOrderDialog({ nextId, onClose, onCreate }: { nextId: number; onClose: () => void; onCreate: (o: Order) => void }) {
  const [f, setF] = useState({ customer: '', phone: '', device: '', issue: '', days: '3' })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 p-4 backdrop-blur-sm" onClick={onClose} role="presentation">
      <form
        role="dialog" aria-modal="true" aria-labelledby="new-os"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          if (!f.customer.trim() || !f.device.trim()) return
          onCreate({ id: nextId, customer: f.customer.trim(), phone: f.phone.replace(/\D/g, ''), device: f.device.trim(), issue: f.issue.trim(), stage: 'received', createdAt: Date.now(), due: Date.now() + (Number(f.days) || 3) * DAY, items: [], warrantyDays: 90 })
        }}
        className="flex w-full max-w-lg flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95"
      >
        <h2 id="new-os" className="text-lg font-semibold text-foreground">Nova OS #{nextId}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cliente" required><Input value={f.customer} onChange={set('customer')} autoFocus /></Field>
          <Field label="WhatsApp"><Input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="11 99999-9999" /></Field>
        </div>
        <Field label="Aparelho / item" required><Input value={f.device} onChange={set('device')} placeholder="iPhone 12, geladeira Brastemp…" /></Field>
        <Field label="Defeito relatado"><Input value={f.issue} onChange={set('issue')} /></Field>
        <Field label="Prazo (dias)"><Input value={f.days} onChange={set('days')} inputMode="numeric" /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary">Abrir OS</Button>
        </div>
      </form>
    </div>
  )
}
