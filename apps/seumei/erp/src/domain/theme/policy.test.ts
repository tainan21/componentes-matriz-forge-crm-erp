import { describe, expect, it } from 'vitest'
import { contrastRatio, dominantColors, suggestThemesFromColors } from './color'
import { DEFAULT_POLICY, type AppearanceLook, compactPersonal, companyLook, decodeLookCookie, encodeLookCookie, resolveLook, sanitizePolicy, suggestThemesForBusiness } from './policy'

const company: AppearanceLook = { theme: 'grafite', colorMode: 'light', layout: 'standard', motion: 'system' }

describe('aparência: empresa + pessoa', () => {
  it('sem override, herda o padrão da empresa', () => {
    const r = resolveLook({ company, policy: DEFAULT_POLICY, personal: null })
    expect(r.look).toEqual(company)
    expect(r.hasPersonal).toBe(false)
    expect(r.source.theme).toBe('company')
  })
  it('override pessoal vale só para a pessoa e só no que ela mudou', () => {
    const r = resolveLook({ company, policy: DEFAULT_POLICY, personal: { colorMode: 'dark' } })
    expect(r.look).toEqual({ ...company, colorMode: 'dark' })
    expect(r.source).toMatchObject({ theme: 'company', colorMode: 'personal' })
  })
  it('mudança do padrão da empresa não sobrescreve o override permitido', () => {
    const personal = { theme: 'barro' }
    const after = resolveLook({ company: { ...company, theme: 'linho' }, policy: DEFAULT_POLICY, personal })
    expect(after.look.theme).toBe('barro')
    const heir = resolveLook({ company: { ...company, theme: 'linho' }, policy: DEFAULT_POLICY, personal: null })
    expect(heir.look.theme).toBe('linho')
  })
  it('tema removido da lista volta ao padrão com motivo claro', () => {
    const policy = sanitizePolicy({ ...DEFAULT_POLICY, allowedThemes: ['grafite', 'linho'] }, company)
    const r = resolveLook({ company, policy, personal: { theme: 'bloco' } })
    expect(r.look.theme).toBe('grafite')
    expect(r.conflicts[0]).toMatchObject({ field: 'theme', value: 'bloco' })
    expect(r.conflicts[0].reason).toMatch(/Bloco/)
  })
  it('aparência pessoal desligada: todos seguem a empresa, mas reduzir animações continua valendo', () => {
    const r = resolveLook({ company, policy: { ...DEFAULT_POLICY, allowPersonal: false }, personal: { theme: 'barro', motion: 'reduced' } })
    expect(r.look.theme).toBe('grafite')
    expect(r.look.motion).toBe('reduced')
  })
  it('padrão da empresa e seu modo ficam sempre liberados', () => {
    const p = sanitizePolicy({ ...DEFAULT_POLICY, allowedThemes: ['linho'], allowedModes: ['dark'] }, company)
    expect(p.allowedThemes).toContain('grafite')
    expect(p.allowedModes).toEqual(['light', 'dark'])
  })
  it('valores iguais ao padrão são descartados para continuar herdando', () => {
    expect(compactPersonal({ theme: 'grafite', colorMode: 'dark' }, company)).toEqual({ colorMode: 'dark' })
    expect(compactPersonal({ theme: 'grafite' }, company)).toBeNull()
  })
  it('legado madrugada continua lido como Balcão escuro', () => {
    expect(companyLook({ theme: 'madrugada', colorMode: 'light', layout: 'compact' })).toMatchObject({ theme: 'balcao', colorMode: 'dark' })
  })
  it('cookie anti-flash só vale para a mesma empresa e para temas registrados', () => {
    const raw = encodeLookCookie('cmp_1', { ...company, colorMode: 'dark' })
    expect(decodeLookCookie(raw, 'cmp_1')?.colorMode).toBe('dark')
    expect(decodeLookCookie(raw, 'cmp_2')).toBeNull()
    expect(decodeLookCookie(encodeURIComponent('{"c":"cmp_1","t":"inexistente","m":"dark","d":"standard"}'), 'cmp_1')).toBeNull()
    expect(decodeLookCookie('lixo', 'cmp_1')).toBeNull()
  })
})

describe('sugestões explicáveis', () => {
  it('perfil sugere temas com justificativa e sempre inclui alto contraste', () => {
    const s = suggestThemesForBusiness('CONSTRUCTION', 'RETAIL')
    expect(s[0].theme).toBe('usina')
    expect(s.at(-1)?.theme).toBe('contraste')
    for (const x of s) expect(x.reason.length).toBeGreaterThan(10)
  })
  it('logo azul sugere temas de ação azul, com motivo e paleta', () => {
    const blue = new Uint8ClampedArray(Array.from({ length: 100 }, () => [36, 81, 199, 255]).flat())
    const colors = dominantColors(blue)
    expect(colors).toHaveLength(1)
    const ranked = suggestThemesFromColors(colors)
    expect(['grafite', 'bloco', 'sobrado']).toContain(ranked[0].theme.id)
    expect(ranked[0].reason).toMatch(/azul/)
    expect(ranked[0].palette[0].hex).toBe(colors[0].hex)
  })
  it('fundo branco e transparência são ignorados', () => {
    const px = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 0, 200, 30, 40, 255])
    expect(dominantColors(px).map((c) => c.hex)).toEqual(['#c81e28'])
  })
  it('contraste segue a fórmula WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
  })
})
