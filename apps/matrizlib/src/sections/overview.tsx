'use client'

import { ArrowRight } from 'lucide-react'
import { Button } from '@matriz/primitives'
import { ThemeScope, visibleThemes } from '@matriz/themes'
import { SECTIONS, type LabSection } from '../lab/state'
import { COMPONENT_CATEGORIES } from './components'
import { SCREENS } from './screens'
import { Showcase } from './showcase'
import { TEMPLATES } from './examples'

type Navigate = (s: LabSection, sub?: string) => void

export function OverviewSection({ onNavigate }: { onNavigate: Navigate }) {
  const themes = visibleThemes()
  const componentCount = COMPONENT_CATEGORIES.reduce((n, c) => n + c.items, 0)

  return (
    <div className="flex flex-col pb-16">
      <Hero onNavigate={onNavigate} summary={`${themes.length} Design Systems · ${componentCount} demonstrações · ${SCREENS.length} telas completas`} />
      <Showcase />
      <ThemeSpectrum onNavigate={onNavigate} />
      <Areas onNavigate={onNavigate} />
      <Principles />
    </div>
  )
}

function Hero({ onNavigate, summary }: { onNavigate: Navigate; summary: string }) {
  return (
    <section className="flex flex-col items-start gap-6 px-4 pb-14 pt-12 md:px-10 md:pb-16 md:pt-20">
      <button
        type="button"
        onClick={() => onNavigate('componentes', 'shell')}
        className="group inline-flex h-7 items-center gap-2 rounded-full border border-border pl-1 pr-3 text-xs text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-semibold text-background">Novo</span>
        Shell inteligente e bordas vivas
        <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
      <h1 className="max-w-4xl text-balance font-display text-4xl leading-[1.05] tracking-tight md:text-6xl">Uma base de design. Muitas personalidades.</h1>
      <p className="max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
        Componentes acessíveis, temas e telas completas para os produtos Matriz. Troque a identidade inteira sem tocar numa linha de regra de negócio.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" iconRight={<ArrowRight aria-hidden="true" />} onClick={() => onNavigate('componentes')}>
          Explorar componentes
        </Button>
        <Button variant="outline" onClick={() => onNavigate('design-systems')}>
          Ver Design Systems
        </Button>
      </div>
      <p className="font-mono text-xs text-muted-foreground">{summary}</p>
    </section>
  )
}

function ThemeSpectrum({ onNavigate }: { onNavigate: Navigate }) {
  const themes = visibleThemes()
  return (
    <section aria-labelledby="ml-spectrum" className="flex flex-col gap-5 px-4 pt-20 md:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="ml-spectrum" className="font-display text-2xl tracking-tight">
            {themes.length} Design Systems
          </h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">Tipografia, forma, profundidade e movimento mudam junto com a cor. Passe o mouse para abrir cada um.</p>
        </div>
        <Button variant="ghost" size="sm" iconRight={<ArrowRight aria-hidden="true" />} onClick={() => onNavigate('design-systems')}>
          Ver todos
        </Button>
      </div>
      <ul className="no-scrollbar flex h-72 gap-1.5 overflow-x-auto md:h-80">
        {themes.map((t, i) => (
          <li key={t.id} className="group flex min-w-16 flex-1 transition-[flex-grow] duration-500 ease-out focus-within:grow-[4] hover:grow-[4]">
            <ThemeScope theme={t.id} mode={i % 3 === 2 ? 'dark' : 'light'} className="flex w-full overflow-hidden rounded-xl border border-border">
              <button
                type="button"
                onClick={() => onNavigate('design-systems', t.id)}
                className="flex w-full flex-col justify-between p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 md:p-4"
                aria-label={`Abrir Design System ${t.label}`}
              >
                <span className="size-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span className="flex flex-col gap-2">
                  <span className="font-display text-4xl leading-none md:text-5xl" aria-hidden="true">
                    Aa
                  </span>
                  <span className="truncate font-display text-sm">{t.label}</span>
                  <span className="line-clamp-2 max-w-56 text-xs leading-relaxed text-muted-foreground opacity-0 transition-opacity duration-300 group-hover:opacity-100">{t.personality}</span>
                </span>
              </button>
            </ThemeScope>
          </li>
        ))}
      </ul>
    </section>
  )
}

const AREA_COPY: Partial<Record<LabSection, string>> = {
  componentes: 'Ações, formulários, feedback, dados, gráficos e superfícies, com todas as variações lado a lado.',
  'design-systems': 'Paleta, tipografia, forma, profundidade e movimento de cada identidade visual.',
  telas: 'Dashboards, agenda, caixa, vitrine, onboarding e login, em qualquer tamanho de aparelho.',
  exemplos: 'Composições de padrões e templates de estrutura para os próximos produtos.',
  studio: 'Ajuste cor, forma, profundidade e tipografia e veja o resultado ao vivo.',
}

function Areas({ onNavigate }: { onNavigate: Navigate }) {
  const counts: Partial<Record<LabSection, string>> = {
    componentes: `${COMPONENT_CATEGORIES.length} categorias`,
    'design-systems': `${visibleThemes().length} sistemas`,
    telas: `${SCREENS.length} telas`,
    exemplos: `${TEMPLATES.length} templates`,
    studio: 'Beta',
  }
  return (
    <section aria-labelledby="ml-areas" className="flex flex-col gap-5 px-4 pt-20 md:px-10">
      <h2 id="ml-areas" className="font-display text-2xl tracking-tight">
        Explore a biblioteca
      </h2>
      <ul className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.filter((s) => s.id !== 'inicio').map((s) => {
          const Icon = s.icon
          return (
            <li key={s.id} className="flex bg-background">
              <button
                type="button"
                onClick={() => onNavigate(s.id)}
                className="group flex w-full flex-col gap-8 p-6 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:bg-accent/50"
              >
                <span className="flex items-center justify-between text-muted-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="font-mono text-xs">{counts[s.id]}</span>
                </span>
                <span className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-2 font-medium">
                    {s.label}
                    <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
                  </span>
                  <span className="text-pretty text-sm leading-relaxed text-muted-foreground">{AREA_COPY[s.id]}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Principles() {
  const items = [
    { title: 'Tokens, não cores', body: 'Componentes leem apenas variáveis semânticas. Um tema novo é uma receita, não uma reescrita.' },
    { title: 'Acessível por padrão', body: 'Foco visível, rótulos reais, contraste verificado nos dois modos e movimento reduzido respeitado.' },
    { title: 'Código de produção', body: 'O que você vê aqui é o que o SeuMei ERP usa. Telas e exemplos usam dados fictícios.' },
  ]
  return (
    <section aria-labelledby="ml-principios" className="flex flex-col gap-6 px-4 pt-20 md:px-10">
      <h2 id="ml-principios" className="font-display text-2xl tracking-tight">
        Princípios
      </h2>
      <ul className="grid gap-8 md:grid-cols-3">
        {items.map((p) => (
          <li key={p.title} className="flex flex-col gap-2 border-t border-border pt-4">
            <span className="font-medium">{p.title}</span>
            <span className="text-pretty text-sm leading-relaxed text-muted-foreground">{p.body}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
