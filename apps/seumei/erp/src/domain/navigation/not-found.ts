/**
 * Smart 404: ranks known destinations against a missing path. Pure and deterministic so the
 * same broken URL always suggests the same places (testable, no network, no AI call).
 */
export interface RouteCandidate {
  href: string
  label: string
  group?: string
  keywords?: string
}

export interface RouteSuggestion extends RouteCandidate {
  score: number
  reason: 'typo' | 'segment' | 'keyword' | 'parent'
}

const ALIASES: Record<string, string> = {
  pedido: 'orders', pedidos: 'orders', vendas: 'orders', produto: 'products', produtos: 'products', catalogo: 'products',
  cliente: 'customers', clientes: 'customers', contatos: 'customers', estoque: 'stock', financeiro: 'finance', caixa: 'cash-register',
  config: 'settings', configuracoes: 'settings', equipe: 'team', membros: 'members', relatorio: 'reports', relatorios: 'reports',
  agenda: 'agenda', loja: 'store', funil: 'pipeline', tarefas: 'tasks', suporte: 'support', links: 'links', os: 'work-orders',
  ordens: 'work-orders', telemetria: 'telemetry', aplicativos: 'apps', apps: 'apps', fornecedores: 'suppliers', compras: 'purchases',
}

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/-]+/g, '')

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

const similarity = (a: string, b: string) => (a && b ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 0)

export function suggestRoutes(missingPath: string, candidates: RouteCandidate[], limit = 4): RouteSuggestion[] {
  const segments = normalize(missingPath).split('/').filter(Boolean)
  const tail = segments.slice(1).map((s) => ALIASES[s] ?? s)
  const tailPath = tail.join('/')
  const out: RouteSuggestion[] = []

  for (const c of candidates) {
    const cSeg = normalize(c.href).split('/').filter(Boolean).slice(1)
    const cPath = cSeg.join('/')
    if (!cPath && !tail.length) continue
    let score = 0
    let reason: RouteSuggestion['reason'] = 'segment'

    if (cPath && tailPath) {
      const whole = similarity(tailPath, cPath)
      if (whole >= 0.6) {
        score = whole
        reason = 'typo'
      }
    }
    const first = tail[0]
    if (first && cSeg[0]) {
      const seg = similarity(first, cSeg[0])
      if (seg > score) {
        score = seg * 0.92
        reason = seg === 1 ? 'parent' : 'typo'
      }
    }
    const words = normalize(`${c.label} ${c.keywords ?? ''}`).split(/[\s/-]+/).filter((w) => w.length > 2)
    for (const t of tail) {
      for (const w of words) {
        const s = t.length > 2 && (w.startsWith(t) || t.startsWith(w)) ? 0.8 : similarity(t, w) * 0.75
        if (s > score) {
          score = s
          reason = 'keyword'
        }
      }
    }
    if (score >= 0.5) out.push({ ...c, score, reason })
  }

  const seen = new Set<string>()
  return out
    .sort((a, b) => b.score - a.score || a.href.length - b.href.length)
    .filter((s) => (seen.has(s.href) ? false : (seen.add(s.href), true)))
    .slice(0, limit)
}

export function filterRoutes(query: string, candidates: RouteCandidate[], limit = 8): RouteCandidate[] {
  const q = normalize(query.trim())
  if (!q) return []
  return candidates.filter((c) => normalize(`${c.label} ${c.keywords ?? ''} ${c.group ?? ''} ${c.href}`).includes(q)).slice(0, limit)
}
