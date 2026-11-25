'use client'

import { Archive, ArrowRight, Boxes, CalendarDays, ChevronLeft, ChevronRight, Command, Download, FileText, Home, Info, Plus, Receipt, Settings, ShoppingBag, UploadCloud, Users, X } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { applyFilters, BulkActionBar, CollectionToolbar, CommandPalette, DescriptionList, matchesSearch, PageHeader, Popover, useToast, type CommandItem, type FilterValues } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, Kbd, Progress, Tooltip } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { Canvas, DocBlock, Specimen, Tag } from '../lab/kit'
import { brl, RECORDS, STATUS_META, TEAM } from '../lab/fixtures'

/* =========================== Páginas e coleções =========================== */

export function PageDemos() {
  return (
    <>
      <DocBlock id="ml-c-cabecalhos" title="Cabeçalhos de página · três pesos" description="Do título simples ao cabeçalho de registro com ícone, metadados e ações.">
        <Canvas className="flex flex-col gap-8">
          <Specimen label="Simples" className="[&>div]:block">
            <PageHeader title="Clientes" description="Quem compra de você, com histórico e contato." actions={<Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>Novo cliente</Button>} />
          </Specimen>
          <Specimen label="Com contexto" className="[&>div]:block">
            <PageHeader eyebrow="Financeiro · novembro" title="Fluxo de caixa" meta={<><Badge tone="success" dot>Conciliado</Badge><span className="text-xs text-muted-foreground">Atualizado há 4 min</span></>} actions={<><Button variant="ghost" size="sm" icon={<Download aria-hidden="true" />}>Exportar</Button><Button variant="secondary" size="sm">Período</Button></>} />
          </Specimen>
          <Specimen label="Registro" className="[&>div]:block">
            <PageHeader
              leading={<span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-border-strong bg-primary text-primary-foreground shadow-hard"><Boxes className="size-5" aria-hidden="true" /></span>}
              title="Café especial 250g"
              meta={<><Badge tone="brand">Cafés</Badge><Badge tone="warning" dot>Estoque baixo</Badge></>}
              actions={<Button variant="primary" size="sm">Editar produto</Button>}
            />
          </Specimen>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-descricao" title="Listas de descrição" description="Pares rótulo e valor em uma, duas ou três colunas, com dica opcional.">
        <Canvas className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <DescriptionList items={[{ label: 'CNPJ', value: '12.345.678/0001-90' }, { label: 'Regime', value: 'MEI', hint: 'Limite anual de R$ 81 mil' }, { label: 'Responsável', value: 'Helena Prado' }]} />
          <DescriptionList columns={3} items={[{ label: 'Pedidos', value: '38' }, { label: 'Ticket médio', value: brl(376) }, { label: 'Total gasto', value: brl(14280) }, { label: 'Canal preferido', value: 'WhatsApp' }, { label: 'Desde', value: 'mar 2024' }, { label: 'Última compra', value: 'há 2 dias' }]} />
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-colecao" title="Barra de coleção e ações em lote" description="Busca, visões salvas, filtros com contagem e chips removíveis. Selecione itens para ver a barra de lote no rodapé." tag={<Tag tone="live">Interativo</Tag>}>
        <CollectionDemo />
      </DocBlock>
    </>
  )
}

function CollectionDemo() {
  const [search, setSearch] = useState('')
  const [values, setValues] = useState<FilterValues>({ status: ['pendente'] })
  const [view, setView] = useState('todos')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const { toast } = useToast()
  const channels = [...new Set(RECORDS.map((r) => r.channel))]
  const base = view === 'grandes' ? RECORDS.filter((r) => r.total >= 1000) : RECORDS
  const rows = applyFilters(base, values, { status: (r) => r.status, canal: (r) => r.channel }).filter((r) => matchesSearch(search, r.customer, r.code))
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  return (
    <Canvas className="flex flex-col gap-4">
      <CollectionToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar cliente ou número"
        views={[{ id: 'todos', label: 'Todos', count: RECORDS.length }, { id: 'grandes', label: 'Acima de R$ 1 mil', count: RECORDS.filter((r) => r.total >= 1000).length }]}
        activeView={view}
        onViewChange={setView}
        filters={[
          { id: 'status', label: 'Status', multiple: true, options: Object.entries(STATUS_META).map(([v, m]) => ({ value: v, label: m.label, count: RECORDS.filter((r) => r.status === v).length })) },
          { id: 'canal', label: 'Canal', options: channels.map((c) => ({ value: c, label: c })) },
        ]}
        values={values}
        onValuesChange={setValues}
        resultCount={rows.length}
      />
      <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {rows.length === 0 && <li className="p-8 text-center text-sm text-muted-foreground">Nenhum pedido com esses filtros.</li>}
        {rows.map((r) => (
          <li key={r.id} className={cn('flex items-center gap-3 px-4 py-3 transition-colors', selected.has(r.id) && 'bg-primary/5')}>
            <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggle(r.id)} label={<span className="sr-only">Selecionar {r.code}</span>} />
            <Avatar name={r.customer} size="xs" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{r.customer}</span>
              <span className="text-xs text-muted-foreground">{r.code} · {r.channel}</span>
            </span>
            <Badge tone={STATUS_META[r.status].tone} dot>{STATUS_META[r.status].label}</Badge>
            <span className="tabular w-20 text-right text-sm">{brl(r.total)}</span>
          </li>
        ))}
      </ul>
      <BulkActionBar count={selected.size} onClear={() => setSelected(new Set())} noun="pedido">
        <Button size="sm" variant="ghost" icon={<Download aria-hidden="true" />} onClick={() => toast({ title: `${selected.size} pedidos exportados`, tone: 'success' })}>Exportar</Button>
        <Button size="sm" variant="ink" icon={<Archive aria-hidden="true" />} onClick={() => { toast({ title: `${selected.size} pedidos arquivados`, tone: 'info' }); setSelected(new Set()) }}>Arquivar</Button>
      </BulkActionBar>
    </Canvas>
  )
}

/* =========================== Sobreposições =========================== */

export function OverlayDemos() {
  const [palette, setPalette] = useState(false)
  const [last, setLast] = useState<string | null>(null)
  const [range, setRange] = useState('Últimos 7 dias')
  const { toast } = useToast()
  const run = (label: string) => () => {
    setLast(label)
    toast({ title: label, tone: 'info' })
  }
  const commands: CommandItem[] = [
    { id: 'go-home', group: 'Páginas', label: 'Início', icon: <Home aria-hidden="true" />, onRun: run('Ir para Início') },
    { id: 'go-orders', group: 'Páginas', label: 'Pedidos', icon: <ShoppingBag aria-hidden="true" />, shortcut: 'G P', onRun: run('Ir para Pedidos') },
    { id: 'go-customers', group: 'Páginas', label: 'Clientes', icon: <Users aria-hidden="true" />, onRun: run('Ir para Clientes') },
    { id: 'go-settings', group: 'Páginas', label: 'Configurações', icon: <Settings aria-hidden="true" />, onRun: run('Ir para Configurações') },
    { id: 'new-order', group: 'Ações', label: 'Novo pedido', icon: <Plus aria-hidden="true" />, shortcut: 'N', onRun: run('Novo pedido') },
    { id: 'issue', group: 'Ações', label: 'Emitir nota fiscal', icon: <Receipt aria-hidden="true" />, onRun: run('Emitir nota fiscal') },
    ...RECORDS.slice(0, 5).map((r) => ({ id: `rec-${r.id}`, group: 'Registros', label: `${r.code} · ${r.customer}`, hint: brl(r.total), icon: <FileText aria-hidden="true" />, onRun: run(`Abrir ${r.code}`) })),
  ]

  return (
    <>
      <DocBlock id="ml-c-dicas" title="Dicas" description="Aparecem no foco e no hover. Servem para nomear ícones, nunca para esconder informação essencial.">
        <Canvas className="flex flex-wrap items-center justify-center gap-6 py-12">
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <Tooltip key={side} side={side} content={`Dica ${{ top: 'acima', right: 'à direita', bottom: 'abaixo', left: 'à esquerda' }[side]}`}>
              <Button variant="secondary" size="sm">{{ top: 'Acima', right: 'Direita', bottom: 'Abaixo', left: 'Esquerda' }[side]}</Button>
            </Tooltip>
          ))}
          <Tooltip content="Estimativa baseada nos últimos 30 dias">
            <button type="button" className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Como calculamos">
              <Info className="size-4" aria-hidden="true" />
            </button>
          </Tooltip>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-popovers" title="Painéis flutuantes" description="Para escolhas rápidas sem sair da página: período, filtros e prévia de pessoas." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="flex min-h-72 flex-wrap items-start gap-3">
          <Popover
            label="Escolher período"
            align="start"
            panelClassName="w-72 p-3"
            trigger={(p) => (
              <Button variant="secondary" icon={<CalendarDays aria-hidden="true" />} onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']}>{range}</Button>
            )}
          >
            {(close) => (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  {['Hoje', 'Últimos 7 dias', 'Este mês', 'Mês passado'].map((r) => (
                    <button key={r} type="button" onClick={() => { setRange(r); close() }} className={cn('rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent', range === r && 'bg-accent font-medium')}>
                      {r}
                    </button>
                  ))}
                </div>
                <MiniCalendar />
              </div>
            )}
          </Popover>
          <Popover
            label="Equipe"
            align="start"
            panelClassName="w-64 p-2"
            trigger={(p) => (
              <button type="button" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-controls={p['aria-controls']} className="flex -space-x-2 rounded-full p-0.5 hover:bg-accent" aria-label="Ver equipe">
                {TEAM.slice(0, 3).map((n) => <Avatar key={n} name={n} size="sm" className="ring-2 ring-background" />)}
                <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium ring-2 ring-background">+{TEAM.length - 3}</span>
              </button>
            )}
          >
            <ul className="flex flex-col">
              {TEAM.map((n, i) => (
                <li key={n} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm">
                  <Avatar name={n} size="xs" />
                  <span className="flex-1 truncate">{n}</span>
                  <span className={cn('size-2 rounded-full', i < 3 ? 'bg-success' : 'bg-muted-foreground/40')} aria-label={i < 3 ? 'Online' : 'Ausente'} />
                </li>
              ))}
            </ul>
          </Popover>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-paleta" title="Paleta de comandos" description="Páginas, ações e registros numa só busca. Setas navegam, Enter executa, Esc fecha." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="flex flex-col items-center gap-4 py-10">
          <button type="button" onClick={() => setPalette(true)} className="flex w-full max-w-md items-center gap-3 rounded-xl border border-input bg-card px-4 py-3 text-left text-sm text-muted-foreground shadow-elev-1 transition-shadow hover:shadow-elev-2">
            <Command className="size-4" aria-hidden="true" />
            <span className="flex-1">Buscar páginas, ações, pedidos…</span>
            <span className="flex gap-1"><Kbd>Ctrl</Kbd><Kbd>K</Kbd></span>
          </button>
          {last && <span className="text-xs text-muted-foreground">Último comando: <span className="font-medium text-foreground">{last}</span></span>}
          <CommandPalette open={palette} onOpenChange={setPalette} items={commands} />
        </Canvas>
      </DocBlock>
    </>
  )
}

function MiniCalendar() {
  const [picked, setPicked] = useState(14)
  const offset = 5
  const days = Array.from({ length: 30 }, (_, i) => i + 1)
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex items-center justify-between">
        <Button size="icon-xs" variant="ghost" aria-label="Mês anterior"><ChevronLeft aria-hidden="true" /></Button>
        <span className="text-sm font-medium">Novembro 2026</span>
        <Button size="icon-xs" variant="ghost" aria-label="Próximo mês"><ChevronRight aria-hidden="true" /></Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] text-muted-foreground" aria-hidden="true">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5" role="grid" aria-label="Novembro 2026">
        {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
        {days.map((d) => (
          <button key={d} type="button" onClick={() => setPicked(d)} aria-pressed={picked === d} className={cn('tabular flex aspect-square items-center justify-center rounded-lg text-xs transition-colors', picked === d ? 'bg-primary font-semibold text-primary-foreground' : d >= 8 && d <= 14 ? 'bg-primary/10' : 'hover:bg-accent')}>
            {d}
          </button>
        ))}
      </div>
    </div>
  )
}

/* =========================== Produtividade · extras =========================== */

type Lane = 'fazer' | 'andamento' | 'feito'
const LANES: { id: Lane; label: string }[] = [
  { id: 'fazer', label: 'A fazer' },
  { id: 'andamento', label: 'Em andamento' },
  { id: 'feito', label: 'Feito' },
]

export function ProductivityExtras() {
  const [cards, setCards] = useState([
    { id: 'k1', title: 'Repor embalagens P', lane: 'fazer' as Lane, who: 'Marina Costa', tag: 'Estoque' },
    { id: 'k2', title: 'Orçamento do evento Bambu', lane: 'andamento' as Lane, who: 'Helena Prado', tag: 'Vendas' },
    { id: 'k3', title: 'Fotos dos novos bolos', lane: 'fazer' as Lane, who: 'João Batista', tag: 'Loja online' },
    { id: 'k4', title: 'Conciliar Pix de outubro', lane: 'feito' as Lane, who: 'Rafael Nogueira', tag: 'Financeiro' },
  ])
  const move = (id: string, dir: 1 | -1) => setCards((cs) => cs.map((c) => {
    if (c.id !== id) return c
    const i = LANES.findIndex((l) => l.id === c.lane)
    return { ...c, lane: LANES[Math.min(LANES.length - 1, Math.max(0, i + dir))].id }
  }))

  return (
    <>
      <DocBlock id="ml-c-quadro" title="Quadro de tarefas" description="Colunas por etapa. As setas movem o cartão, o que também funciona por teclado." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="grid gap-3 md:grid-cols-3">
          {LANES.map((lane, li) => {
            const list = cards.filter((c) => c.lane === lane.id)
            return (
              <section key={lane.id} aria-label={lane.label} className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-2.5">
                <h4 className="flex items-center justify-between px-1.5 py-1 text-sm font-medium">
                  {lane.label}
                  <span className="tabular rounded-full bg-card px-2 text-xs text-muted-foreground">{list.length}</span>
                </h4>
                {list.map((c) => (
                  <article key={c.id} className="animate-fade-up flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-elev-1">
                    <span className="text-sm font-medium">{c.title}</span>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Avatar name={c.who} size="xs" />
                        <Badge tone="neutral">{c.tag}</Badge>
                      </span>
                      <span className="flex">
                        <Button size="icon-xs" variant="ghost" aria-label={`Mover ${c.title} para a esquerda`} disabled={li === 0} onClick={() => move(c.id, -1)}><ChevronLeft aria-hidden="true" /></Button>
                        <Button size="icon-xs" variant="ghost" aria-label={`Mover ${c.title} para a direita`} disabled={li === LANES.length - 1} onClick={() => move(c.id, 1)}><ChevronRight aria-hidden="true" /></Button>
                      </span>
                    </div>
                  </article>
                ))}
                {list.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">Nada aqui</p>}
              </section>
            )
          })}
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-upload" title="Envio de arquivos e agenda" description="Área de soltar com progresso por arquivo e uma agenda do dia em blocos de horário." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="grid gap-4 lg:grid-cols-2">
          <UploadDemo />
          <DayAgenda />
        </Canvas>
      </DocBlock>
    </>
  )
}

function UploadDemo() {
  const [files, setFiles] = useState<{ name: string; size: number; progress: number }[]>([{ name: 'catalogo-novembro.xlsx', size: 48_200, progress: 100 }])
  const [over, setOver] = useState(false)
  const add = (list: FileList | null) => {
    if (!list) return
    const next = Array.from(list).map((f) => ({ name: f.name, size: f.size, progress: 0 }))
    setFiles((fs) => [...next, ...fs])
    next.forEach((f) => {
      let p = 0
      const tick = () => {
        p = Math.min(100, p + 20 + Math.random() * 25)
        setFiles((fs) => fs.map((x) => (x.name === f.name ? { ...x, progress: Math.round(p) } : x)))
        if (p < 100) setTimeout(tick, 250)
      }
      setTimeout(tick, 200)
    })
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    add(e.dataTransfer.files)
  }
  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition-colors', over ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground')}
      >
        <UploadCloud className="size-7 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-medium">Solte arquivos aqui ou clique para escolher</span>
        <span className="text-xs text-muted-foreground">Planilhas, PDFs e imagens · nada sai do navegador</span>
        <input type="file" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
      </label>
      <ul className="flex flex-col gap-2">
        {files.map((f) => (
          <li key={f.name} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex justify-between gap-2 text-sm">
                <span className="truncate">{f.name}</span>
                <span className="tabular shrink-0 text-xs text-muted-foreground">{f.progress < 100 ? `${f.progress}%` : `${Math.max(1, Math.round(f.size / 1024))} KB`}</span>
              </span>
              {f.progress < 100 && <Progress value={f.progress} size="sm" label={`Enviando ${f.name}`} />}
            </span>
            <Button size="icon-xs" variant="ghost" aria-label={`Remover ${f.name}`} onClick={() => setFiles((fs) => fs.filter((x) => x.name !== f.name))}><X aria-hidden="true" /></Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function DayAgenda() {
  const hours = [8, 9, 10, 11, 12, 13]
  const events = [
    { start: 8, span: 1, title: 'Abertura do caixa', who: 'Rafael', tone: 'bg-muted' },
    { start: 9.5, span: 1.5, title: 'Entrega Studio Bambu', who: 'Rafael', tone: 'bg-primary/15 border-l-2 border-primary' },
    { start: 11, span: 1, title: 'Visita do fornecedor', who: 'Helena', tone: 'bg-info/15 border-l-2 border-info' },
    { start: 12.5, span: 1, title: 'Fotos dos produtos', who: 'João', tone: 'bg-muted' },
  ]
  const row = 44
  return (
    <section aria-label="Agenda de hoje" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="font-display">Hoje · sex, 14</span>
        <Button size="xs" variant="ghost" iconRight={<ArrowRight aria-hidden="true" />}>Semana</Button>
      </div>
      <div className="relative" style={{ height: hours.length * row }}>
        {hours.map((h, i) => (
          <div key={h} className="absolute inset-x-0 flex items-start gap-3 border-t border-border" style={{ top: i * row }}>
            <span className="tabular -mt-2 w-10 bg-card pr-1 text-[11px] text-muted-foreground">{String(h).padStart(2, '0')}:00</span>
          </div>
        ))}
        {events.map((e) => (
          <div key={e.title} className={cn('absolute left-12 right-0 flex flex-col justify-center overflow-hidden rounded-lg px-3', e.tone)} style={{ top: (e.start - hours[0]) * row + 2, height: e.span * row - 4 }}>
            <span className="truncate text-xs font-medium">{e.title}</span>
            {e.span > 1 && <span className="truncate text-[11px] text-muted-foreground">{e.who}</span>}
          </div>
        ))}
        <div className="absolute left-10 right-0 flex items-center" style={{ top: (10.6 - hours[0]) * row }} aria-label="Agora, 10:36">
          <span className="size-2 rounded-full bg-destructive" />
          <span className="h-px flex-1 bg-destructive" />
        </div>
      </div>
    </section>
  )
}
