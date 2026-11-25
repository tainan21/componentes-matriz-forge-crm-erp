'use client'

import { ArrowRight, Check, Heart, Mail, MapPin, Minus, Phone, Plus, ShoppingCart, Star } from 'lucide-react'
import { useState } from 'react'
import { Tabs } from '@matriz/blocks'
import { Avatar, Badge, Button, SegmentedControl, Separator } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { Timeline } from '@matriz/ui'
import { Canvas, DocBlock, PreviewToolbar, SectionIntro, Tag } from '../lab/kit'
import type { LabSection } from '../lab/state'
import { brl } from '../lab/fixtures'

type Wire = 'dash' | 'ops' | 'flow' | 'split' | 'list' | 'settings' | 'detail' | 'store' | 'pos' | 'firstrun'

export const TEMPLATES: { id: string; label: string; description: string; wire: Wire; screen?: string }[] = [
  { id: 't-exec', label: 'Painel executivo', description: 'KPIs no topo, gráfico principal e coluna de apoio.', wire: 'dash', screen: 'dashboard-executivo' },
  { id: 't-ops', label: 'Painel operacional', description: 'Faixa de status e colunas por etapa.', wire: 'ops', screen: 'dashboard-operacional' },
  { id: 't-flow', label: 'Fluxo em etapas', description: 'Trilho de progresso e conteúdo focado.', wire: 'flow', screen: 'onboarding' },
  { id: 't-split', label: 'Autenticação dividida', description: 'Marca de um lado, formulário do outro.', wire: 'split', screen: 'login' },
  { id: 't-list', label: 'Lista com filtros', description: 'Shell, busca, segmentos e tabela.', wire: 'list', screen: 'workspace' },
  { id: 't-settings', label: 'Configurações em seções', description: 'Menu lateral e barra de salvar.', wire: 'settings', screen: 'configuracoes' },
  { id: 't-detail', label: 'Detalhe de registro', description: 'Cabeçalho rico, abas e linha do tempo.', wire: 'detail', screen: 'detalhe-pedido' },
  { id: 't-store', label: 'Vitrine de produtos', description: 'Grade de cartões com destaque e filtros.', wire: 'store', screen: 'vitrine' },
  { id: 't-pos', label: 'Ponto de venda', description: 'Grade de toque à esquerda, cupom fixo à direita.', wire: 'pos', screen: 'caixa' },
  { id: 't-firstrun', label: 'Painel de primeiro uso', description: 'Checklist em destaque e widgets à espera de dados.', wire: 'firstrun', screen: 'dashboard-primeiro-uso' },
]

export function ExamplesSection({ onNavigate }: { onNavigate: (s: LabSection, sub?: string) => void }) {
  const [view, setView] = useState<'exemplos' | 'templates'>('exemplos')
  return (
    <div className="flex flex-col">
      <SectionIntro
        eyebrow="Exemplos & Templates"
        title="Padrões prontos para combinar"
        description="Exemplos mostram componentes trabalhando juntos num contexto. Templates mostram a estrutura de uma tela para começar um produto novo."
        aside={<SegmentedControl label="Ver" value={view} onValueChange={setView} options={[{ value: 'exemplos', label: 'Exemplos' }, { value: 'templates', label: 'Templates', count: TEMPLATES.length }]} />}
      />
      {view === 'exemplos' ? (
        <>
          <PreviewToolbar />
          <div className="flex flex-col gap-16 px-4 py-10 md:px-10">
            <ProductCards />
            <Pricing />
            <CustomerDetail />
            <OrderSummary />
          </div>
        </>
      ) : (
        <ul className="grid gap-5 px-4 py-10 sm:grid-cols-2 md:px-10 xl:grid-cols-4">
          {TEMPLATES.map((t) => (
            <li key={t.id} className="flex flex-col gap-3">
              <WireThumb wire={t.wire} />
              <div className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display">{t.label}</span>
                  {!t.screen && <Tag>Em breve</Tag>}
                </span>
                <span className="text-sm text-muted-foreground">{t.description}</span>
              </div>
              {t.screen && (
                <Button size="sm" variant="secondary" className="self-start" iconRight={<ArrowRight aria-hidden="true" />} onClick={() => onNavigate('telas', t.screen)}>
                  Ver tela
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ---------- Examples ---------- */

function ProductCards() {
  const [fav, setFav] = useState(false)
  const [qty, setQty] = useState(0)
  return (
    <DocBlock title="Cartão de produto · três interpretações" description="Mesmo conteúdo, três prioridades: imagem, preço ou ação rápida." tag={<Tag tone="live">Interativo</Tag>}>
      <Canvas className="grid gap-4 md:grid-cols-3">
        <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-elev-1">
          <div className="relative aspect-[4/3] bg-muted">
            <img src="/matrizlib/product-coffee.png" alt="Pacote de café especial sobre mesa de madeira" className="size-full object-cover" />
            <button type="button" onClick={() => setFav((f) => !f)} aria-pressed={fav} aria-label="Favoritar" className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-card/90 backdrop-blur">
              <Heart className={cn('size-4', fav && 'fill-destructive text-destructive')} aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <span className="text-xs text-muted-foreground">Cafés</span>
            <span className="font-display">Café especial 250g</span>
            <span className="tabular font-display text-lg">{brl(39)}</span>
          </div>
        </article>
        <article className="flex flex-col justify-between gap-6 rounded-2xl border-2 border-border-strong bg-card p-5 shadow-hard">
          <div className="flex items-start justify-between gap-2">
            <Badge tone="brand" variant="solid">Mais vendido</Badge>
            <span className="flex items-center gap-1 text-sm"><Star className="size-4 fill-warning text-warning" aria-hidden="true" />4,9</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-display text-xl">Café especial 250g</span>
            <span className="text-sm text-muted-foreground">Notas de chocolate e caramelo.</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="flex flex-col">
              <span className="text-xs text-muted-foreground line-through">{brl(46)}</span>
              <span className="tabular font-display text-3xl">{brl(39)}</span>
            </span>
            <Button variant="primary" icon={<ShoppingCart aria-hidden="true" />}>Comprar</Button>
          </div>
        </article>
        <article className="flex items-center gap-4 self-start rounded-2xl border border-border bg-card p-3">
          <img src="/matrizlib/product-coffee.png" alt="" className="size-16 shrink-0 rounded-xl object-cover" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">Café especial 250g</span>
            <span className="tabular text-sm text-muted-foreground">{brl(39)}</span>
          </div>
          {qty === 0 ? (
            <Button size="icon-sm" variant="ink" aria-label="Adicionar ao pedido" onClick={() => setQty(1)}><Plus aria-hidden="true" /></Button>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-muted p-0.5">
              <Button size="icon-xs" variant="ghost" className="rounded-full" aria-label="Remover um" onClick={() => setQty((q) => q - 1)}><Minus aria-hidden="true" /></Button>
              <span className="tabular w-5 text-center text-sm font-medium" aria-live="polite">{qty}</span>
              <Button size="icon-xs" variant="ghost" className="rounded-full" aria-label="Adicionar um" onClick={() => setQty((q) => q + 1)}><Plus aria-hidden="true" /></Button>
            </span>
          )}
        </article>
      </Canvas>
    </DocBlock>
  )
}

function Pricing() {
  const [yearly, setYearly] = useState(true)
  const plans = [
    { name: 'Essencial', price: 0, desc: 'Para começar a organizar.', features: ['Pedidos e clientes', 'Catálogo até 100 itens', '1 pessoa'] },
    { name: 'Negócio', price: 79, desc: 'Para quem vende todo dia.', features: ['Tudo do Essencial', 'Estoque e financeiro', 'Até 5 pessoas', 'Loja online'], featured: true },
    { name: 'Rede', price: 189, desc: 'Para várias unidades.', features: ['Tudo do Negócio', 'Multiunidades', 'Pessoas ilimitadas', 'Suporte prioritário'] },
  ]
  return (
    <DocBlock title="Planos e preços" description="Destaque por profundidade e contorno, não por cor extra." tag={<Tag tone="live">Interativo</Tag>}>
      <Canvas className="flex flex-col gap-6">
        <SegmentedControl label="Ciclo de cobrança" size="sm" className="self-center" value={yearly ? 'ano' : 'mes'} onValueChange={(v) => setYearly(v === 'ano')} options={[{ value: 'mes', label: 'Mensal' }, { value: 'ano', label: 'Anual · 2 meses grátis' }]} />
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((p) => (
            <article key={p.name} className={cn('flex flex-col gap-5 rounded-2xl p-6', p.featured ? 'border-2 border-border-strong bg-card shadow-hard lg:-translate-y-2' : 'border border-border bg-card')}>
              <div className="flex items-center justify-between">
                <span className="font-display text-lg">{p.name}</span>
                {p.featured && <Badge tone="brand" variant="solid">Recomendado</Badge>}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="tabular font-display text-4xl">{p.price === 0 ? 'Grátis' : brl(yearly ? Math.round((p.price * 10) / 12) : p.price)}</span>
                {p.price > 0 && <span className="text-sm text-muted-foreground">/mês</span>}
              </div>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
              <Separator />
              <ul className="flex flex-col gap-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm"><Check className="size-4 text-success" aria-hidden="true" />{f}</li>
                ))}
              </ul>
              <Button variant={p.featured ? 'primary' : 'secondary'} className="mt-auto">{p.price === 0 ? 'Começar grátis' : 'Assinar'}</Button>
            </article>
          ))}
        </div>
      </Canvas>
    </DocBlock>
  )
}

function CustomerDetail() {
  const [tab, setTab] = useState<'atividade' | 'pedidos' | 'notas'>('atividade')
  return (
    <DocBlock title="Detalhe de cliente" description="Cabeçalho rico, indicadores do relacionamento e abas de contexto.">
      <Canvas className="flex flex-col gap-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name="Studio Bambu" size="lg" />
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 font-display text-2xl">Studio Bambu <Badge tone="success" dot>Recorrente</Badge></span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" />Pinheiros, SP</span>
                <span className="flex items-center gap-1"><Phone className="size-3.5" aria-hidden="true" />(11) 98765-4321</span>
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<Mail aria-hidden="true" />}>Mensagem</Button>
            <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>Novo pedido</Button>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-4">
          {[['Cliente desde', 'mar 2024'], ['Pedidos', '38'], ['Total gasto', brl(14280)], ['Última compra', 'há 2 dias']].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 bg-card p-4">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="tabular font-display text-lg">{v}</dd>
            </div>
          ))}
        </dl>
        <Tabs label="Seções do cliente" value={tab} onValueChange={setTab} items={[{ value: 'atividade', label: 'Atividade' }, { value: 'pedidos', label: 'Pedidos', count: 38 }, { value: 'notas', label: 'Notas', count: 2 }]} />
        {tab === 'atividade' && <Timeline items={[{ id: '1', title: 'Pedido #1046 entregue', time: '13 nov', tone: 'success' }, { id: '2', title: 'Pagou boleto de outubro', time: '05 nov', tone: 'info', description: brl(3420) }, { id: '3', title: 'Pediu orçamento de evento', time: '28 out', actor: 'via WhatsApp' }]} />}
        {tab === 'pedidos' && <p className="text-sm text-muted-foreground">38 pedidos · ticket médio de {brl(376)}.</p>}
        {tab === 'notas' && <p className="text-sm text-muted-foreground">{'"Prefere entrega antes das 9h." — Helena'}</p>}
      </Canvas>
    </DocBlock>
  )
}

function OrderSummary() {
  const items = [['Café especial 250g', 2, 39], ['Croissant de manteiga', 6, 9], ['Bolo de cenoura', 1, 42]] as const
  const subtotal = items.reduce((s, [, q, p]) => s + q * p, 0)
  return (
    <DocBlock title="Resumo de pedido" description="Recibo legível: itens, ajustes e total com hierarquia clara.">
      <Canvas className="flex justify-center">
        <article className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-elev-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-lg">Pedido #1049</span>
            <Badge tone="warning" dot>Pendente</Badge>
          </div>
          <ul className="flex flex-col gap-2">
            {items.map(([n, q, p]) => (
              <li key={n} className="flex justify-between gap-3 text-sm">
                <span><span className="tabular text-muted-foreground">{q}×</span> {n}</span>
                <span className="tabular">{brl(q * p)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5 border-t border-dashed border-border pt-3 text-sm">
            <span className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular">{brl(subtotal)}</span></span>
            <span className="flex justify-between text-muted-foreground"><span>Entrega</span><span className="tabular">{brl(8)}</span></span>
            <span className="flex justify-between text-success"><span>Cupom BEMVINDO</span><span className="tabular">−{brl(10)}</span></span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <span className="font-medium">Total</span>
            <span className="tabular font-display text-2xl">{brl(subtotal - 2)}</span>
          </div>
          <Button variant="primary">Confirmar pagamento</Button>
        </article>
      </Canvas>
    </DocBlock>
  )
}

/* ---------- Template wireframes ---------- */

function WireThumb({ wire }: { wire: Wire }) {
  const b = 'rounded-[3px] bg-muted-foreground/25'
  const p = 'rounded-[3px] bg-primary'
  return (
    <div className="flex aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-card p-3" aria-hidden="true">
      {wire === 'dash' && (
        <div className="flex flex-1 flex-col gap-1.5">
          <div className={cn(b, 'h-2 w-1/3')} />
          <div className="grid grid-cols-4 gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(i === 3 ? p : b, 'h-6')} />)}</div>
          <div className="grid flex-1 grid-cols-3 gap-1.5"><div className={cn(b, 'col-span-2')} /><div className={b} /></div>
          <div className="grid h-8 grid-cols-3 gap-1.5"><div className={cn(b, 'col-span-2')} /><div className={b} /></div>
        </div>
      )}
      {wire === 'ops' && (
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="grid grid-cols-4 gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(b, 'h-5')} />)}</div>
          <div className="grid flex-1 grid-cols-4 gap-1.5">{[3, 4, 2, 3].map((n, i) => <div key={i} className="flex flex-col gap-1 rounded-[3px] bg-muted p-1">{Array.from({ length: n }, (_, j) => <div key={j} className={cn(i === 2 && j === 0 ? p : 'bg-card', 'h-3 rounded-[2px]')} />)}</div>)}</div>
        </div>
      )}
      {wire === 'flow' && (
        <div className="flex flex-1 gap-2">
          <div className="flex w-1/4 flex-col gap-1.5 rounded-[3px] bg-muted p-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(i < 2 ? p : b, 'h-2 rounded-full')} />)}</div>
          <div className="flex flex-1 flex-col gap-1.5"><div className={cn(b, 'h-3 w-2/3')} /><div className="grid flex-1 grid-cols-3 gap-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={cn(i === 1 ? p : b)} />)}</div><div className={cn(p, 'ml-auto h-3 w-1/4')} /></div>
        </div>
      )}
      {wire === 'split' && (
        <div className="flex flex-1 gap-2"><div className={cn(p, 'flex-1')} /><div className="flex flex-1 flex-col justify-center gap-1.5 px-2"><div className={cn(b, 'h-3 w-1/2')} /><div className={cn(b, 'h-4')} /><div className={cn(b, 'h-4')} /><div className="h-4 rounded-[3px] bg-foreground" /></div></div>
      )}
      {wire === 'list' && (
        <div className="flex flex-1 gap-2"><div className="w-1/5 rounded-[3px] bg-muted" /><div className="flex flex-1 flex-col gap-1.5"><div className="flex justify-between"><div className={cn(b, 'h-3 w-1/3')} /><div className={cn(p, 'h-3 w-1/5')} /></div><div className={cn(b, 'h-3 w-1/2')} />{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-3 rounded-[2px] bg-muted" />)}</div></div>
      )}
      {wire === 'settings' && (
        <div className="relative flex flex-1 gap-2"><div className="flex w-1/4 flex-col gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(i === 1 ? 'bg-muted-foreground/50' : 'bg-muted', 'h-2.5 rounded-[2px]')} />)}</div><div className="flex flex-1 flex-col gap-1.5">{[0, 1, 2].map((i) => <div key={i} className={cn(b, 'h-4')} />)}</div><div className="absolute inset-x-6 bottom-0 h-4 rounded-[3px] border border-foreground bg-card" /></div>
      )}
      {wire === 'detail' && (
        <div className="flex flex-1 flex-col gap-1.5"><div className="flex items-center gap-1.5"><div className="size-6 rounded-full bg-muted-foreground/40" /><div className={cn(b, 'h-3 w-1/3')} /><div className={cn(p, 'ml-auto h-3 w-1/6')} /></div><div className="grid grid-cols-4 gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(b, 'h-5')} />)}</div><div className="flex gap-2 border-b border-border pb-1">{[0, 1, 2].map((i) => <div key={i} className={cn(i === 0 ? 'bg-foreground' : 'bg-muted-foreground/30', 'h-1.5 w-8 rounded-full')} />)}</div>{[0, 1, 2].map((i) => <div key={i} className="flex gap-1.5"><div className="size-2.5 rounded-full bg-muted-foreground/40" /><div className="h-2.5 flex-1 rounded-[2px] bg-muted" /></div>)}</div>
      )}
      {wire === 'pos' && (
        <div className="flex flex-1 gap-2"><div className="grid flex-1 grid-cols-3 gap-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={cn(i === 1 || i === 3 ? 'border border-foreground' : '', b)} />)}</div><div className="flex w-1/3 flex-col gap-1 rounded-[3px] bg-muted p-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-2 rounded-[2px] bg-card" />)}<div className="mt-auto flex gap-1">{[0, 1, 2].map((i) => <div key={i} className="h-3 flex-1 rounded-[2px] bg-card" />)}</div><div className={cn(p, 'h-4')} /></div></div>
      )}
      {wire === 'firstrun' && (
        <div className="flex flex-1 flex-col gap-1.5"><div className={cn(b, 'h-3 w-1/2')} /><div className="flex gap-2 rounded-[3px] border border-foreground p-1.5"><div className="size-8 rounded-full border-4 border-primary border-r-muted" /><div className="grid flex-1 grid-cols-2 gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={cn(i === 0 ? 'bg-success/40' : 'bg-muted', 'h-2.5 rounded-[2px]')} />)}</div></div><div className="grid grid-cols-3 gap-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-5 rounded-[3px] border border-dashed border-muted-foreground/40" />)}</div><div className="flex-1 rounded-[3px] bg-muted/60" /></div>
      )}
      {wire === 'store' && (
        <div className="flex flex-1 flex-col gap-1.5"><div className="flex gap-1">{[0, 1, 2].map((i) => <div key={i} className={cn(i === 0 ? 'bg-foreground' : 'bg-muted', 'h-2.5 w-8 rounded-full')} />)}</div><div className="grid flex-1 grid-cols-3 gap-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="flex flex-col gap-0.5"><div className={cn(i === 0 ? p : b, 'flex-1')} /><div className="h-1.5 w-2/3 rounded-full bg-muted" /></div>)}</div></div>
      )}
    </div>
  )
}
