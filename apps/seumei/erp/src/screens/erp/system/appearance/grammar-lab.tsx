'use client'

import { Building2, CheckCircle2, Moon, RotateCcw, Sun, UserRound, XCircle } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { allowedThemeIds } from '@/domain/theme/policy'
import { useAppearance, useGrammar } from '@/screens/suite/appearance'
import { Callout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, ChoiceCards, Field, SegmentedControl, Select } from '@matriz/primitives'
import { type ContrastPair, type GrammarId, contrastPairsFor, contrastRatio, findGrammar, findTheme, selectableGrammars } from '@matriz/themes'
import type { Density } from '@/domain/theme/policy'
import { GrammarPreview, type PreviewScreen } from './grammar-preview'

type LabMode = 'light' | 'dark'

const SCREENS: { value: PreviewScreen; label: string }[] = [
  { value: 'inicio', label: 'Início' },
  { value: 'tabela', label: 'Tabela' },
  { value: 'formulario', label: 'Formulário' },
  { value: 'conversa', label: 'Conversa' },
]
const UNDO_MS = 10_000
const grammarLabel = (id: GrammarId) => findGrammar(id)?.label ?? id

/**
 * Laboratório de gramáticas: real previews side by side (current × candidate) in isolated scopes,
 * live tint/mode/density, live contrast and apply for me / for the company with 10 s undo.
 * Only presentation changes: routes, data and permissions are never touched by a grammar.
 */
export function GrammarLab() {
  const ap = useAppearance()
  const gr = useGrammar()
  const { toast } = useToast()
  const options = selectableGrammars()
  const [candidate, setCandidate] = useState<GrammarId>(gr.effective === 'balcao' ? 'caderno' : 'balcao')
  const [tint, setTint] = useState(ap.mine.look.theme)
  const [mode, setMode] = useState<LabMode>(ap.mine.look.colorMode === 'dark' ? 'dark' : 'light')
  const [density, setDensity] = useState<Density>(ap.mine.look.layout)
  const [screen, setScreen] = useState<PreviewScreen>('inicio')
  const def = findGrammar(candidate)!
  const pairs = useMemo(() => contrastPairsFor(def), [def])
  const [report, setReport] = useState<Report | null>(null)
  const tints = allowedThemeIds(ap.policy).map((id) => ({ value: id, label: findTheme('seumei', id)?.label ?? id }))
  const isCurrent = candidate === gr.effective

  const applyPersonal = () => {
    const before = gr.personal
    gr.setPersonal(candidate)
    toast({
      title: `Gramática ${def.label} aplicada`,
      description: 'Só para você nesta empresa. Rotas, dados e permissões continuam iguais.',
      tone: 'success',
      durationMs: UNDO_MS,
      action: { label: 'Desfazer', onClick: () => gr.setPersonal(before) },
    })
  }
  const applyCompany = () => {
    const before = gr.company
    gr.setCompany(candidate)
    toast({
      title: `${def.label} é a gramática da empresa`,
      description: gr.personal ? 'Quem herda o padrão já vê. Você mantém a sua escolha pessoal.' : 'Quem herda o padrão já vê a mudança.',
      tone: 'success',
      durationMs: UNDO_MS,
      action: { label: 'Desfazer', onClick: () => gr.setCompany(before) },
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <Callout tone="info" title="Design system = gramática × tinta × modo × densidade">
        A gramática muda tipografia, forma, profundidade, movimento, variantes e tom de voz. A cor continua com a tinta (o tema). Trocar de gramática não muda rotas, dados nem funções.
      </Callout>

      <Panel title="Escolha a gramática" description={`Em uso: ${grammarLabel(gr.effective)}${gr.personal ? ' (sua escolha)' : gr.company !== 'balcao' ? ' (da empresa)' : ' (padrão SeuMei)'}.`}>
        <ChoiceCards
          legend="Gramática candidata"
          value={candidate}
          onValueChange={setCandidate}
          columns={3}
          options={options.map((g) => ({
            value: g.id,
            label: g.label,
            description: g.personality,
            badge: g.id === gr.effective ? <Badge tone="success">Em uso</Badge> : g.id === 'balcao' ? <Badge tone="info">Padrão</Badge> : g.extra ? <Badge tone="neutral">Novidade</Badge> : undefined,
          }))}
        />
      </Panel>

      <Panel title="Ajustes da prévia" description="Só mudam a prévia. Tinta, modo e densidade se aplicam nas abas Para você e Empresa.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Tinta">
            <Select value={tint} onChange={(e) => setTint(e.target.value)} options={tints} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Modo</span>
            <SegmentedControl
              label="Modo da prévia"
              value={mode}
              onValueChange={setMode}
              options={[
                { value: 'light', label: 'Claro', icon: <Sun aria-hidden="true" /> },
                { value: 'dark', label: 'Escuro', icon: <Moon aria-hidden="true" /> },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Densidade</span>
            <SegmentedControl
              label="Densidade da prévia"
              value={density}
              onValueChange={setDensity}
              options={[
                { value: 'standard', label: 'Confortável' },
                { value: 'compact', label: 'Compacta' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Tela</span>
            <Select value={screen} onChange={(e) => setScreen(e.target.value as PreviewScreen)} options={SCREENS} aria-label="Tela da prévia" />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-2" aria-label="Gramática atual">
          <p className="text-sm font-semibold text-muted-foreground">Atual · {grammarLabel(gr.effective)}</p>
          <GrammarPreview grammar={gr.effective} tint={tint} mode={mode} density={density} screen={screen} />
        </section>
        <section className="flex min-w-0 flex-col gap-2" aria-label="Gramática candidata">
          <p className="text-sm font-semibold">
            Candidata · {def.label}
            {def.defaults.mode === 'dark' && <span className="font-normal text-muted-foreground"> · prefere o modo escuro</span>}
          </p>
          <GrammarPreview
            key={`${candidate}-${tint}-${mode}`}
            grammar={candidate}
            tint={tint}
            mode={mode}
            density={density}
            screen={screen}
            probe={<ContrastProbe pairs={pairs} target={def.contrastTarget} onMeasure={setReport} />}
          />
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ContrastReport report={report} />
        <Panel title="Aplicar" description={def.description}>
          <div className="flex flex-col gap-2">
            <Button variant="primary" icon={<UserRound aria-hidden="true" />} disabled={!gr.canPersonal || candidate === gr.personal} onClick={applyPersonal}>
              Aplicar só para mim
            </Button>
            {gr.canManage && (
              <Button variant="secondary" icon={<Building2 aria-hidden="true" />} disabled={candidate === gr.company} onClick={applyCompany}>
                Aplicar para a empresa
              </Button>
            )}
            {gr.personal && (
              <Button variant="ghost" icon={<RotateCcw aria-hidden="true" />} onClick={() => gr.setPersonal(null)}>
                Voltar à gramática da empresa
              </Button>
            )}
            {!gr.canPersonal && <p className="text-xs text-muted-foreground">A empresa definiu uma aparência única: escolhas pessoais estão desligadas.</p>}
            {isCurrent && <p className="text-xs text-muted-foreground">Esta já é a gramática em uso.</p>}
            <p className="text-xs text-muted-foreground">Dá para desfazer por 10 segundos no aviso que aparece.</p>
          </div>
        </Panel>
      </div>
    </div>
  )
}

/* ------------------------------ Contraste ao vivo ------------------------------ */

interface Measured {
  pair: ContrastPair
  ratio: number | null
}
interface Report {
  target: 'AA' | 'AAA'
  rows: Measured[]
}

/** Converts any CSS color the browser understands (oklch, color-mix, light-dark…) to #rrggbb. */
function toHex(ctx: CanvasRenderingContext2D, css: string): string | null {
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = '#000000'
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  if (a < 250) return null
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Invisible probes inside the candidate scope: the browser resolves the scope's real tokens
 * (tint + grammar + mode), so the report reflects exactly what the preview paints.
 */
function ContrastProbe({ pairs, target, onMeasure }: { pairs: ContrastPair[]; target: 'AA' | 'AAA'; onMeasure: (r: Report) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // Measures after layout, once per mount (the preview is keyed by grammar × tint × mode).
  useLayoutEffect(() => {
    const root = ref.current
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (!root || !ctx) return
    const rows = pairs.map((pair) => {
      const el = root.querySelector<HTMLElement>(`[data-probe='${pair.id}']`)
      if (!el) return { pair, ratio: null }
      const style = getComputedStyle(el)
      const fg = toHex(ctx, style.color)
      const bg = toHex(ctx, style.backgroundColor)
      return { pair, ratio: fg && bg ? contrastRatio(fg, bg) : null }
    })
    onMeasure({ target, rows })
  }, [pairs, target, onMeasure])
  return (
    <div ref={ref} aria-hidden="true" className="sr-only">
      {pairs.map((p) => (
        <span key={p.id} data-probe={p.id} style={{ color: `var(${p.fg})`, backgroundColor: `var(${p.bg})` }} />
      ))}
    </div>
  )
}

function ContrastReport({ report }: { report: Report | null }) {
  return (
    <Panel title="Contraste ao vivo" description={report ? `Medido na prévia candidata. Alvo ${report.target === 'AAA' ? 'AAA (7:1)' : 'AA (4,5:1)'}.` : 'Medindo a prévia…'}>
      {report && (
        <ul className="flex flex-col divide-y divide-border">
          {report.rows.map(({ pair, ratio }) => {
            const ok = ratio !== null && ratio >= pair.min
            return (
              <li key={pair.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>{pair.label}</span>
                <span className="flex items-center gap-2">
                  <span className="tabular font-semibold">{ratio === null ? '—' : `${ratio.toFixed(2).replace('.', ',')}:1`}</span>
                  {ratio === null ? (
                    <Badge tone="neutral">Sem leitura</Badge>
                  ) : ok ? (
                    <Badge tone="success" icon={<CheckCircle2 aria-hidden="true" />}>
                      Passa
                    </Badge>
                  ) : (
                    <Badge tone="danger" icon={<XCircle aria-hidden="true" />}>
                      Abaixo do alvo
                    </Badge>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
