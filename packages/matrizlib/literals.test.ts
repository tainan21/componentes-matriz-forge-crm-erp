import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Rule 1 of the grammar spec: MatrizLib components never use literal radius, shadow, duration or
 * hex color — only semantic or component tokens, so every grammar can restyle them.
 *
 * Allowlist (data, not components): the tint registry and the recipe generator ARE the source of
 * color, so they legitimately hold hex values. CSS token files are where tokens are defined.
 */
const ROOT = fileURLToPath(new URL('.', import.meta.url))
const ALLOW = new Set(['themes/src/registry.ts', 'themes/src/recipe.ts'])
const RULES: [string, RegExp][] = [
  ['rounded-[…]', /rounded-(?:[a-z]{1,2}-)?\[(?!var\()/],
  ['shadow-[…]', /shadow-\[(?!var\()/],
  ['duration literal', /duration-(?:\d|\[\d)/],
  ['hex color', /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9])/],
]

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (name === 'node_modules' || name.startsWith('.')) return []
    if (statSync(full).isDirectory()) return sources(full)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

describe('MatrizLib sem literais de estilo', () => {
  it('nenhum rounded-[, shadow-[, duration- ou #hex literal nos componentes', () => {
    const hits = sources(ROOT).flatMap((file) => {
      const rel = relative(ROOT, file).split('\\').join('/')
      if (ALLOW.has(rel)) return []
      return readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => RULES.filter(([, re]) => re.test(line)).map(([name]) => `${rel}:${i + 1} ${name}`))
    })
    expect(hits).toEqual([])
  })
})
