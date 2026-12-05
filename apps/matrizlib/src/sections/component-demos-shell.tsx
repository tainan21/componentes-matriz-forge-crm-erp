'use client'

import { BarChart3, Bell, Boxes, Building2, ChefHat, Component, Handshake, LayoutDashboard, Pin, Radio, Receipt, Search, Settings, Sparkles, Users, Wallet } from 'lucide-react'
import { useRef, useState } from 'react'
import { ImageUploadGallery } from '@matriz/blocks'
import { Avatar, Badge, BlobUploader, Button, ChoiceCards, Combobox, EmptyState, Stepper, Timeline, UndoToast, GLOW_VARIANTS, GlowFrame, Kbd, SegmentedControl, Slider, type GlowVariant } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { AppRail, PinHoldButton, type AppRailSide, type AppSwitcherEntry, type EdgeMode } from '@matriz/shells'
import { Canvas, DocBlock, Specimen, Tag } from '../lab/kit'

/* =========================== Shell inteligente =========================== */

const DEMO_APPS: AppSwitcherEntry[] = [
  { appId: 'erp', label: 'SeuMei ERP', shortLabel: 'ERP', description: 'Operação', icon: <Boxes aria-hidden="true" />, status: 'current' },
  { appId: 'crm', label: 'SeuMei CRM', shortLabel: 'CRM', description: 'Relacionamento', icon: <Handshake aria-hidden="true" />, status: 'available', onSelect: () => {} },
  { appId: 'hub', label: 'Hub SeuMei', shortLabel: 'Hub', description: 'Conta e plano', icon: <Building2 aria-hidden="true" />, status: 'not_enabled', statusHint: 'Em breve' },
  { appId: 'lib', label: 'MatrizLib', shortLabel: 'Lib', description: 'Design', icon: <Component aria-hidden="true" />, status: 'available', onSelect: () => {} },
]

const MENU = [
  { id: 'painel', label: 'Painel', icon: LayoutDashboard },
  { id: 'pedidos', label: 'Pedidos', icon: Receipt, badge: 4 },
  { id: 'cozinha', label: 'Cozinha', icon: ChefHat },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet },
  { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
]

/** Hover-intent reveal scoped to a container (the real shells listen to the screen edges). */
function useReveal(delay = 280) {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  return {
    open,
    show: () => {
      window.clearTimeout(timer.current)
      setOpen(true)
    },
    hideSoon: () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setOpen(false), delay)
    },
    hide: () => setOpen(false),
  }
}

/**
 * A complete workspace frame at miniature scale with the three smart panels. Everything here is
 * the real behavior contract, contained in the frame so it can be tried next to the docs.
 */
function SmartShellPlayground() {
  const [appsSide, setAppsSide] = useState<AppRailSide>('left')
  const [appsMode, setAppsMode] = useState<EdgeMode>('smart')
  const [menuPinned, setMenuPinned] = useState(false)
  const [barMode, setBarMode] = useState<EdgeMode>('pinned')
  const [active, setActive] = useState('painel')
  const apps = useReveal()
  const menu = useReveal(220)
  const bar = useReveal(400)

  const appsSmart = appsMode === 'smart'
  const appsVisible = !appsSmart || apps.open
  const menuExpanded = menuPinned || menu.open
  const barVisible = barMode === 'pinned' || bar.open
  const vertical = appsSide !== 'bottom'

  const railNode = (
    <div
      onPointerEnter={appsSmart ? apps.show : undefined}
      onPointerLeave={appsSmart ? apps.hideSoon : undefined}
      className={cn(
        'z-30 bg-sidebar transition-[transform,opacity,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        vertical && (appsSmart ? 'absolute inset-y-0' : 'relative shrink-0'),
        vertical && (appsSide === 'left' ? 'left-0 border-r border-sidebar-border' : 'right-0 border-l border-sidebar-border'),
        !vertical && 'absolute bottom-3 left-1/2 rounded-2xl border border-sidebar-border',
        appsSmart && appsVisible && 'shadow-elev-3',
      )}
      style={{
        transform: vertical
          ? appsVisible
            ? 'translateX(0)'
            : appsSide === 'left'
              ? 'translateX(-110%)'
              : 'translateX(110%)'
          : `translateX(-50%) translateY(${appsVisible ? '0' : 'calc(100% + 24px)'})`,
        width: vertical ? 60 : undefined,
      }}
      inert={!appsVisible}
    >
      <AppRail apps={DEMO_APPS} side={appsSide} onSideChange={setAppsSide} mode={appsMode} onModeChange={setAppsMode} className={vertical ? undefined : 'shadow-elev-2'} />
    </div>
  )

  const edgeZone = (zone: 'left' | 'right' | 'bottom' | 'top', onEnter: () => void) => (
    <div
      aria-hidden="true"
      onPointerEnter={onEnter}
      className={cn(
        'absolute z-20',
        zone === 'left' && 'inset-y-0 left-0 w-3',
        zone === 'right' && 'inset-y-0 right-0 w-3',
        zone === 'bottom' && 'inset-x-0 bottom-0 h-3',
        zone === 'top' && 'inset-x-0 top-0 h-3',
      )}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <Specimen label="Menu principal">
          <SegmentedControl<'pinned' | 'smart'> label="Menu principal" size="sm" value={menuPinned ? 'pinned' : 'smart'} onValueChange={(v) => setMenuPinned(v === 'pinned')} options={[{ value: 'pinned', label: 'Fixo' }, { value: 'smart', label: 'Automático' }]} />
        </Specimen>
        <Specimen label="Barra superior">
          <SegmentedControl<EdgeMode> label="Barra superior" size="sm" value={barMode} onValueChange={setBarMode} options={[{ value: 'pinned', label: 'Fixa' }, { value: 'smart', label: 'Automática' }]} />
        </Specimen>
        <Specimen label="Menu de apps">
          <span className="text-sm text-muted-foreground">
            Use o ícone <span className="font-medium text-foreground">no topo do próprio menu</span>: posição e comportamento num lugar só.
          </span>
        </Specimen>
      </div>

      <Canvas padded={false} className="h-[560px]">
        <div className="relative flex h-full overflow-hidden">
          {appsSmart && edgeZone(appsSide, apps.show)}
          {barMode === 'smart' && edgeZone('top', bar.show)}
          {appsSide === 'left' && railNode}

          <aside
            aria-label="Menu principal (demonstração)"
            onPointerEnter={menuPinned ? undefined : menu.show}
            onPointerLeave={menuPinned ? undefined : menu.hideSoon}
            style={{ width: menuExpanded ? 208 : 56 }}
            className={cn('relative z-10 flex shrink-0 flex-col gap-1 overflow-hidden border-r border-sidebar-border bg-sidebar py-3 transition-[width,box-shadow] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none', !menuPinned && menu.open && 'shadow-elev-2')}
          >
            <div className="flex items-center justify-between gap-2 px-2.5 pb-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-sm text-primary-foreground">A</span>
                {menuExpanded && <span className="truncate text-sm font-semibold">Café Aurora</span>}
              </span>
              {menuExpanded && <PinHoldButton subject="menu" pinned={menuPinned} onToggle={() => setMenuPinned((p) => !p)} onClose={() => { setMenuPinned(false); menu.hide() }} tooltipSide="bottom" />}
            </div>
            <ul className="flex flex-col gap-0.5 px-2">
              {MENU.map((m) => {
                const on = m.id === active
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setActive(m.id)}
                      aria-current={on ? 'page' : undefined}
                      aria-label={menuExpanded ? undefined : m.label}
                      className={cn(
                        'relative flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium transition-colors [&_svg]:size-[18px] [&_svg]:shrink-0',
                        on ? 'border-[1.5px] border-border-strong bg-primary text-primary-foreground shadow-[2px_2px_0_0_var(--shadow-ink)]' : 'text-foreground/75 hover:bg-foreground/[0.06] hover:text-foreground',
                      )}
                    >
                      <m.icon aria-hidden="true" />
                      {menuExpanded && <span className="flex-1 truncate text-left">{m.label}</span>}
                      {m.badge && (
                        <span className={cn('tabular flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold', !menuExpanded && 'absolute -right-1 -top-1 h-4 min-w-4 text-[9px]', on ? 'bg-primary-foreground text-primary' : 'bg-primary text-primary-foreground')}>
                          {m.badge}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>

          <div className="relative flex min-w-0 flex-1 flex-col">
            <header
              onPointerEnter={barMode === 'smart' ? bar.show : undefined}
              onPointerLeave={barMode === 'smart' ? bar.hideSoon : undefined}
              style={{ transform: barVisible ? 'translateY(0)' : 'translateY(-110%)' }}
              className={cn(
                'z-10 flex h-12 shrink-0 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur transition-[transform,box-shadow] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                barMode === 'smart' ? 'absolute inset-x-0 top-0' : 'relative',
                barMode === 'smart' && bar.open && 'shadow-elev-2',
              )}
            >
              <span className="text-sm font-medium">{MENU.find((m) => m.id === active)?.label}</span>
              <span className="ml-auto hidden h-8 w-56 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-xs text-muted-foreground sm:flex">
                <Search className="size-3.5" aria-hidden="true" />
                Buscar…
                <Kbd className="ml-auto">⌘K</Kbd>
              </span>
              <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
              <PinHoldButton subject="barra" pinned={barMode === 'pinned'} onToggle={() => setBarMode((m) => (m === 'pinned' ? 'smart' : 'pinned'))} onClose={() => { setBarMode('smart'); bar.hide() }} tooltipSide="bottom" />
              <Avatar name="Ana Souza" size="sm" />
            </header>

            <div className={cn('flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5', barMode === 'smart' && 'pt-6', !vertical && 'pb-24')}>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  ['Vendas hoje', 'R$ 2.418'],
                  ['Pedidos', '38'],
                  ['Ticket médio', 'R$ 63,60'],
                  ['Na fila', '4'],
                ].map(([k, v], i) => {
                  const tile = (
                    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3.5">
                      <span className="text-xs text-muted-foreground">{k}</span>
                      <span className="tabular font-display text-xl">{v}</span>
                    </div>
                  )
                  return i === 3 ? (
                    <GlowFrame key={k} variant="pulse" className="rounded-2xl">
                      {tile}
                    </GlowFrame>
                  ) : (
                    <div key={k}>{tile}</div>
                  )
                })}
              </div>
              <div className="flex min-h-40 flex-1 flex-col gap-2 rounded-2xl border border-border bg-card p-4">
                <span className="text-sm font-medium">Como testar</span>
                <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-muted-foreground">
                  <li>Encoste o mouse na borda {appsSide === 'left' ? 'esquerda' : appsSide === 'right' ? 'direita' : 'de baixo'} para revelar o menu de apps{appsSmart ? '' : ' (agora ele está fixo)'}.</li>
                  <li>Passe o mouse no menu principal: ele se expande e volta a ser só ícones ao sair.</li>
                  <li>Encoste no topo do quadro para trazer a barra. Segure o alfinete 3 s para guardá-la.</li>
                </ul>
              </div>
            </div>
          </div>

          {appsSide === 'right' && railNode}
          {appsSide === 'bottom' && railNode}
        </div>
      </Canvas>
    </div>
  )
}

export function ShellDemos() {
  return (
    <>
      <DocBlock
        id="ml-c-shell"
        title="Workspace inteligente · três painéis"
        description="Menu de apps, menu principal e barra superior. Cada um pode ficar fixo ou automático: o automático se esconde e volta quando o mouse encosta na borda dele."
        tag={<Tag tone="live">Interativo</Tag>}
      >
        <SmartShellPlayground />
      </DocBlock>

      <DocBlock id="ml-c-apps" title="Menu de apps · quatro arranjos" description="O mesmo componente vira coluna ou dock. O ícone de posição mostra onde ele está e ganha um ponto quando está fixo.">
        <Canvas className="grid gap-6 md:grid-cols-[auto_auto_1fr]">
          <Specimen label="Esquerda">
            <div className="h-72 w-[60px] overflow-visible rounded-2xl border border-sidebar-border">
              <AppRail apps={DEMO_APPS} side="left" onSideChange={() => {}} mode="pinned" onModeChange={() => {}} className="rounded-2xl" />
            </div>
          </Specimen>
          <Specimen label="Direita">
            <div className="h-72 w-[60px] rounded-2xl border border-sidebar-border">
              <AppRail apps={DEMO_APPS} side="right" onSideChange={() => {}} mode="smart" onModeChange={() => {}} className="rounded-2xl" />
            </div>
          </Specimen>
          <div className="flex flex-col justify-end gap-6">
            <Specimen label="Embaixo · dock">
              <div className="rounded-2xl border border-sidebar-border shadow-elev-2">
                <AppRail apps={DEMO_APPS} side="bottom" onSideChange={() => {}} mode="pinned" onModeChange={() => {}} />
              </div>
            </Specimen>
            <Specimen label="Só posição (sem comportamento)">
              <div className="rounded-2xl border border-sidebar-border">
                <AppRail apps={DEMO_APPS.slice(0, 2)} side="bottom" onSideChange={() => {}} />
              </div>
            </Specimen>
          </div>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-pin" title="Alfinete · um botão, dois gestos" description="Clique alterna fixo e automático. Segurar por 3 segundos guarda o painel, com um anel que enche para mostrar o tempo.">
        <Canvas className="flex flex-wrap items-center gap-8">
          <PinSpecimen initial />
          <PinSpecimen initial={false} />
        </Canvas>
      </DocBlock>
    </>
  )
}

function PinSpecimen({ initial }: { initial: boolean }) {
  const [pinned, setPinned] = useState(initial)
  const [closed, setClosed] = useState(0)
  return (
    <Specimen label={pinned ? 'Fixo' : 'Automático'}>
      <PinHoldButton subject="painel" pinned={pinned} onToggle={() => setPinned((p) => !p)} onClose={() => setClosed((c) => c + 1)} tooltipSide="right" />
      <span className="text-xs text-muted-foreground">{closed ? `Guardado ${closed}×` : 'Segure para guardar'}</span>
    </Specimen>
  )
}

/* =========================== Bordas vivas =========================== */

function FlowDemos() {
  const [step, setStep] = useState(1)
  const [city, setCity] = useState<string | null>('São Paulo')
  const [removed, setRemoved] = useState(false)
  return (
    <DocBlock id="ml-c-fluxo" title="Fluxo · stepper, linha do tempo, vazio, desfazer e busca" description="Peças de jornada. O passo atual e o evento ao vivo usam a borda sem sombra.">
      <Canvas className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Stepper steps={['Empresa', 'Operação', 'Loja', 'Plano']} current={step} />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              Voltar
            </Button>
            <Button size="sm" onClick={() => setStep((s) => Math.min(4, s + 1))}>
              Avançar
            </Button>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Timeline
            items={[
              { title: 'Pedido #1052 recebido', time: '09:41', body: '2 cafés, 1 pão de queijo', live: true },
              { title: 'Pagamento aprovado', time: '09:40' },
              { title: 'Caixa aberto', time: '07:00', body: 'Saldo inicial R$ 200,00' },
            ]}
          />
          <div className="flex flex-col gap-4">
            <Combobox label="Cidade" options={['São Paulo', 'Campinas', 'Tatuí', 'Sorocaba', 'Santos', 'Ribeirão Preto']} value={city} onValueChange={setCity} />
            {removed ? (
              <UndoToast message="Produto arquivado." onUndo={() => setRemoved(false)} onClose={() => setRemoved(false)} />
            ) : (
              <Button size="sm" variant="outline" onClick={() => setRemoved(true)} className="self-start">
                Arquivar produto
              </Button>
            )}
          </div>
        </div>
        <EmptyState icon={Bell} title="Nenhum alerta por aqui" description="Quando um estoque baixar ou um pedido atrasar, avisamos neste espaço." />
      </Canvas>
    </DocBlock>
  )
}

const MULTI_ITEMS = ['Vendas', 'Estoque', 'Financeiro', 'Agenda', 'Loja online', 'Clientes', 'Fiscal', 'Equipe', 'Relatórios']

export function GlowDemos() {
  const [speed, setSpeed] = useState(3)
  const [width, setWidth] = useState(2)
  const [variant, setVariant] = useState<GlowVariant>('theme')
  const [plan, setPlan] = useState('crescer')
  const [multiVariant, setMultiVariant] = useState<GlowVariant>('line')
  const [picked, setPicked] = useState<string[]>(['Vendas', 'Estoque', 'Financeiro', 'Agenda', 'Loja online'])

  return (
    <>
      <DocBlock
        id="ml-c-glow"
        title="Borda viva · dez interpretações"
        description="A luz que corre pela borda do cartão escolhido no onboarding, agora como componente. Segue a cor primária do Design System da barra acima."
      >
        <Canvas className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end gap-6">
            <Slider label="Velocidade" value={speed} min={1} max={8} step={0.5} display={`${speed} s por volta`} onValueChange={setSpeed} className="w-56" />
            <Slider label="Espessura" value={width} min={1} max={4} step={0.5} display={`${width} px`} onValueChange={setWidth} className="w-56" />
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {GLOW_VARIANTS.map((g) => (
              <li key={g.id}>
                <GlowFrame variant={g.id} speed={speed} width={width} className="h-full rounded-2xl">
                  <div className="flex h-full flex-col gap-6 rounded-2xl bg-card p-5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">data-glow=&quot;{g.id}&quot;</span>
                    <span className="flex flex-col gap-1">
                      <span className="font-display text-xl">{g.label}</span>
                      <span className="text-sm leading-relaxed text-muted-foreground">{g.hint}</span>
                    </span>
                  </div>
                </GlowFrame>
              </li>
            ))}
          </ul>
        </Canvas>
      </DocBlock>

      <DocBlock
        id="ml-c-glow-multi"
        title="Seleção múltipla · com e sem sombra"
        description="Com várias seleções ao mesmo tempo, as sombras se somam e borram a grade. Regra: borda com sombra só em escolha única de destaque; em seleção múltipla, use a família sem sombra (Linha, Rastro, Dueto, Brilho)."
      >
        <Canvas className="flex flex-col gap-5">
          <SegmentedControl<GlowVariant> label="Variação na grade" size="sm" value={multiVariant} onValueChange={setMultiVariant} options={GLOW_VARIANTS.map((g) => ({ value: g.id, label: g.label }))} />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {MULTI_ITEMS.map((item) => {
              const on = picked.includes(item)
              return (
                <li key={item}>
                  <GlowFrame variant={multiVariant} active={on} className="rounded-xl">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked((all) => (on ? all.filter((i) => i !== item) : [...all, item]))}
                      className={`w-full rounded-xl border bg-card px-4 py-3 text-left text-sm font-medium transition-colors ${on ? 'border-transparent' : 'border-border hover:border-primary/40'}`}
                    >
                      {item}
                    </button>
                  </GlowFrame>
                </li>
              )
            })}
          </ul>
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-upload" title="Upload estilo Vercel Blob" description="Área para soltar, lista com progresso, prévia, erro e tentar de novo. Só visual: o envio é simulado e a cada 4 arquivos um falha de propósito.">
        <Canvas>
          <BlobUploader label="Fotos e documentos" className="max-w-xl" />
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-gallery" title="Fotos com galeria e lightbox" description="Imagens enviadas entram na galeria. Clique para ampliar; use as setas do teclado para navegar e Esc para fechar.">
        <Canvas>
          <ImageUploadGallery label="Fotos do produto" galleryLabel="Fotos do produto" failEvery={0} className="max-w-xl" />
        </Canvas>
      </DocBlock>

      <FlowDemos />

      <DocBlock id="ml-c-glow-tons" title="Tons de estado" description="Para sinalizar sem depender só da cor: a luz chama o olhar e o texto explica.">
        <Canvas className="flex flex-wrap gap-4">
          {(
            [
              ['success', 'pulse', 'Ao vivo', 'Loja recebendo pedidos', Radio],
              ['warning', 'comet', 'Atenção', '3 itens abaixo do mínimo', Bell],
              ['danger', 'pulse', 'Urgente', 'Pedido #1049 atrasado 12 min', Receipt],
              ['info', 'theme', 'Novidade', 'Relatório de margem disponível', Sparkles],
            ] as const
          ).map(([tone, v, title, body, Icon]) => (
            <GlowFrame key={tone} tone={tone} variant={v} className="min-w-56 flex-1 rounded-xl">
              <div className="flex items-center gap-3 rounded-xl bg-card px-4 py-3">
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">{title}</span>
                  <span className="text-xs text-muted-foreground">{body}</span>
                </span>
              </div>
            </GlowFrame>
          ))}
        </Canvas>
      </DocBlock>

      <DocBlock id="ml-c-glow-uso" title="Aplicações" description="Escolha a variação e veja em seleção de plano, chamada principal, avatar e campo em destaque." tag={<Tag tone="live">Interativo</Tag>}>
        <Canvas className="flex flex-col gap-6">
          <SegmentedControl<GlowVariant> label="Variação da borda" size="sm" value={variant} onValueChange={setVariant} options={GLOW_VARIANTS.map((g) => ({ value: g.id, label: g.label }))} />
          <ChoiceCards
            legend="Plano"
            value={plan}
            onValueChange={setPlan}
            columns={3}
            glow={variant}
            options={[
              { value: 'comecar', label: 'Começar', description: 'Grátis · 1 usuário · loja online', icon: <Sparkles className="size-4" aria-hidden="true" /> },
              { value: 'crescer', label: 'Crescer', description: 'R$ 49/mês · estoque, produção e CRM', icon: <Pin className="size-4" aria-hidden="true" />, badge: <Badge tone="brand">Popular</Badge> },
              { value: 'escalar', label: 'Escalar', description: 'R$ 129/mês · várias unidades e equipe', icon: <Building2 className="size-4" aria-hidden="true" /> },
            ]}
          />
          <div className="flex flex-wrap items-center gap-6">
            <Specimen label="Chamada principal">
              <GlowFrame variant={variant} className="rounded-xl">
                <Button variant="primary">Publicar loja</Button>
              </GlowFrame>
            </Specimen>
            <Specimen label="Avatar em destaque">
              <GlowFrame variant={variant} className="rounded-full p-1">
                <Avatar name="Ana Souza" size="lg" />
              </GlowFrame>
            </Specimen>
            <Specimen label="Campo recomendado">
              <GlowFrame variant={variant} className="w-64 rounded-xl">
                <input aria-label="Nome da loja" defaultValue="Café Aurora" className="h-10 w-full rounded-xl border border-transparent bg-card px-3 text-sm outline-none" />
              </GlowFrame>
            </Specimen>
          </div>
        </Canvas>
      </DocBlock>
    </>
  )
}
