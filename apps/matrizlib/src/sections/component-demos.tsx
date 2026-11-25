'use client'

import { Archive, ArrowRight, Bell, Boxes, ChevronDown, Copy, Download, Filter, Inbox, Pencil, Plus, Receipt, Settings2, Share2, Trash2, TrendingUp, Truck, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Breadcrumbs, Callout, ConfirmDialog, DataTable, Dialog, Drawer, Menu, Panel, Stepper, Tabs, useToast, type DataColumn } from '@matriz/blocks'
import { AreaChart, BarChart, ChartLegend, DonutChart, Heatmap, RankedBars, Sparkline } from '@matriz/blocks/charts'
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  ChoiceCards,
  CurrencyInput,
  Field,
  Input,
  Kbd,
  Progress,
  QuantityStepper,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  Slider,
  Spinner,
  Surface,
  Switch,
  Textarea,
  type ButtonVariant,
} from '@matriz/primitives'
import { ProgressRing } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'
import { DataList, EmptyState, ProvenanceBadge, ShortcutList, StatCard, StatusBadge, StockMeter, SystemState, Timeline, TrendDelta, statGridClass } from '@matriz/ui'
import type { Provenance, Tone } from '@matriz/tokens'
import { Canvas, DocBlock, Specimen, Tag } from '../lab/kit'
import { brl, brlCompact, CHANNELS, DAILY_ORDERS, HEAT_ROWS, HEAT_VALUES, MONTHS, RECORDS, REVENUE, REVENUE_PREV, STATUS_META, TEAM, TOP_ITEMS, WEEK, type DemoRecord } from '../lab/fixtures'

const TONES: Tone[] = ['neutral', 'brand', 'success', 'warning', 'danger', 'info', 'simulation']

/* =========================== Ações =========================== */

const VARIANTS: { v: ButtonVariant; intent: string }[] = [
  { v: 'primary', intent: 'Ação principal' },
  { v: 'ink', intent: 'Secundária forte' },
  { v: 'secondary', intent: 'Ação do dia a dia' },
  { v: 'outline', intent: 'Alternativa leve' },
  { v: 'ghost', intent: 'Barras e linhas' },
  { v: 'subtle', intent: 'Discreta' },
  { v: 'danger', intent: 'Destrutiva' },
  { v: 'danger-ghost', intent: 'Destrutiva leve' },
  { v: 'link', intent: 'Navegação' },
]

export function ActionsDemos() {
  const [loading, setLoading] = useState(false)
  return (
    <>
      <DocBlock id="ml-c-botoes" title="Botões · variantes" description="Uma ação principal por vista. As demais descem na hierarquia visual." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas>
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {VARIANTS.map(({ v, intent }) => (
              <Specimen key={v} label={`${v} · ${intent}`}>
                <Button variant={v}>{v === 'link' ? 'Ver detalhes' : 'Salvar pedido'}</Button>
              </Specimen>
            ))}
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-botoes-tamanhos" title="Botões · tamanhos e estados" description="Do compacto de tabela ao destaque de landing. Carregando e desabilitado mantêm a largura.">
        <Canvas className="flex flex-col gap-6">
          <Specimen label="xs · sm · md · lg">
            {(['xs', 'sm', 'md', 'lg'] as const).map((s) => (
              <Button key={s} size={s} variant="primary">
                Criar
              </Button>
            ))}
          </Specimen>
          <Specimen label="Com ícone · só ícone">
            <Button icon={<Plus aria-hidden="true" />} variant="ink">Novo produto</Button>
            <Button iconRight={<ArrowRight aria-hidden="true" />}>Continuar</Button>
            <Button size="icon" variant="secondary" aria-label="Editar"><Pencil aria-hidden="true" /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Compartilhar"><Share2 aria-hidden="true" /></Button>
            <Button size="icon-xs" variant="danger-ghost" aria-label="Excluir"><Trash2 aria-hidden="true" /></Button>
          </Specimen>
          <Specimen label="Estados">
            <Button variant="primary" loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1600) }}>
              {loading ? 'Salvando' : 'Clique para carregar'}
            </Button>
            <Button disabled>Desabilitado</Button>
            <Button variant="outline" aria-pressed="true" className="bg-accent">Selecionado</Button>
          </Specimen>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-grupos" title="Grupos de ação" description="Três interpretações para a mesma barra de ações: compacta, dividida e flutuante.">
        <Canvas className="grid gap-6 lg:grid-cols-3">
          <Specimen label="Agrupado">
            <div className="inline-flex divide-x divide-border overflow-hidden rounded-xl border border-input bg-card shadow-elev-1">
              {[Copy, Download, Archive].map((I, i) => (
                <button key={i} type="button" className="flex size-9 items-center justify-center hover:bg-accent" aria-label={['Duplicar', 'Baixar', 'Arquivar'][i]}>
                  <I className="size-4" aria-hidden="true" />
                </button>
              ))}
            </div>
          </Specimen>
          <Specimen label="Dividido com menu">
            <div className="inline-flex">
              <Button variant="primary" className="rounded-r-none">Emitir nota</Button>
              <Menu
                label="Mais opções de emissão"
                items={[{ label: 'Emitir e enviar', icon: <Share2 aria-hidden="true" /> }, { label: 'Salvar rascunho', icon: <Archive aria-hidden="true" /> }, { type: 'separator' }, { label: 'Cancelar emissão', tone: 'danger', icon: <Trash2 aria-hidden="true" /> }]}
                trigger={(p) => (
                  <Button onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" aria-controls={p['aria-controls']} variant="primary" size="icon" className="-ml-0.5 rounded-l-none" aria-label="Mais opções">
                    <ChevronDown aria-hidden="true" />
                  </Button>
                )}
              />
            </div>
          </Specimen>
          <Specimen label="Barra flutuante">
            <div className="flex items-center gap-1 rounded-full border border-border bg-popover p-1 pl-4 shadow-elev-3">
              <span className="whitespace-nowrap pr-2 text-sm font-medium">3 selecionados</span>
              <Button size="sm" variant="ghost">Exportar</Button>
              <Button size="sm" variant="ink" className="rounded-full">Arquivar</Button>
            </div>
          </Specimen>
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Formulários =========================== */

export function FormDemos() {
  const [q, setQ] = useState('')
  const [price, setPrice] = useState<number | null>(4990)
  const [agree, setAgree] = useState(true)
  const [some, setSome] = useState(false)
  const [sw, setSw] = useState(true)
  const [sw2, setSw2] = useState(false)
  const [discount, setDiscount] = useState(15)
  const [qty, setQty] = useState(2)
  const [period, setPeriod] = useState<'dia' | 'semana' | 'mes'>('semana')
  const [plan, setPlan] = useState<'pix' | 'cartao' | 'boleto'>('pix')

  return (
    <>
      <DocBlock id="ml-c-campos" title="Campos de texto" description="Rótulo sempre visível, dica e erro abaixo do campo. Prefixo e sufixo para unidades." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Nome da empresa" hint="Aparece nas notas e recibos." required>
            <Input placeholder="Ex.: Café Aurora" />
          </Field>
          <Field label="E-mail" error="Use um e-mail válido, como nome@empresa.com.">
            <Input defaultValue="helena@" aria-invalid="true" />
          </Field>
          <Field label="Preço de venda">
            <CurrencyInput valueCents={price} onValueChange={setPrice} />
          </Field>
          <Field label="Peso" optional>
            <Input suffix="kg" inputMode="decimal" defaultValue="1,25" />
          </Field>
          <Field label="Categoria">
            <Select placeholder="Escolha" options={[{ value: 'a', label: 'Bebidas' }, { value: 'b', label: 'Padaria' }, { value: 'c', label: 'Mercearia' }]} />
          </Field>
          <Field label="Buscar">
            <SearchInput value={q} onValueChange={setQ} placeholder="Clientes, pedidos…" shortcut="/" />
          </Field>
          <Field label="Observações" className="md:col-span-2 xl:col-span-3">
            <Textarea rows={3} placeholder="Instruções para a equipe de entrega" />
          </Field>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-selecao" title="Seleção" description="Do binário ao múltiplo: caixa, interruptor, segmentos e cartões de escolha.">
        <Canvas className="grid gap-8 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Checkbox checked={agree} onCheckedChange={setAgree} label="Enviar recibo por e-mail" description="O cliente recebe uma cópia ao concluir." />
            <Checkbox checked={some} indeterminate={!some} onCheckedChange={setSome} label="Selecionar todos os itens" />
            <Switch checked={sw} onCheckedChange={setSw} label="Vender sem estoque" description="Permite pedido mesmo com saldo zerado." />
            <Switch checked={sw2} onCheckedChange={setSw2} label="Modo compacto" size="sm" />
          </div>
          <div className="flex flex-col gap-5">
            <Specimen label="Segmentos">
              <SegmentedControl label="Período" value={period} onValueChange={setPeriod} options={[{ value: 'dia', label: 'Hoje' }, { value: 'semana', label: 'Semana', count: 7 }, { value: 'mes', label: 'Mês' }]} />
            </Specimen>
            <Slider label="Desconto máximo" value={discount} min={0} max={50} onValueChange={setDiscount} display={`${discount}%`} hint="Acima disso o pedido pede aprovação." />
            <Specimen label="Quantidade">
              <QuantityStepper value={qty} onValueChange={setQty} min={1} max={20} label="Quantidade" />
            </Specimen>
          </div>
          <ChoiceCards
            className="lg:col-span-2"
            legend="Forma de pagamento"
            columns={3}
            value={plan}
            onValueChange={setPlan}
            options={[
              { value: 'pix', label: 'Pix', description: 'Na hora, sem taxa.', icon: <Wallet aria-hidden="true" />, badge: <Badge tone="success">Recomendado</Badge> },
              { value: 'cartao', label: 'Cartão', description: 'Crédito em até 12x.', icon: <Receipt aria-hidden="true" /> },
              { value: 'boleto', label: 'Boleto', description: 'Compensa em 2 dias úteis.', icon: <Inbox aria-hidden="true" /> },
            ]}
          />
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Feedback =========================== */

export function FeedbackDemos() {
  const { toast } = useToast()
  const PROV: Provenance[] = ['confirmed', 'simulation', 'estimate', 'forecast', 'pending', 'unavailable']
  return (
    <>
      <DocBlock id="ml-c-selos" title="Selos e status" description="Tom semântico em três pesos. Cor nunca aparece sozinha: sempre com texto ou ícone.">
        <Canvas className="flex flex-col gap-5">
          {(['soft', 'solid', 'outline'] as const).map((variant) => (
            <Specimen key={variant} label={variant}>
              {TONES.map((t) => (
                <Badge key={t} tone={t} variant={variant} dot={variant !== 'solid'}>{t}</Badge>
              ))}
            </Specimen>
          ))}
          <Specimen label="Status ao vivo">
            <StatusBadge tone="success" pulse>Online</StatusBadge>
            <StatusBadge tone="warning">Aguardando</StatusBadge>
            <StatusBadge tone="danger" pulse>Falha na sincronização</StatusBadge>
            <StatusBadge tone="info">Em rota</StatusBadge>
          </Specimen>
          <Specimen label="Procedência do dado">
            {PROV.map((p) => (
              <ProvenanceBadge key={p} kind={p} />
            ))}
          </Specimen>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-avisos" title="Avisos e notificações" description="Avisos fixos explicam contexto; toasts confirmam uma ação que acabou de acontecer." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="grid gap-3 lg:grid-cols-2">
          <Callout tone="info" title="Sincronização agendada">A loja online será atualizada às 22h.</Callout>
          <Callout tone="warning" title="Estoque baixo em 4 itens" action={<Button size="xs" variant="secondary">Ver itens</Button>}>Reponha antes do fim de semana.</Callout>
          <Callout tone="danger" title="Certificado digital vence em 3 dias">Sem ele, a emissão de notas é bloqueada.</Callout>
          <Callout tone="simulation" title="Modo demonstração">Pedidos criados aqui não geram cobrança.</Callout>
          <div className="flex flex-wrap gap-2 lg:col-span-2">
            <Button size="sm" variant="secondary" onClick={() => toast({ title: 'Pedido #1049 salvo', tone: 'success', action: { label: 'Desfazer', onClick: () => toast({ title: 'Alteração desfeita', tone: 'info' }) } })}>Toast de sucesso</Button>
            <Button size="sm" variant="secondary" onClick={() => toast({ title: 'Não foi possível enviar', description: 'Verifique a conexão e tente de novo.', tone: 'error' })}>Toast de erro</Button>
            <Button size="sm" variant="secondary" onClick={() => toast({ title: 'Exportação iniciada', description: 'Avisaremos quando o arquivo estiver pronto.', tone: 'info' })}>Toast informativo</Button>
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-progresso" title="Progresso e carregamento" description="Barra para metas, anel para conclusão, esqueleto para estrutura conhecida.">
        <Canvas className="grid gap-6 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            {(['brand', 'success', 'warning', 'danger'] as Tone[]).map((t, i) => (
              <Progress key={t} tone={t} value={[72, 100, 45, 18][i]} label={`Progresso ${t}`} size={i % 2 ? 'sm' : 'md'} />
            ))}
          </div>
          <div className="flex items-center justify-center gap-6">
            <ProgressRing value={68} size={96} label="Configuração concluída">
              <span className="tabular font-display text-xl">68%</span>
            </ProgressRing>
            <Spinner />
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-busy="true" aria-label="Carregando cartão">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-2.5 w-1/3" />
              </div>
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Dados =========================== */

export function DataDemos() {
  return (
    <>
      <DocBlock id="ml-c-indicadores" title="Indicadores · interpretações" description="O mesmo KPI em cinco leituras: padrão, destaque, atenção, faixa compacta e anel de meta.">
        <Canvas className="flex flex-col gap-4">
          <div className={statGridClass(3)}>
            <StatCard label="Receita do mês" value={brl(16900)} delta={12.4} provenance="confirmed" icon={<TrendingUp aria-hidden="true" />} visual={<Sparkline values={REVENUE} ariaLabel="Tendência da receita" />} />
            <StatCard tone="ink" label="Lucro estimado" value={brl(8500)} delta={6.1} provenance="estimate" icon={<Wallet aria-hidden="true" />} />
            <StatCard tone="attention" label="A receber vencido" value={brl(2380)} delta={18} invertDelta icon={<Receipt aria-hidden="true" />} footer="3 clientes" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex divide-x divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {[
                ['Pedidos', '412', 8.2],
                ['Ticket médio', brl(41), -2.1],
                ['Clientes novos', '38', 14],
              ].map(([l, v, d]) => (
                <div key={l as string} className="flex min-w-0 flex-1 flex-col gap-1 p-4">
                  <span className="truncate text-xs text-muted-foreground">{l}</span>
                  <span className="tabular font-display text-xl">{v}</span>
                  <TrendDelta value={d as number} />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-5 rounded-2xl border border-border bg-card p-4">
              <ProgressRing value={82} size={88} stroke={9} label="Meta mensal">
                <span className="tabular font-display text-lg">82%</span>
              </ProgressRing>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Meta mensal</span>
                <span className="tabular font-display text-xl">{brl(16900)} <span className="text-sm text-muted-foreground">de {brl(20600)}</span></span>
                <span className="text-xs text-muted-foreground">Faltam 16 dias</span>
              </div>
            </div>
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-tabela" title="Tabela de dados" description="Ordenação, seleção em lote e leitura em cartões no celular." tag={<Tag tone="live">Interativo</Tag>}>
        <DemoTable />
      </DocBlock>

      <DocBlock id="ml-c-listas" title="Listas, linha do tempo e medidores" description="Leituras compactas para painéis laterais e detalhes.">
        <Canvas className="grid gap-6 lg:grid-cols-3">
          <DataList
            items={TOP_ITEMS.slice(0, 4).map((t) => ({ id: t.id, label: t.label, meta: t.sublabel, value: brl(t.value), leading: <span className="flex size-8 items-center justify-center rounded-lg bg-muted"><Boxes className="size-4" aria-hidden="true" /></span> }))}
          />
          <Timeline
            items={[
              { id: '1', title: 'Pedido entregue', time: '14:32', tone: 'success', actor: 'por Rafael', icon: <Truck aria-hidden="true" /> },
              { id: '2', title: 'Pagamento confirmado', time: '13:05', tone: 'info', description: 'Pix de R$ 1.290 recebido.' },
              { id: '3', title: 'Pedido criado', time: '12:48', tone: 'neutral', actor: 'via WhatsApp' },
            ]}
          />
          <div className="flex flex-col gap-5">
            {[
              ['Farinha 5kg', 42, 20, 80],
              ['Fermento', 6, 10, 40],
              ['Embalagem P', 0, 50, 200],
            ].map(([l, v, mi, ma]) => (
              <div key={l as string} className="flex flex-col gap-2">
                <span className="flex justify-between text-sm"><span>{l}</span><span className="tabular text-muted-foreground">{v} un</span></span>
                <StockMeter value={v as number} min={mi as number} max={ma as number} label={`Estoque de ${l}`} />
              </div>
            ))}
          </div>
        </Canvas>
      </DocBlock>
    </>
  )
}

function DemoTable() {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const columns: DataColumn<DemoRecord>[] = [
    { id: 'code', header: 'Pedido', cell: (r) => <span className="font-medium">{r.code}</span>, sortValue: (r) => r.code },
    { id: 'customer', header: 'Cliente', cell: (r) => <span className="flex items-center gap-2"><Avatar name={r.customer} size="xs" />{r.customer}</span>, sortValue: (r) => r.customer },
    { id: 'channel', header: 'Canal', cell: (r) => r.channel, hideBelow: 'lg' },
    { id: 'status', header: 'Status', cell: (r) => <Badge tone={STATUS_META[r.status].tone} dot>{STATUS_META[r.status].label}</Badge> },
    { id: 'total', header: 'Total', align: 'right', cell: (r) => <span className="tabular">{brl(r.total)}</span>, sortValue: (r) => r.total },
  ]
  return (
    <Canvas padded={false} className="@container">
      <DataTable rows={RECORDS} columns={columns} getRowId={(r) => r.id} caption="Pedidos recentes" selectable selected={selected} onSelectedChange={setSelected} defaultSort={{ id: 'total', dir: 'desc' }} pageSize={6} />
    </Canvas>
  )
}

/* =========================== Gráficos =========================== */

export function ChartDemos() {
  const [stacked, setStacked] = useState(false)
  return (
    <>
      <DocBlock id="ml-c-graficos-tempo" title="Séries no tempo" description="Linha tracejada sempre indica período anterior, previsão ou estimativa.">
        <Canvas className="grid gap-6 xl:grid-cols-2">
          <div className="flex flex-col gap-3">
            <ChartLegend items={[{ label: 'Este ano', color: 'var(--chart-1)' }, { label: 'Ano anterior', color: 'var(--chart-5)', dashed: true }]} />
            <AreaChart labels={MONTHS} series={[{ id: 'a', label: 'Este ano', values: REVENUE }, { id: 'b', label: 'Ano anterior', values: REVENUE_PREV, color: 'var(--chart-5)', dashed: true }]} format={brlCompact} ariaLabel="Receita mensal comparada ao ano anterior" height={220} />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <ChartLegend items={[{ label: 'Loja', color: 'var(--chart-1)' }, { label: 'Online', color: 'var(--chart-3)' }]} />
              <Switch size="sm" checked={stacked} onCheckedChange={setStacked} label="Empilhar" />
            </div>
            <BarChart labels={WEEK} stacked={stacked} series={[{ id: 'l', label: 'Loja', values: DAILY_ORDERS }, { id: 'o', label: 'Online', values: DAILY_ORDERS.map((v) => Math.round(v * 0.6)), color: 'var(--chart-3)' }]} ariaLabel="Pedidos por dia da semana" height={220} />
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-graficos-dist" title="Distribuição e ranking" description="Rosca para partes de um todo, barras ordenadas para comparação, mapa de calor para padrões.">
        <Canvas className="grid gap-8 lg:grid-cols-3">
          <div className="flex flex-col items-center gap-4">
            <DonutChart segments={CHANNELS.map((c, i) => ({ ...c, color: `var(--chart-${i + 1})` }))} center={<span className="flex flex-col items-center"><span className="tabular font-display text-2xl">412</span><span className="text-xs text-muted-foreground">pedidos</span></span>} ariaLabel="Pedidos por canal" />
          </div>
          <RankedBars items={TOP_ITEMS} format={brlCompact} ariaLabel="Itens mais vendidos" />
          <Heatmap rows={HEAT_ROWS} cols={WEEK} values={HEAT_VALUES} ariaLabel="Movimento por turno e dia" />
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Navegação =========================== */

export function NavigationDemos() {
  const [tab, setTab] = useState<'visao' | 'pedidos' | 'estoque'>('visao')
  const [step, setStep] = useState(1)
  return (
    <>
      <DocBlock id="ml-c-abas" title="Abas, trilha e etapas" description="Abas alternam estados da mesma página; etapas guiam um fluxo com começo e fim." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="flex flex-col gap-8">
          <Breadcrumbs items={[{ label: 'Catálogo', href: '#componentes' }, { label: 'Bebidas', href: '#componentes' }, { label: 'Café especial 250g' }]} />
          <Tabs label="Seções do painel" value={tab} onValueChange={setTab} items={[{ value: 'visao', label: 'Visão geral' }, { value: 'pedidos', label: 'Pedidos', count: 12 }, { value: 'estoque', label: 'Estoque', count: 3 }]} />
          <div className="flex flex-col gap-4">
            <Stepper steps={['Empresa', 'Catálogo', 'Pagamento', 'Pronto']} current={step} />
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Voltar</Button>
              <Button size="sm" variant="primary" disabled={step === 3} onClick={() => setStep((s) => s + 1)}>Avançar</Button>
            </div>
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-menus" title="Menus, pessoas e atalhos" description="Menu com foco por setas, grupo de avatares e lista de atalhos de teclado.">
        <Canvas className="grid gap-8 md:grid-cols-3">
          <Specimen label="Menu">
            <Menu
              label="Ações do pedido"
              align="start"
              items={[{ type: 'label', label: 'Pedido #1048' }, { label: 'Editar', icon: <Pencil aria-hidden="true" />, shortcut: 'E' }, { label: 'Duplicar', icon: <Copy aria-hidden="true" />, shortcut: 'D' }, { label: 'Exportar PDF', icon: <Download aria-hidden="true" />, disabled: true, disabledReason: 'Disponível após o pagamento' }, { type: 'separator' }, { label: 'Excluir', icon: <Trash2 aria-hidden="true" />, tone: 'danger' }]}
              trigger={(p) => (
                <Button onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" aria-controls={p['aria-controls']} variant="secondary" iconRight={<ChevronDown aria-hidden="true" />}>
                  Ações
                </Button>
              )}
            />
          </Specimen>
          <Specimen label="Equipe">
            <div className="flex -space-x-2">
              {TEAM.map((n) => (
                <Avatar key={n} name={n} size="md" className="ring-2 ring-background" />
              ))}
              <span className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-medium ring-2 ring-background">+4</span>
            </div>
          </Specimen>
          <Specimen label="Atalho">
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              Buscar <Kbd>Ctrl</Kbd><Kbd>K</Kbd>
            </span>
          </Specimen>
          <div className="md:col-span-3">
            <ShortcutList items={[{ keys: ['N'], label: 'Novo pedido' }, { keys: ['/'], label: 'Buscar' }, { keys: ['G', 'D'], label: 'Ir para o painel' }, { keys: ['?'], label: 'Ver atalhos' }]} />
          </div>
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Superfícies =========================== */

export function SurfaceDemos() {
  const [dialog, setDialog] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <DocBlock id="ml-c-superficies" title="Superfícies e painéis" description="Cartão para conteúdo, afundado para agrupar, carimbo para o que merece destaque.">
        <Canvas className="grid gap-4 md:grid-cols-3">
          {(['card', 'sunken', 'ink'] as const).map((t) => (
            <Surface key={t} tone={t} className="flex h-32 flex-col justify-between p-4">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{t}</span>
              <span className="font-display text-lg">{{ card: 'Cartão', sunken: 'Afundado', ink: 'Carimbo' }[t]}</span>
            </Surface>
          ))}
          <Panel className="md:col-span-3" title="Painel com ações" description="Cabeçalho, corpo e rodapé padronizados." actions={<Button size="sm" variant="ghost" icon={<Settings2 aria-hidden="true" />}>Ajustar</Button>} footer={<span className="text-xs text-muted-foreground">Atualizado há 2 minutos</span>}>
            <p className="text-sm leading-relaxed text-muted-foreground">Painéis organizam blocos do dashboard e de telas de detalhe.</p>
          </Panel>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-sobreposicoes" title="Diálogos e gavetas" description="Construídos sobre o dialog nativo: foco preso, Esc fecha e o fundo fica inerte." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setDialog(true)}>Abrir diálogo</Button>
          <Button variant="secondary" onClick={() => setDrawer(true)}>Abrir gaveta</Button>
          <Button variant="danger" onClick={() => setConfirm(true)}>Confirmar exclusão</Button>
          <Dialog open={dialog} onOpenChange={setDialog} title="Convidar pessoa" description="Ela recebe um link por e-mail." footer={<><Button variant="ghost" onClick={() => setDialog(false)}>Cancelar</Button><Button variant="primary" onClick={() => setDialog(false)}>Enviar convite</Button></>}>
            <Field label="E-mail"><Input type="email" placeholder="nome@empresa.com" /></Field>
          </Dialog>
          <Drawer open={drawer} onOpenChange={setDrawer} eyebrow="Pedido #1048" title="Detalhes do pedido" footer={<Button variant="primary" onClick={() => setDrawer(false)}>Concluir</Button>}>
            <Timeline items={[{ id: '1', title: 'Pedido entregue', time: '14:32', tone: 'success' }, { id: '2', title: 'Saiu para entrega', time: '13:50', tone: 'info' }, { id: '3', title: 'Pedido criado', time: '12:48' }]} />
          </Drawer>
          <ConfirmDialog open={confirm} onOpenChange={setConfirm} tone="danger" title="Excluir 3 produtos?" consequences={['Os produtos saem do catálogo e da loja online.', 'Pedidos antigos continuam com o histórico.']} confirmLabel="Excluir produtos" onConfirm={() => setConfirm(false)} />
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-estados" title="Estados vazios e de sistema" description="Sem dados ≠ sem acesso ≠ falha ≠ offline. Cada estado tem sua própria mensagem.">
        <Canvas className="grid gap-4 lg:grid-cols-2">
          <EmptyState icon={<Users aria-hidden="true" />} title="Nenhum cliente ainda" description="Cadastre o primeiro ou importe uma planilha." action={<Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>Novo cliente</Button>} secondary={<Button variant="ghost" size="sm">Importar</Button>} />
          <EmptyState variant="no-results" icon={<Filter aria-hidden="true" />} title="Nada com esses filtros" description="Tente remover algum filtro." action={<Button variant="secondary" size="sm">Limpar filtros</Button>} />
          <SystemState kind="no-access" />
          <SystemState kind="offline" />
        </Canvas>
      </DocBlock>
    </>
  )
}

/* =========================== Produtividade =========================== */

export function ProductivityDemos() {
  const items = [
    { icon: Bell, title: 'Pedido #1049 aguardando aprovação', time: 'agora', unread: true },
    { icon: Truck, title: 'Entrega de Rafael Nogueira concluída', time: '12 min', unread: true },
    { icon: Receipt, title: 'Nota fiscal 2291 emitida', time: '1 h', unread: false },
  ]
  return (
    <DocBlock id="ml-c-produtividade" title="Central e atalhos de trabalho" description="Padrões que aceleram a rotina: notificações agrupadas, tarefas com progresso e ações rápidas.">
      <Canvas className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="font-display">Notificações</span>
            <Button size="xs" variant="ghost">Marcar como lidas</Button>
          </div>
          <ul className="divide-y divide-border">
            {items.map(({ icon: I, title, time, unread }) => (
              <li key={title} className={cn('flex items-center gap-3 px-4 py-3', unread && 'bg-primary/5')}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted"><I className="size-4" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 truncate text-sm">{title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{time}</span>
                {unread && <span className="size-2 rounded-full bg-primary" aria-label="Não lida" />}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            [Plus, 'Novo pedido'],
            [Users, 'Cliente'],
            [Boxes, 'Produto'],
            [Receipt, 'Emitir nota'],
          ].map(([I, l]) => {
            const Icon = I as typeof Plus
            return (
              <button key={l as string} type="button" className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left text-sm font-medium transition-colors hover:bg-accent">
                <Icon className="size-5" aria-hidden="true" />
                {l as string}
              </button>
            )
          })}
        </div>
      </Canvas>
    </DocBlock>
  )
}
