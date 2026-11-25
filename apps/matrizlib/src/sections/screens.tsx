'use client'

import { useState, type ComponentType } from 'react'
import { SegmentedControl } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { DEVICE_OPTIONS, DeviceFrame, PreviewToolbar, SectionIntro, Tag, type Device } from '../lab/kit'
import type { LabSection } from '../lab/state'
import { AgendaScreen, DashboardError, DashboardLoading } from '../screens/agenda'
import { ExecutiveDashboard, FinanceDashboard, OperationalDashboard } from '../screens/dashboards'
import { PosScreen, StorefrontScreen } from '../screens/commerce'
import { OnboardingScreen } from '../screens/onboarding'
import { FirstRunDashboard, OrderDetailScreen } from '../screens/records'
import { LoginScreen, SettingsScreen, WorkspaceScreen } from '../screens/others'

type DataState = 'pronto' | 'carregando' | 'erro'

export interface ScreenEntry {
  id: string
  group: 'Dashboards' | 'Fluxos' | 'Operação' | 'Comércio'
  label: string
  description: string
  url: string
  interactive?: boolean
  Component: ComponentType
}

export const SCREENS: ScreenEntry[] = [
  { id: 'dashboard-executivo', group: 'Dashboards', label: 'Executivo', description: 'Leitura de negócio: KPIs, tendência anual, canais e destaques.', url: 'app.seumei.com/painel', Component: ExecutiveDashboard },
  { id: 'dashboard-operacional', group: 'Dashboards', label: 'Operacional', description: 'O turno em tempo real: fila por etapa, movimento e reposição.', url: 'app.seumei.com/operacao', Component: OperationalDashboard },
  { id: 'dashboard-financeiro', group: 'Dashboards', label: 'Financeiro', description: 'Saldo confirmado, previsões tracejadas, receber e pagar.', url: 'app.seumei.com/financeiro', Component: FinanceDashboard },
  { id: 'dashboard-primeiro-uso', group: 'Dashboards', label: 'Primeiro uso', description: 'Estado vazio que ensina: checklist com progresso, KPIs fantasmas e dados de exemplo sob demanda.', url: 'app.seumei.com/painel', interactive: true, Component: FirstRunDashboard },
  { id: 'agenda', group: 'Operação', label: 'Agenda', description: 'Dia por profissional: toque num espaço vazio para reservar, num horário para confirmar, iniciar e concluir.', url: 'app.seumei.com/agenda', interactive: true, Component: AgendaScreen },
  { id: 'detalhe-pedido', group: 'Operação', label: 'Detalhe de pedido', description: 'Cabeçalho rico, trilho de etapas que avança, abas, itens e linha do tempo.', url: 'app.seumei.com/pedidos/1049', interactive: true, Component: OrderDetailScreen },
  { id: 'caixa', group: 'Comércio', label: 'Caixa (PDV)', description: 'Venda de balcão: toque nos itens, ajuste a quantidade, escolha o pagamento e calcule o troco.', url: 'app.seumei.com/caixa', interactive: true, Component: PosScreen },
  { id: 'vitrine', group: 'Comércio', label: 'Vitrine', description: 'Loja online com destaque, categorias, busca e sacola lateral.', url: 'cafeaurora.seumei.shop', interactive: true, Component: StorefrontScreen },
  { id: 'onboarding', group: 'Fluxos', label: 'Onboarding', description: 'Quatro etapas com escolhas, visual do sistema, revisão e conclusão.', url: 'app.seumei.com/comecar', interactive: true, Component: OnboardingScreen },
  { id: 'login', group: 'Fluxos', label: 'Login', description: 'Tela dividida com marca, validação inline e estado de sucesso.', url: 'app.seumei.com/entrar', interactive: true, Component: LoginScreen },
  { id: 'workspace', group: 'Operação', label: 'Workspace e listagem', description: 'Shell com menu lateral, busca, filtros por status e tabela.', url: 'app.seumei.com/pedidos', interactive: true, Component: WorkspaceScreen },
  { id: 'configuracoes', group: 'Operação', label: 'Configurações', description: 'Seções laterais, formulários e barra de salvar ao alterar.', url: 'app.seumei.com/ajustes', interactive: true, Component: SettingsScreen },
]

export function ScreensSection({ screen, onNavigate }: { screen: string | null; onNavigate: (s: LabSection, sub?: string) => void }) {
  const [device, setDevice] = useState<Device>('desktop')
  const [dataState, setDataState] = useState<DataState>('pronto')
  const current = SCREENS.find((s) => s.id === screen) ?? SCREENS[0]
  const groups: ScreenEntry['group'][] = ['Dashboards', 'Fluxos', 'Operação', 'Comércio']
  // First-run is itself a state; the other dashboards can be shown loading or failing.
  const hasStates = current.group === 'Dashboards' && current.id !== 'dashboard-primeiro-uso'
  const state = hasStates ? dataState : 'pronto'

  return (
    <div className="flex flex-col">
      <SectionIntro
        eyebrow="Telas"
        title="Composições completas para inspirar os produtos"
        description="Telas de referência com dados fictícios. Troque o Design System e o tamanho do aparelho: o layout se reorganiza pela largura real do quadro."
      />
      <PreviewToolbar extra={<SegmentedControl label="Tamanho do aparelho" size="sm" value={device} onValueChange={setDevice} options={DEVICE_OPTIONS} />} />
      <div className="flex flex-col gap-6 px-4 py-8 md:px-10">
        <nav aria-label="Telas disponíveis" className="flex flex-wrap gap-x-8 gap-y-4 lg:hidden">
          {groups.map((g) => (
            <div key={g} className="flex flex-col gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{g}</span>
              <div className="flex flex-wrap gap-1.5">
                {SCREENS.filter((s) => s.group === g).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-current={s.id === current.id ? 'page' : undefined}
                    onClick={() => onNavigate('telas', s.id)}
                    className={cn('h-8 rounded-md border px-3 text-sm font-medium transition-colors', s.id === current.id ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground')}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl">{current.group === 'Dashboards' ? `Dashboard ${current.label.toLowerCase()}` : current.label}</h2>
          {current.interactive ? <Tag tone="live">Interativo</Tag> : <Tag tone="demo">Composição visual</Tag>}
          {hasStates && (
            <SegmentedControl<DataState>
              label="Estado dos dados"
              size="sm"
              value={dataState}
              onValueChange={setDataState}
              className="ml-auto"
              options={[
                { value: 'pronto', label: 'Com dados' },
                { value: 'carregando', label: 'Carregando' },
                { value: 'erro', label: 'Erro' },
              ]}
            />
          )}
          <p className="w-full text-sm text-muted-foreground">{current.description}</p>
        </div>
        <DeviceFrame device={device} url={current.url}>
          {state === 'carregando' ? <DashboardLoading /> : state === 'erro' ? <DashboardError onRetry={() => setDataState('pronto')} /> : <current.Component key={current.id} />}
        </DeviceFrame>
      </div>
    </div>
  )
}
