/**
 * @matriz/intake — contract for bringing components, screens, themes and tokens from an existing
 * system (e.g. the isolated gym app) into MatrizLib without copying business logic into it.
 *
 * Flow: scan (automatic inventory) → manifest (human decisions, versioned in git) → adapters
 * (one PR per layer: tokens → themes → primitives → blocks → shells → product-ui).
 * The manifest is the single source of truth for "what came from where and why".
 */
import { z } from 'zod'

/** Where a piece lands. Mirrors the MatrizLib layers; `product-ui/<produto>` keeps vocabulary per product. */
export const LAYERS = ['tokens', 'themes', 'primitives', 'blocks', 'shells', 'ui', 'product-ui', 'app'] as const
export type Layer = (typeof LAYERS)[number]

/**
 * reuse       — MatrizLib already has it; the source switches to the Matriz component.
 * adapt       — same idea, different API: write a thin adapter, keep the Matriz API.
 * promote     — new generic piece: enters MatrizLib (business-agnostic, props + slots).
 * keep-local  — business rule or one-off screen: stays in the source app (`app` / `product-ui`).
 * drop        — duplicate or dead code.
 */
export const DECISIONS = ['reuse', 'adapt', 'promote', 'keep-local', 'drop'] as const
export type Decision = (typeof DECISIONS)[number]

export const TokenMappingSchema = z.object({
  source: z.string().min(1),
  value: z.string().optional(),
  /** Existing MatrizLib token (e.g. --primary) or a proposed new one (status "new"). */
  target: z.string().regex(/^--[a-z0-9-]+$/).nullable(),
  status: z.enum(['mapped', 'new', 'drop', 'review']),
  note: z.string().optional(),
})

export const ComponentEntrySchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  layer: z.enum(LAYERS),
  decision: z.enum(DECISIONS),
  /** Matriz export it maps to (reuse/adapt) or the export it will become (promote). */
  matrizTarget: z.string().nullable(),
  /** Business words found in the code (aluno, plano, treino…). Non-empty blocks a "promote". */
  businessTerms: z.array(z.string()),
  /** UI libraries it depends on (radix, mui…): migration cost signal. */
  uiDeps: z.array(z.string()),
  note: z.string().optional(),
})

export const ImportManifestSchema = z
  .object({
    version: z.literal(1),
    source: z.object({
      name: z.string().min(1),
      framework: z.string(),
      styling: z.array(z.string()),
      scannedAt: z.string(),
    }),
    /** Product vocabulary namespace for product-ui (e.g. "academia"). */
    product: z.string().regex(/^[a-z0-9-]+$/),
    tokens: z.array(TokenMappingSchema),
    components: z.array(ComponentEntrySchema),
    themes: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string(), seed: z.string().optional(), note: z.string().optional() })),
  })
  .superRefine((m, ctx) => {
    m.components.forEach((c, i) => {
      if (c.decision === 'promote' && c.businessTerms.length > 0 && c.layer !== 'product-ui')
        ctx.addIssue({ code: 'custom', path: ['components', i], message: `${c.name}: tem termos de negócio (${c.businessTerms.join(', ')}). Promova para product-ui/${m.product} ou extraia a regra antes.` })
      if ((c.decision === 'reuse' || c.decision === 'adapt') && !c.matrizTarget)
        ctx.addIssue({ code: 'custom', path: ['components', i, 'matrizTarget'], message: `${c.name}: diga qual componente da MatrizLib substitui este.` })
    })
    m.tokens.forEach((t, i) => {
      if (t.status === 'mapped' && !t.target) ctx.addIssue({ code: 'custom', path: ['tokens', i, 'target'], message: `${t.source}: token mapeado sem destino.` })
    })
  })

export type TokenMapping = z.infer<typeof TokenMappingSchema>
export type ComponentEntry = z.infer<typeof ComponentEntrySchema>
export type ImportManifest = z.infer<typeof ImportManifestSchema>

/* ---------- Heuristics used by the scanner (pure, tested) ---------- */

/** Names MatrizLib already exports, by layer. Kept small and explicit; extend when the lib grows. */
export const MATRIZ_CATALOG: Record<string, { layer: Layer; target: string }> = {
  button: { layer: 'primitives', target: '@matriz/primitives Button' },
  input: { layer: 'primitives', target: '@matriz/primitives Input' },
  select: { layer: 'primitives', target: '@matriz/primitives Select' },
  checkbox: { layer: 'primitives', target: '@matriz/primitives Checkbox' },
  switch: { layer: 'primitives', target: '@matriz/primitives Switch' },
  badge: { layer: 'primitives', target: '@matriz/primitives Badge' },
  avatar: { layer: 'primitives', target: '@matriz/primitives Avatar' },
  tooltip: { layer: 'primitives', target: '@matriz/primitives Tooltip' },
  field: { layer: 'primitives', target: '@matriz/primitives Field' },
  progress: { layer: 'primitives', target: '@matriz/primitives Progress' },
  skeleton: { layer: 'primitives', target: '@matriz/primitives Skeleton' },
  tabs: { layer: 'blocks', target: '@matriz/blocks Tabs' },
  dialog: { layer: 'blocks', target: '@matriz/blocks Dialog' },
  modal: { layer: 'blocks', target: '@matriz/blocks Dialog' },
  drawer: { layer: 'blocks', target: '@matriz/blocks Drawer' },
  sheet: { layer: 'blocks', target: '@matriz/blocks Drawer' },
  popover: { layer: 'blocks', target: '@matriz/blocks Popover' },
  menu: { layer: 'blocks', target: '@matriz/blocks Menu' },
  dropdown: { layer: 'blocks', target: '@matriz/blocks Menu' },
  toast: { layer: 'blocks', target: '@matriz/blocks useToast' },
  table: { layer: 'blocks', target: '@matriz/blocks DataTable' },
  datatable: { layer: 'blocks', target: '@matriz/blocks DataTable' },
  panel: { layer: 'blocks', target: '@matriz/blocks Panel' },
  card: { layer: 'blocks', target: '@matriz/blocks Panel' },
  pageheader: { layer: 'blocks', target: '@matriz/blocks PageHeader' },
  commandpalette: { layer: 'blocks', target: '@matriz/blocks CommandPalette' },
  chart: { layer: 'blocks', target: '@matriz/blocks/charts' },
  sidebar: { layer: 'shells', target: '@matriz/shells SmartSidebar' },
  topbar: { layer: 'shells', target: '@matriz/shells SmartTopBar' },
  header: { layer: 'shells', target: '@matriz/shells SmartTopBar' },
  bottomnav: { layer: 'shells', target: '@matriz/shells MobileBottomNav' },
  layout: { layer: 'shells', target: '@matriz/shells WorkspaceShell' },
  emptystate: { layer: 'ui', target: '@matriz/ui EmptyState' },
  statcard: { layer: 'ui', target: '@matriz/ui StatCard' },
  kpi: { layer: 'ui', target: '@matriz/ui StatCard' },
  timeline: { layer: 'ui', target: '@matriz/ui Timeline' },
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Matches by suffix too: "MemberCard" → card, "PlanDialog" → dialog. Longest key wins. */
export function catalogMatch(componentName: string): { key: string; layer: Layer; target: string } | null {
  const n = normName(componentName)
  let best: string | null = null
  for (const key of Object.keys(MATRIZ_CATALOG)) if ((n === key || n.endsWith(key)) && (!best || key.length > best.length)) best = key
  return best ? { key: best, ...MATRIZ_CATALOG[best] } : null
}

const SCREEN_PATH = /(^|\/)(app|pages|screens|views|routes)\//

/** Draft decision for a scanned component. The human confirms or overrides it in the manifest. */
export function classifyComponent(input: { name: string; path: string; businessTerms: string[] }): Pick<ComponentEntry, 'layer' | 'decision' | 'matrizTarget'> {
  const match = catalogMatch(input.name)
  const isScreen = SCREEN_PATH.test(input.path) || /(Page|Screen|View)$/.test(input.name)
  if (isScreen) return { layer: 'app', decision: 'keep-local', matrizTarget: null }
  if (match) {
    const exact = normName(input.name) === match.key
    // "Button" → reuse; "MemberCard" → a card with business content: adapt (compose Panel) in product-ui.
    if (exact) return { layer: match.layer, decision: 'reuse', matrizTarget: match.target }
    return { layer: input.businessTerms.length ? 'product-ui' : match.layer, decision: 'adapt', matrizTarget: match.target }
  }
  if (input.businessTerms.length) return { layer: 'product-ui', decision: 'keep-local', matrizTarget: null }
  return { layer: 'blocks', decision: 'promote', matrizTarget: null }
}

/** Role keywords → MatrizLib semantic token. Order matters: more specific first. */
const TOKEN_ROLES: [RegExp, string][] = [
  [/primary-?(fg|foreground|text|contrast)/, '--primary-foreground'],
  [/(primary|brand|accent-?main)/, '--primary'],
  [/(destructive|danger|error)/, '--destructive'],
  [/success/, '--success'],
  [/warning/, '--warning'],
  [/info/, '--info'],
  [/muted-?(fg|foreground|text)|text-?(muted|secondary)/, '--muted-foreground'],
  [/muted|subtle/, '--muted'],
  [/(card|surface|paper)/, '--card'],
  [/(popover|overlay)/, '--popover'],
  [/(border|divider|stroke)/, '--border'],
  [/(ring|focus)/, '--ring'],
  [/(sidebar|nav)-?(bg|background)?$/, '--sidebar'],
  [/(fg|foreground|text|ink)/, '--foreground'],
  [/(bg|background|canvas)/, '--background'],
  [/radius|rounded/, '--radius'],
]

/** Proposes a target for a source CSS variable; only returns tokens that exist in `known`. */
export function mapToken(source: string, known: ReadonlySet<string>): Pick<TokenMapping, 'target' | 'status'> {
  const name = source.replace(/^--/, '').toLowerCase()
  if (known.has(`--${name}`)) return { target: `--${name}`, status: 'mapped' }
  for (const [re, target] of TOKEN_ROLES) if (re.test(name) && known.has(target)) return { target, status: 'review' }
  return { target: null, status: 'new' }
}

/** Domain words that must not leak into generic layers. Extend per product. */
export const DEFAULT_BUSINESS_TERMS = ['aluno', 'alunos', 'treino', 'matricula', 'matrícula', 'mensalidade', 'plano', 'academia', 'personal', 'checkin', 'check-in', 'modalidade', 'turma', 'avaliacao', 'avaliação', 'pedido', 'cardapio', 'cardápio', 'cozinha', 'estoque', 'cliente']

export function findBusinessTerms(code: string, terms: readonly string[] = DEFAULT_BUSINESS_TERMS): string[] {
  const lower = code.toLowerCase()
  // Unicode-aware boundaries: \b treats "í" as a non-word char, so "matrícula" would never match.
  return terms.filter((t) => new RegExp(`(?<![\\p{L}\\p{N}_])${t}(?![\\p{L}\\p{N}_])`, 'u').test(lower))
}
