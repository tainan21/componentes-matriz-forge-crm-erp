'use client'

import { ArrowRight } from 'lucide-react'
import type { ComponentType } from 'react'
import { Pager, PreviewToolbar, SectionIntro, Tag } from '../lab/kit'
import type { LabSection } from '../lab/state'
import { OnThisPage } from '../lab/toc'
import { ActionsDemos, ChartDemos, DataDemos, FeedbackDemos, FormDemos, NavigationDemos, ProductivityDemos, SurfaceDemos } from './component-demos'
import { OverlayDemos, PageDemos, ProductivityExtras } from './component-demos-extra'
import { GlowDemos, ShellDemos } from './component-demos-shell'

export const COMPONENT_CATEGORIES: { id: string; label: string; description: string; items: number; isNew?: boolean; Demo: ComponentType }[] = [
  { id: 'acoes', label: 'Ações', description: 'Botões, tamanhos, estados e grupos.', items: 3, Demo: ActionsDemos },
  { id: 'formularios', label: 'Formulários', description: 'Campos, seleção e escolhas ricas.', items: 2, Demo: FormDemos },
  { id: 'feedback', label: 'Feedback', description: 'Selos, avisos, toasts e carregamento.', items: 3, Demo: FeedbackDemos },
  { id: 'dados', label: 'Dados', description: 'Indicadores, tabelas, listas e medidores.', items: 3, Demo: DataDemos },
  { id: 'graficos', label: 'Gráficos', description: 'Séries, distribuição e ranking.', items: 2, Demo: ChartDemos },
  { id: 'navegacao', label: 'Navegação', description: 'Abas, etapas, menus e atalhos.', items: 2, Demo: NavigationDemos },
  { id: 'paginas', label: 'Páginas e coleções', description: 'Cabeçalhos, descrições, filtros e lote.', items: 3, Demo: PageDemos },
  { id: 'superficies', label: 'Superfícies', description: 'Painéis, diálogos e estados.', items: 3, Demo: SurfaceDemos },
  { id: 'sobreposicoes', label: 'Sobreposições', description: 'Dicas, painéis flutuantes e paleta de comandos.', items: 3, Demo: OverlayDemos },
  { id: 'produtividade', label: 'Produtividade', description: 'Avisos, quadro, arquivos e agenda.', items: 3, Demo: Productivity },
  { id: 'shell', label: 'Shell inteligente', description: 'Menu de apps, menu principal e barra: fixos ou automáticos.', items: 3, isNew: true, Demo: ShellDemos },
  { id: 'bordas', label: 'Bordas vivas', description: 'A luz que corre pela borda, em seis variações e quatro tons.', items: 3, isNew: true, Demo: GlowDemos },
]

function Productivity() {
  return (
    <>
      <ProductivityDemos />
      <ProductivityExtras />
    </>
  )
}

type Navigate = (s: LabSection, sub?: string) => void

export function ComponentsSection({ category, onNavigate }: { category?: string | null; onNavigate: Navigate }) {
  const index = COMPONENT_CATEGORIES.findIndex((c) => c.id === category)
  if (index < 0) return <ComponentsIndex onNavigate={onNavigate} />

  const current = COMPONENT_CATEGORIES[index]
  const prev = COMPONENT_CATEGORIES[index - 1]
  const next = COMPONENT_CATEGORIES[index + 1]
  const Demo = current.Demo

  return (
    <div className="flex flex-col">
      <SectionIntro eyebrow="Componentes" title={current.label} description={current.description} aside={current.isNew ? <Tag>Novo nesta versão</Tag> : undefined} />
      <PreviewToolbar />
      <div className="flex gap-12 px-4 py-10 md:px-10">
        <div className="flex min-w-0 flex-1 flex-col gap-14">
          <Demo />
          <Pager
            prev={prev ? { label: prev.label, onClick: () => onNavigate('componentes', prev.id) } : { label: 'Visão geral', onClick: () => onNavigate('componentes') }}
            next={next ? { label: next.label, onClick: () => onNavigate('componentes', next.id) } : undefined}
          />
        </div>
        <OnThisPage watch={current.id} />
      </div>
    </div>
  )
}

function ComponentsIndex({ onNavigate }: { onNavigate: Navigate }) {
  const total = COMPONENT_CATEGORIES.reduce((n, c) => n + c.items, 0)
  return (
    <div className="flex flex-col">
      <SectionIntro
        eyebrow="Componentes"
        title="Componentes"
        description={`${COMPONENT_CATEGORIES.length} categorias e ${total} demonstrações renderizadas com o código de produção. Escolha uma categoria para ver todas as variações lado a lado, em qualquer Design System.`}
      />
      <ul className="grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
        {COMPONENT_CATEGORIES.map((c) => (
          <li key={c.id} className="flex bg-background">
            <button
              type="button"
              onClick={() => onNavigate('componentes', c.id)}
              className="group flex w-full flex-col gap-6 px-4 py-6 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 md:px-8"
            >
              <span className="flex flex-col gap-1.5">
                <span className="flex items-center gap-2 font-medium">
                  {c.label}
                  {c.isNew && <Tag>Novo</Tag>}
                </span>
                <span className="text-pretty text-sm leading-relaxed text-muted-foreground">{c.description}</span>
              </span>
              <span className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono">
                  {c.items} {c.items === 1 ? 'demonstração' : 'demonstrações'}
                </span>
                <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:text-foreground group-hover:opacity-100" aria-hidden="true" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
