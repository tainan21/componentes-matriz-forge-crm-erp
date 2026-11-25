/**
 * Draft inventory of an existing system, ready to become a MatrizLib import manifest.
 *
 *   pnpm matriz:scan <path-do-sistema> [--product academia] [--out docs/intake/academia.json]
 *
 * Read-only: it never writes into the scanned project. Output is a DRAFT: every "review"
 * token and every component decision is a suggestion for a human to confirm in the PR.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { type ComponentEntry, type ImportManifest, type TokenMapping, classifyComponent, findBusinessTerms, mapToken } from './contract.ts'

const IGNORE = new Set(['node_modules', '.next', 'dist', 'build', '.git', 'coverage', '.turbo', 'out'])
const CODE = new Set(['.tsx', '.jsx', '.ts', '.js', '.vue', '.svelte'])
const STYLE = new Set(['.css', '.scss'])
const UI_LIBS = ['@radix-ui', '@base-ui', '@mui', 'antd', '@chakra-ui', '@headlessui', 'react-bootstrap', 'primereact', '@mantine', 'shadcn', 'vuetify']

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (IGNORE.has(name)) continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (CODE.has(extname(p)) || STYLE.has(extname(p))) out.push(p)
  }
  return out
}

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i > -1 ? process.argv[i + 1] : undefined
}

const root = resolve(process.argv[2] ?? '.')
const product = arg('--product') ?? 'produto'
const outFile = arg('--out')
const here = new URL('.', import.meta.url).pathname
const matrizCss = readFileSync(join(here, '../../tokens/css/seumei.css'), 'utf8')
const known = new Set([...matrizCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]))

const files = walk(root)
const vars = new Map<string, string>()
const hexCount = new Map<string, number>()
const components: ComponentEntry[] = []
const styling = new Set<string>()
let framework = 'desconhecido'

for (const f of files) {
  const code = readFileSync(f, 'utf8')
  const rel = relative(root, f)
  if (STYLE.has(extname(f)) || /<style/.test(code)) {
    for (const m of code.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;}{]+)/g)) if (!vars.has(m[1])) vars.set(m[1], m[2].trim())
    if (/@tailwind|@import\s+['"]tailwindcss/.test(code)) styling.add('tailwind')
  }
  for (const m of code.matchAll(/#[0-9a-fA-F]{6}\b/g)) hexCount.set(m[0].toLowerCase(), (hexCount.get(m[0].toLowerCase()) ?? 0) + 1)
  if (!CODE.has(extname(f))) continue
  if (/from ['"]next/.test(code)) framework = 'next'
  else if (framework === 'desconhecido' && /from ['"]react/.test(code)) framework = 'react'
  else if (extname(f) === '.vue') framework = 'vue'
  if (/className=/.test(code)) styling.add('className')
  if (/styled-components|@emotion/.test(code)) styling.add('css-in-js')
  const uiDeps = UI_LIBS.filter((lib) => code.includes(`'${lib}`) || code.includes(`"${lib}`))
  const names = new Set([...code.matchAll(/export\s+(?:default\s+)?(?:function|const)\s+([A-Z][A-Za-z0-9]*)/g)].map((m) => m[1]))
  for (const name of names) {
    const businessTerms = findBusinessTerms(code)
    components.push({ name, path: rel, businessTerms, uiDeps, ...classifyComponent({ name, path: rel, businessTerms }) })
  }
}

const tokens: TokenMapping[] = [...vars].map(([source, value]) => ({ source, value, ...mapToken(source, known) }))
const manifest: ImportManifest = {
  version: 1,
  source: { name: root.split('/').at(-1) ?? 'sistema', framework, styling: [...styling], scannedAt: new Date().toISOString() },
  product,
  tokens,
  components,
  // Most frequent hard-coded colors: candidates for a theme seed (palette → ThemeRecipe).
  themes: [{ id: product, label: product, seed: [...hexCount].sort((a, b) => b[1] - a[1])[0]?.[0], note: `Cores fixas mais usadas: ${[...hexCount].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([h, n]) => `${h}×${n}`).join(', ') || 'nenhuma'}` }],
}

const summary = {
  arquivos: files.length,
  componentes: components.length,
  porDecisao: Object.fromEntries(['reuse', 'adapt', 'promote', 'keep-local'].map((d) => [d, components.filter((c) => c.decision === d).length])),
  tokens: { total: tokens.length, mapeados: tokens.filter((t) => t.status === 'mapped').length, revisar: tokens.filter((t) => t.status === 'review').length, novos: tokens.filter((t) => t.status === 'new').length },
  coresFixas: hexCount.size,
}

const json = JSON.stringify(manifest, null, 2)
if (outFile) writeFileSync(resolve(outFile), `${json}\n`)
else process.stdout.write(`${json}\n`)
process.stderr.write(`\nResumo: ${JSON.stringify(summary, null, 2)}\n`)
