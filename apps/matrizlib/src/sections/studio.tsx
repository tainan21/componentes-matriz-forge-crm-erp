'use client'

import { ArrowRight, Check, Columns2, Copy, RotateCcw, ShoppingBag, Square, TrendingUp, TriangleAlert, Wand2 } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { useToast } from '@matriz/blocks'
import { Sparkline } from '@matriz/blocks/charts'
import { Badge, Button, Field, Input, Progress, SegmentedControl, Select, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import {
  contrastRatio,
  recipePalette,
  recipeVars,
  ThemeScope,
  themesByCollection,
  findTheme,
  type RecipeDepth,
  type RecipeMotion,
  type RecipeNeutral,
  type RecipePalette,
  type RecipeShape,
  type RecipeType,
  type ThemeRecipe,
} from '@matriz/themes'
import { StatCard } from '@matriz/ui'
import { SectionIntro, Tag } from '../lab/kit'
import { STUDIO_THEME, usePreview, type LabSection } from '../lab/state'
import { brl, REVENUE } from '../lab/fixtures'

const SEEDS = ['#c2410c', '#0f766e', '#2563eb', '#8a2846', '#3f8f3a', '#eab308', '#26262b', '#7c3aed']
const INITIAL: ThemeRecipe = { seed: '#0f766e', neutral: 'frio', shape: 'equilibrado', depth: 'suave', type: 'sans', motion: 'equilibrado' }

/** Starting points that show how far a recipe can travel from the same engine. */
const PRESETS: { id: string; label: string; hint: string; recipe: ThemeRecipe }[] = [
  { id: 'padaria', label: 'Padaria', hint: 'Quente, macio, serifa', recipe: { seed: '#b45309', neutral: 'quente', shape: 'macio', depth: 'suave', type: 'serifa', motion: 'calmo' } },
  { id: 'clinica', label: 'Clínica', hint: 'Frio, contorno, sans', recipe: { seed: '#0e7490', neutral: 'frio', shape: 'equilibrado', depth: 'contorno', type: 'sans', motion: 'equilibrado' } },
  { id: 'oficina', label: 'Oficina', hint: 'Reto, carimbo, grotesca', recipe: { seed: '#ca8a04', neutral: 'neutro', shape: 'reto', depth: 'carimbo', type: 'grotesca', motion: 'ágil' } },
  { id: 'terminal', label: 'Terminal', hint: 'Mono, reto, ágil', recipe: { seed: '#16a34a', neutral: 'neutro', shape: 'reto', depth: 'contorno', type: 'mono', motion: 'ágil' } },
]

const same = (a: ThemeRecipe | null, b: ThemeRecipe) => !!a && (Object.keys(b) as (keyof ThemeRecipe)[]).every((k) => a[k] === b[k])

export function StudioSection({ onNavigate }: { onNavigate: (s: LabSection, sub?: string) => void }) {
  const preview = usePreview()
  const { toast } = useToast()
  const [recipe, setRecipe] = useState<ThemeRecipe>(preview.custom ?? INITIAL)
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [view, setView] = useState<'single' | 'compare'>('single')
  const [reference, setReference] = useState('balcao')
  const set = <K extends keyof ThemeRecipe>(k: K, v: ThemeRecipe[K]) => setRecipe((r) => ({ ...r, [k]: v }))
  const palette = recipePalette(recipe, mode)
  const ratio = contrastRatio(palette.primary, palette.primaryForeground)
  const applied = preview.theme === STUDIO_THEME && same(preview.custom, recipe)
  const referenceTheme = findTheme('seumei', reference)

  const apply = () => {
    preview.setCustom(recipe)
    preview.setTheme(STUDIO_THEME)
    toast({ title: 'Sistema aplicado nas prévias', description: 'Componentes, Telas e Exemplos agora usam o seu sistema.', tone: 'success' })
  }

  const copyRecipe = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(recipe, null, 2))
      toast({ title: 'Receita copiada', tone: 'success' })
    } catch {
      toast({ title: 'Não foi possível copiar', tone: 'error' })
    }
  }

  return (
    <div className="flex flex-col">
      <SectionIntro
        eyebrow="Studio · prévia"
        title="Monte um Design System e veja ao vivo"
        description="Os ajustes geram tokens pelo mesmo motor de receitas dos temas reais. Aplique nas prévias para ver o seu sistema em Componentes, Telas e Exemplos. Nada é salvo ou publicado."
        aside={<Tag tone="demo">Prévia conceitual</Tag>}
      />
      <div className="grid gap-0 lg:grid-cols-[22rem_1fr]">
        <form className="flex flex-col gap-6 border-b border-border px-4 py-8 md:px-10 lg:sticky lg:top-(--lab-top) lg:h-[calc(100dvh-var(--lab-top))] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-6" onSubmit={(e) => e.preventDefault()} aria-label="Ajustes do Design System">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-medium">Pontos de partida</legend>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((p) => {
                const pal = recipePalette(p.recipe, 'light')
                const active = same(recipe, p.recipe)
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRecipe(p.recipe)}
                    className={cn('flex flex-col gap-2 rounded-xl border p-2.5 text-left transition-colors', active ? 'border-foreground bg-accent' : 'border-border hover:border-muted-foreground')}
                  >
                    <span className="flex h-6 overflow-hidden rounded-md" aria-hidden="true">
                      <span className="flex-1" style={{ background: pal.paper }} />
                      <span className="flex-1" style={{ background: pal.primary }} />
                      <span className="flex-1" style={{ background: pal.support }} />
                      <span className="flex-1" style={{ background: pal.ink }} />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-medium">{p.label}</span>
                      <span className="text-[11px] text-muted-foreground">{p.hint}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-medium">Cor de marca</legend>
            <div className="flex flex-wrap gap-2">
              {SEEDS.map((s) => (
                <button key={s} type="button" onClick={() => set('seed', s)} aria-label={`Usar ${s}`} aria-pressed={recipe.seed === s} className={cn('flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-shadow', recipe.seed === s && 'ring-2 ring-foreground')} style={{ background: s }}>
                  {recipe.seed === s && <Check className="size-4 text-background mix-blend-difference" aria-hidden="true" />}
                </button>
              ))}
            </div>
            <Field label="Hex personalizado">
              <div className="flex gap-2">
                <input type="color" value={recipe.seed} onChange={(e) => set('seed', e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-input bg-card p-1" aria-label="Seletor de cor" />
                <Input value={recipe.seed} onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && set('seed', e.target.value)} className="font-mono" aria-label="Código hexadecimal" maxLength={7} />
              </div>
            </Field>
          </fieldset>
          <Control<RecipeNeutral> label="Neutros" value={recipe.neutral} onChange={(v) => set('neutral', v)} options={[['quente', 'Quente'], ['neutro', 'Neutro'], ['frio', 'Frio']]} />
          <Control<RecipeType> label="Tipografia" value={recipe.type} onChange={(v) => set('type', v)} options={[['grotesca', 'Grotesca'], ['sans', 'Sans'], ['serifa', 'Serifa'], ['mono', 'Mono']]} />
          <Control<RecipeShape> label="Forma" value={recipe.shape} onChange={(v) => set('shape', v)} options={[['reto', 'Reto'], ['equilibrado', 'Médio'], ['macio', 'Macio']]} />
          <Control<RecipeDepth> label="Profundidade" value={recipe.depth} onChange={(v) => set('depth', v)} options={[['contorno', 'Contorno'], ['suave', 'Suave'], ['carimbo', 'Carimbo']]} />
          <Control<RecipeMotion> label="Movimento" value={recipe.motion} onChange={(v) => set('motion', v)} options={[['ágil', 'Ágil'], ['equilibrado', 'Médio'], ['calmo', 'Calmo']]} />
          <div className={cn('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm', ratio >= 4.5 ? 'border-success/30 bg-success/8' : 'border-warning/35 bg-warning/10')} role="status">
            {ratio >= 4.5 ? <Check className="size-4 text-success" aria-hidden="true" /> : <TriangleAlert className="size-4 text-warning" aria-hidden="true" />}
            Contraste do botão principal: <span className="tabular font-medium">{ratio.toFixed(1)}:1</span>
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-5">
            <Button variant="primary" icon={applied ? <Check aria-hidden="true" /> : <Wand2 aria-hidden="true" />} onClick={apply} disabled={applied}>
              {applied ? 'Aplicado nas prévias' : 'Aplicar nas prévias'}
            </Button>
            {applied && (
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" iconRight={<ArrowRight aria-hidden="true" />} onClick={() => onNavigate('componentes')}>Componentes</Button>
                <Button variant="secondary" size="sm" className="flex-1" iconRight={<ArrowRight aria-hidden="true" />} onClick={() => onNavigate('telas')}>Telas</Button>
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" icon={<Copy aria-hidden="true" />} onClick={copyRecipe}>Copiar receita</Button>
              <Button variant="ghost" size="sm" icon={<RotateCcw aria-hidden="true" />} onClick={() => setRecipe(INITIAL)}>Restaurar</Button>
            </div>
          </div>
        </form>

        <div className="flex min-w-0 flex-col gap-4 px-4 py-8 md:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="Visualização"
              size="sm"
              value={view}
              onValueChange={setView}
              options={[
                { value: 'single', label: 'Só o meu', icon: <Square className="size-3.5" aria-hidden="true" /> },
                { value: 'compare', label: 'Comparar', icon: <Columns2 className="size-3.5" aria-hidden="true" /> },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              {view === 'compare' && (
                <>
                  <label htmlFor="ml-studio-ref" className="text-sm text-muted-foreground">Comparar com</label>
                  <Select id="ml-studio-ref" size="sm" className="w-44" value={reference} onChange={(e) => setReference(e.target.value)} options={themesByCollection().map((g) => ({ label: g.collection.label, options: g.themes.map((t) => ({ value: t.id, label: t.label })) }))} />
                </>
              )}
              <SegmentedControl label="Modo da prévia" size="sm" value={mode} onValueChange={setMode} options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
            </div>
          </div>

          <PaletteStrip palette={palette} />

          <div className={cn('grid gap-4', view === 'compare' && 'xl:grid-cols-2')}>
            <PreviewPane label="Seu sistema" compact={view === 'compare'}>
              <ThemeScope theme="forno" mode={mode} style={recipeVars(recipe) as CSSProperties} className="@container flex flex-col gap-5 rounded-2xl border border-border p-5 font-sans md:p-8">
                <StudioPreview />
              </ThemeScope>
            </PreviewPane>
            {view === 'compare' && (
              <PreviewPane label={referenceTheme?.label ?? 'Referência'} compact>
                <ThemeScope theme={reference} mode={mode} className="@container flex flex-col gap-5 rounded-2xl border border-border p-5 font-sans md:p-8">
                  <StudioPreview />
                </ThemeScope>
              </PreviewPane>
            )}
          </div>

          <section aria-labelledby="ml-studio-next" className="flex flex-col gap-3 rounded-2xl border border-dashed border-border p-5">
            <h2 id="ml-studio-next" className="font-display text-lg">Para onde o Studio vai</h2>
            <ul className="grid gap-x-8 gap-y-2 text-sm text-muted-foreground md:grid-cols-2">
              <li className="flex items-center gap-2"><Check className="size-4 text-success" aria-hidden="true" />Aplicar o sistema editado em Componentes e Telas.</li>
              <li className="flex items-center gap-2"><Check className="size-4 text-success" aria-hidden="true" />Comparar duas versões lado a lado.</li>
              <li>Ajuste fino por token: cores, raios, sombras e escalas.</li>
              <li>Exportar a receita para um produto consumidor.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

function PreviewPane({ label, compact, children }: { label: string; compact?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {compact && <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>}
      {children}
    </div>
  )
}

function PaletteStrip({ palette }: { palette: RecipePalette }) {
  const swatches: [string, string][] = [
    ['Fundo', palette.paper],
    ['Cartão', palette.card],
    ['Tinta', palette.ink],
    ['Primária', palette.primary],
    ['Sobre primária', palette.primaryForeground],
    ['Apoio', palette.support],
  ]
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Paleta gerada">
      {swatches.map(([l, c]) => (
        <li key={l} className="flex flex-col gap-1.5">
          <span className="h-10 rounded-lg border border-border" style={{ background: c }} aria-hidden="true" />
          <span className="flex flex-col">
            <span className="text-xs font-medium">{l}</span>
            <span className="truncate font-mono text-[10px] uppercase text-muted-foreground">{c}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function Control<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <SegmentedControl label={label} size="sm" value={value} onValueChange={onChange} options={options.map(([v, l]) => ({ value: v, label: l }))} className="w-full [&>button]:flex-1 [&>button]:justify-center" />
    </div>
  )
}

function StudioPreview() {
  const [on, setOn] = useState(true)
  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">Seu sistema</span>
        <h3 className="text-balance font-display text-3xl @2xl:text-4xl">Venda mais, controle melhor.</h3>
        <p className="max-w-lg leading-relaxed text-muted-foreground">Cada ajuste muda os tokens desta área: cor, neutros, raio, sombra, fonte e duração das animações.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary">Criar pedido</Button>
        <Button variant="ink">Publicar</Button>
        <Button variant="secondary">Cancelar</Button>
        <Button variant="ghost">Ajuda</Button>
      </div>
      <div className="grid gap-3 @2xl:grid-cols-3">
        <StatCard label="Receita" value={brl(16900)} delta={12.4} icon={<TrendingUp aria-hidden="true" />} visual={<Sparkline values={REVENUE} ariaLabel="Tendência" />} />
        <StatCard tone="ink" label="Pedidos" value="412" delta={8.2} icon={<ShoppingBag aria-hidden="true" />} />
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="text-sm text-muted-foreground">Meta do mês</span>
          <span className="tabular font-display text-2xl">82%</span>
          <Progress value={82} label="Meta do mês" />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <Switch checked={on} onCheckedChange={setOn} label="Avisar novos pedidos" />
        <div className="flex flex-wrap gap-2">
          <Badge tone="brand">Marca</Badge>
          <Badge tone="success" dot>Pago</Badge>
          <Badge tone="warning" dot>Pendente</Badge>
          <Badge tone="danger" dot>Atrasado</Badge>
        </div>
      </div>
    </>
  )
}
