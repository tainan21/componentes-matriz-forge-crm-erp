import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = __dirname
const SKIP = new Set(['node_modules', 'dist'])

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return []
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return path.endsWith('.tsx') ? [path] : []
  })
}

describe('Fonte de efeito só em títulos', () => {
  it('números (tabular) nunca usam font-display', () => {
    const offenders = files(ROOT).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, n: i + 1 }))
        .filter(({ line }) => /className="[^"]*\btabular\b[^"]*\bfont-display\b|className="[^"]*\bfont-display\b[^"]*\btabular\b/.test(line))
        .map(({ n }) => `${file.replace(ROOT, '')}:${n}`),
    )
    expect(offenders, 'use font-data para números').toEqual([])
  })
})
