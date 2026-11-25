'use client'

import { BookOpen, Boxes, Check, ChevronRight, CircleDashed, CreditCard, MapPin, MessageCircle, MoreHorizontal, Package, Phone, Printer, Receipt, ShoppingBag, Truck, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { DescriptionList, Tabs } from '@matriz/blocks'
import { BarChart } from '@matriz/blocks/charts'
import { Avatar, Badge, Button, Switch } from '@matriz/primitives'
import { ProgressRing } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'
import { Timeline } from '@matriz/ui'
import { brl, DAILY_ORDERS, PRODUCTS, WEEK } from '../lab/fixtures'
import { Block } from './dashboards'

/* =========================== Detalhe de pedido =========================== */

const STAGES = [
  { id: 'criado', label: 'Criado', icon: Receipt },
  { id: 'pago', label: 'Pago', icon: CreditCard },
  { id: 'preparo', label: 'Em preparo', icon: Package },
  { id: 'entregue', label: 'Entregue', icon: Truck },
] as const

const STAGE_EVENTS = [
  { title: 'Pedido criado', actor: 'via WhatsApp', time: '12:48' },
  { title: 'Pagamento confirmado', actor: 'Pix', time: '13:05' },
  { title: 'Separação iniciada', actor: 'por Marina', time: '13:20' },
  { title: 'Pedido entregue', actor: 'por Rafael', time: '14:32' },
]

const ORDER_LINES = [
  { product: PRODUCTS[0], qty: 2 },
  { product: PRODUCTS[1], qty: 6 },
  { product: PRODUCTS[2], qty: 1 },
]

export function OrderDetailScreen() {
  const [stage, setStage] = useState(1)
  const [tab, setTab] = useState<'resumo' | 'historico'>('resumo')
  const subtotal = ORDER_LINES.reduce((s, l) => s + l.qty * l.product.price, 0)
  const delivered = stage === STAGES.length - 1

  return (
    <div className="flex min-h-[680px] flex-col gap-6 p-4 @2xl:p-8">
      <nav aria-label="Trilha" className="flex items-center gap-1 text-sm text-muted-foreground">
        <span>Pedidos</span>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="text-foreground">#1049</span>
      </nav>

      <header className="flex flex-col gap-5 @3xl:flex-row @3xl:items-end @3xl:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-2 border-border-strong bg-primary text-primary-foreground shadow-hard">
            <ShoppingBag className="size-6" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-3xl">Pedido #1049</h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge tone={delivered ? 'success' : 'warning'} dot>{STAGES[stage].label}</Badge>
              <span>14 nov, 12:48</span>
              <span aria-hidden="true">·</span>
              <span>WhatsApp</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" icon={<Printer aria-hidden="true" />}>Imprimir</Button>
          <Button variant="secondary" size="sm" icon={<MessageCircle aria-hidden="true" />}>Avisar cliente</Button>
          <Button variant="primary" size="sm" disabled={delivered} onClick={() => setStage((s) => Math.min(s + 1, STAGES.length - 1))}>
            {delivered ? 'Concluído' : `Marcar como ${STAGES[stage + 1].label.toLowerCase()}`}
          </Button>
        </div>
      </header>

      <ol className="grid grid-cols-4 gap-2" aria-label="Etapas do pedido">
        {STAGES.map((s, i) => {
          const I = s.icon
          const state = i < stage ? 'done' : i === stage ? 'current' : 'next'
          return (
            <li key={s.id} aria-current={state === 'current' ? 'step' : undefined} className="flex flex-col gap-2">
              <span className={cn('h-1.5 rounded-full transition-colors duration-500', state === 'next' ? 'bg-muted' : 'bg-primary')} />
              <span className={cn('flex items-center gap-1.5 text-xs @2xl:text-sm', state === 'next' ? 'text-muted-foreground' : 'font-medium')}>
                {state === 'done' ? <Check className="size-3.5 text-success" aria-hidden="true" /> : state === 'current' ? <I className="size-3.5" aria-hidden="true" /> : <CircleDashed className="size-3.5" aria-hidden="true" />}
                <span className="truncate">{s.label}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <Tabs label="Seções do pedido" value={tab} onValueChange={setTab} items={[{ value: 'resumo', label: 'Resumo' }, { value: 'historico', label: 'Histórico', count: stage + 1 }]} />

      {tab === 'resumo' ? (
        <div className="grid gap-4 @4xl:grid-cols-[1fr_20rem]">
          <Block title="Itens" action={<Button size="icon-sm" variant="ghost" aria-label="Mais ações"><MoreHorizontal aria-hidden="true" /></Button>}>
            <ul className="flex flex-col divide-y divide-border">
              {ORDER_LINES.map(({ product, qty }) => (
                <li key={product.id} className="flex items-center gap-3 py-3 first:pt-0">
                  <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {product.image && <img src={product.image} alt="" className="size-full object-cover" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{product.name}</span>
                    <span className="text-xs text-muted-foreground">{product.note}</span>
                  </span>
                  <span className="tabular text-sm text-muted-foreground">{qty} ×</span>
                  <span className="tabular w-20 text-right text-sm font-medium">{brl(qty * product.price)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1.5 border-t border-dashed border-border pt-3 text-sm">
              <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="tabular">{brl(subtotal)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Entrega</dt><dd className="tabular">{brl(8)}</dd></div>
              <div className="flex items-baseline justify-between border-t border-border pt-2"><dt className="font-medium">Total</dt><dd className="tabular font-display text-2xl">{brl(subtotal + 8)}</dd></div>
            </dl>
          </Block>
          <div className="flex flex-col gap-4">
            <Block title="Cliente">
              <div className="flex items-center gap-3">
                <Avatar name="Studio Bambu" />
                <span className="flex flex-col">
                  <span className="text-sm font-medium">Studio Bambu</span>
                  <span className="text-xs text-muted-foreground">38 pedidos · desde 2024</span>
                </span>
              </div>
              <DescriptionList
                items={[
                  { label: 'Telefone', value: <span className="flex items-center gap-1.5"><Phone className="size-3.5" aria-hidden="true" />(11) 98765-4321</span> },
                  { label: 'Entrega', value: <span className="flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden="true" />Rua Fradique, 210</span>, hint: 'Antes das 9h' },
                ]}
              />
            </Block>
            <Block title="Pagamento">
              <DescriptionList columns={2} items={[{ label: 'Forma', value: 'Pix' }, { label: 'Status', value: stage >= 1 ? <Badge tone="success" dot>Pago</Badge> : <Badge tone="warning" dot>Aguardando</Badge> }]} />
            </Block>
          </div>
        </div>
      ) : (
        <Block title="Linha do tempo" className="max-w-2xl">
          <Timeline
            items={STAGE_EVENTS.slice(0, stage + 1)
              .map((e, i) => ({ id: String(i), title: e.title, time: e.time, actor: e.actor, tone: (i === stage ? 'info' : 'success') as 'info' | 'success' }))
              .reverse()}
          />
        </Block>
      )}
    </div>
  )
}

/* =========================== Dashboard · primeiro uso =========================== */

const SETUP = [
  { id: 'empresa', label: 'Dados da empresa', icon: Wallet },
  { id: 'catalogo', label: 'Cadastrar 3 produtos', icon: Boxes },
  { id: 'cliente', label: 'Adicionar um cliente', icon: Users },
  { id: 'pedido', label: 'Registrar a primeira venda', icon: ShoppingBag },
  { id: 'pagamento', label: 'Conectar recebimento', icon: CreditCard },
]

export function FirstRunDashboard() {
  const [done, setDone] = useState<Set<string>>(new Set(['empresa']))
  const [sample, setSample] = useState(false)
  const pct = Math.round((done.size / SETUP.length) * 100)
  const toggle = (id: string) => setDone((d) => {
    const n = new Set(d)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const kpis = [
    ['Vendas hoje', brl(1290), 'Aparece após a primeira venda'],
    ['Pedidos', '18', 'Conte pedidos de todos os canais'],
    ['Clientes', '42', 'Importe sua lista em segundos'],
  ] as const

  return (
    <div className="flex min-h-[680px] flex-col gap-6 p-4 @2xl:p-8">
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-end @2xl:justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Sexta, 14 de novembro</span>
          <h2 className="text-balance font-display text-2xl @2xl:text-3xl">Bom dia, Helena. Vamos colocar a loja no ar?</h2>
        </div>
        <Switch checked={sample} onCheckedChange={setSample} label="Ver com dados de exemplo" />
      </div>

      <section aria-labelledby="ml-setup" className="grid gap-6 rounded-2xl border-2 border-border-strong bg-card p-5 shadow-hard @3xl:grid-cols-[auto_1fr] @3xl:p-6">
        <div className="flex items-center gap-4 @3xl:flex-col @3xl:items-start">
          <ProgressRing value={pct} size={96} stroke={9} label="Configuração">
            <span className="tabular font-display text-xl">{pct}%</span>
          </ProgressRing>
          <div className="flex flex-col gap-1">
            <h3 id="ml-setup" className="font-display text-lg">Primeiros passos</h3>
            <p className="text-sm text-muted-foreground">{done.size} de {SETUP.length} concluídos</p>
          </div>
        </div>
        <ul className="grid gap-2 @2xl:grid-cols-2">
          {SETUP.map(({ id, label, icon: I }) => {
            const ok = done.has(id)
            return (
              <li key={id}>
                <button type="button" aria-pressed={ok} onClick={() => toggle(id)} className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm transition-colors', ok ? 'border-success/30 bg-success/8' : 'border-border hover:bg-accent')}>
                  <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', ok ? 'bg-success text-background' : 'bg-muted')}>
                    {ok ? <Check className="size-4" aria-hidden="true" /> : <I className="size-4" aria-hidden="true" />}
                  </span>
                  <span className={cn('flex-1', ok && 'text-muted-foreground line-through')}>{label}</span>
                  {!ok && <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="grid gap-3 @md:grid-cols-3">
        {kpis.map(([label, value, hint]) => (
          <div key={label} className={cn('flex flex-col gap-2 rounded-2xl border bg-card p-4', sample ? 'border-border' : 'border-dashed border-border')}>
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className={cn('tabular font-display text-2xl', !sample && 'text-muted-foreground/50')}>{sample ? value : '—'}</span>
            {!sample && <span className="text-xs text-muted-foreground">{hint}</span>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 @4xl:grid-cols-3">
        <Block title="Vendas da semana" className="@4xl:col-span-2">
          <div className="relative">
            <div className={cn('transition-opacity duration-500', !sample && 'opacity-25 grayscale')} aria-hidden={!sample}>
              <BarChart labels={WEEK} series={[{ id: 'v', label: 'Pedidos', values: sample ? DAILY_ORDERS : DAILY_ORDERS.map(() => 30) }]} ariaLabel="Pedidos por dia" height={200} />
            </div>
            {!sample && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
                <p className="max-w-xs text-sm text-muted-foreground">O gráfico aparece quando você registrar a primeira venda.</p>
                <Button size="sm" variant="primary" onClick={() => setSample(true)}>Ver um exemplo</Button>
              </div>
            )}
          </div>
        </Block>
        <Block title="Aprenda em 2 minutos">
          <ul className="flex flex-col gap-2">
            {['Como montar o catálogo', 'Receber por Pix sem taxa', 'Convidar sua equipe'].map((t) => (
              <li key={t}>
                <a href="#telas.dashboard-primeiro-uso" className="flex items-center gap-3 rounded-xl p-2 text-sm transition-colors hover:bg-accent">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted"><BookOpen className="size-4" aria-hidden="true" /></span>
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </Block>
      </div>
    </div>
  )
}
