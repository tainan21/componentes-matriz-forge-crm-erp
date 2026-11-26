import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Architecture boundaries, enforced on every test run (cheap: plain import scanning).
 *
 *  suite   → shared shell and company composition. Never imports a product's screens.
 *  crm     → the CRM product. Uses the suite; never imports ERP screens (the ERP is not its parent).
 *  domain  → pure rules. Never imports screens or React; may read mock TYPES only.
 *  packages/matrizlib → the design system. Never imports app code (`@/…`).
 */

const SRC = fileURLToPath(new URL('.', import.meta.url))
const PACKAGES = fileURLToPath(new URL('../../../../packages/matrizlib', import.meta.url))

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (name === 'node_modules' || name.startsWith('.')) return []
    if (statSync(full).isDirectory()) return files(full)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

function imports(file: string): { spec: string; typeOnly: boolean }[] {
  const src = readFileSync(file, 'utf8')
  return [...src.matchAll(/^import\s+(type\s+)?[^'"]*?from\s+'([^']+)'/gm)].map((m) => ({ spec: m[2], typeOnly: Boolean(m[1]) }))
}

function violations(dir: string, rule: (spec: string, typeOnly: boolean) => boolean): string[] {
  return files(dir).flatMap((f) =>
    imports(f)
      .filter((i) => rule(i.spec, i.typeOnly))
      .map((i) => `${relative(SRC, f)} → ${i.spec}`),
  )
}

describe('architecture boundaries', () => {
  it('the suite layer does not depend on any product screen', () => {
    expect(violations(join(SRC, 'screens/suite'), (s) => s.startsWith('@/screens/erp') || s.startsWith('@/screens/crm'))).toEqual([])
  })

  it('the CRM never imports ERP screens (separate product, shared suite)', () => {
    expect(violations(join(SRC, 'screens/crm'), (s) => s.startsWith('@/screens/erp'))).toEqual([])
  })

  it('domain stays pure: no screens, no React, mock types only', () => {
    expect(violations(join(SRC, 'domain'), (s, typeOnly) => s.startsWith('@/screens') || s === 'react' || (s.startsWith('@/mocks') && !typeOnly))).toEqual([])
  })

  it('the design system never imports app code', () => {
    expect(violations(PACKAGES, (s) => s.startsWith('@/'))).toEqual([])
  })

  // ERP × CRM: one owner per entity. Each domain only reaches the other app through events/ports.
  it('domain/crm never imports ERP screens, domain/erp never imports CRM screens', () => {
    expect(violations(join(SRC, 'domain/crm'), (s) => s.startsWith('@/screens/erp'))).toEqual([])
    expect(violations(join(SRC, 'domain/erp'), (s) => s.startsWith('@/screens/crm'))).toEqual([])
  })

  it('the ERP screens never import CRM screens (the CRM reaches the ERP only through the suite)', () => {
    expect(violations(join(SRC, 'screens/erp'), (s) => s.startsWith('@/screens/crm'))).toEqual([])
  })

  /**
   * Mass sending (campaigns, broadcasts, bulk templates) is one-to-many and belongs to the ERP,
   * with consent, suppression and cost. The CRM is one-to-one: nothing in screens/crm may send in
   * bulk. Comments are stripped so the rule can be documented in the code it protects.
   */
  it('no mass sending in screens/crm', () => {
    const BULK = /\b(bulk\w*|broadcast\w*|massSend\w*|sendCampaign\w*|campaign\.send|sendBulk\w*|disparo em massa|disparar para todos)\b/i
    const offenders = files(join(SRC, 'screens/crm')).flatMap((f) => {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
      const hit = code.match(BULK)
      return hit ? [`${relative(SRC, f)} → ${hit[0]}`] : []
    })
    expect(offenders).toEqual([])
  })
})
