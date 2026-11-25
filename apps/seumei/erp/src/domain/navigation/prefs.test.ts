import { describe, expect, it } from 'vitest'
import { sanitizeChrome, CHROME_REV, DEFAULT_CHROME } from '@/domain/theme/shell'
import { assignItem, moveGroup, navPrefsFor, organizeNav, sanitizeNavPrefs, togglePinned } from './prefs'

const menu = [
  { id: 'sell', label: 'Vender', items: [{ id: 'pos' }, { id: 'orders' }] },
  { id: 'manage', label: 'Gerir', items: [{ id: 'finance' }, { id: 'reports' }] },
]

describe('navigation prefs', () => {
  it('falls back to legacy company pins for members who never customized', () => {
    const ui = { pinned: ['orders'], collapsedGroups: ['manage'], nav: { m2: { pinned: [], collapsedGroups: [], groups: [] } } }
    expect(navPrefsFor(ui, 'm1').pinned).toEqual(['orders'])
    expect(navPrefsFor(ui, 'm2').pinned).toEqual([])
  })

  it("one member's change never touches another's", () => {
    const ui = { pinned: [], collapsedGroups: [], nav: {} as Record<string, ReturnType<typeof sanitizeNavPrefs>> }
    ui.nav.a = togglePinned(navPrefsFor(ui, 'a'), 'finance')
    expect(navPrefsFor(ui, 'a').pinned).toEqual(['finance'])
    expect(navPrefsFor(ui, 'b').pinned).toEqual([])
  })

  it('sanitizes: unique ids, one owner per item, trimmed labels, bounded count', () => {
    const p = sanitizeNavPrefs({
      groups: [
        { id: 'g1', label: '  Dia a dia  ', items: ['pos', 'pos', 'finance'] },
        { id: 'g1', label: 'dup', items: [] },
        { id: 'g2', label: '', items: ['finance', 'reports'] },
      ],
    })
    expect(p.groups.map((g) => g.id)).toEqual(['g1', 'g2'])
    expect(p.groups[0]).toMatchObject({ label: 'Dia a dia', items: ['pos', 'finance'] })
    expect(p.groups[1]).toMatchObject({ label: 'Meu grupo', items: ['reports'] })
  })

  it('custom groups come first, move items, and hide when nothing is available', () => {
    const out = organizeNav(menu, [
      { id: 'mine', label: 'Meu dia', items: ['finance', 'kitchen', 'pos'] },
      { id: 'ghost', label: 'Só indisponíveis', items: ['kitchen'] },
    ])
    expect(out.map((g) => g.id)).toEqual(['custom:mine', 'sell', 'manage'])
    expect(out[0].items.map((i) => i.id)).toEqual(['finance', 'pos'])
    expect(out[1].items.map((i) => i.id)).toEqual(['orders'])
  })

  it('unavailable ids stay stored and come back when available again', () => {
    const custom = [{ id: 'mine', label: 'Meu dia', items: ['kitchen', 'pos'] }]
    expect(organizeNav(menu, custom)[0].items.map((i) => i.id)).toEqual(['pos'])
    const withKitchen = [{ ...menu[0], items: [...menu[0].items, { id: 'kitchen' }] }, menu[1]]
    expect(organizeNav(withKitchen, custom)[0].items.map((i) => i.id)).toEqual(['kitchen', 'pos'])
  })

  it('reorders groups and keeps one owner when assigning', () => {
    const gs = [
      { id: 'a', label: 'A', items: ['pos'] },
      { id: 'b', label: 'B', items: [] },
    ]
    expect(moveGroup(gs, 'b', -1).map((g) => g.id)).toEqual(['b', 'a'])
    expect(moveGroup(gs, 'a', -1)).toBe(gs)
    const moved = assignItem(gs, 'b', 'pos')
    expect(moved[0].items).toEqual([])
    expect(moved[1].items).toEqual(['pos'])
  })
})

describe('chrome defaults', () => {
  it('migrates old preferences to left apps rail and responsive menu defaults, then respects new choices', () => {
    expect(sanitizeChrome({ apps: 'pinned', sidebar: 'pinned', appsSide: 'right', sidebarPresentation: 'expanded' })).toMatchObject({
      apps: 'smart', sidebar: 'smart', appsSide: 'left', sidebarPresentation: 'overlay', rev: CHROME_REV,
    })
    expect(sanitizeChrome({ apps: 'pinned', sidebar: 'pinned', appsSide: 'right', sidebarPresentation: 'expanded', rev: CHROME_REV })).toMatchObject({
      apps: 'pinned', sidebar: 'pinned', appsSide: 'right', sidebarPresentation: 'expanded',
    })
    expect(DEFAULT_CHROME).toMatchObject({ apps: 'smart', sidebar: 'smart', appsSide: 'left', sidebarPresentation: 'overlay' })
  })

  it('keeps other saved choices and validates presentation', () => {
    const c = sanitizeChrome({ appsSide: 'right', topbar: 'pinned', sidebarPresentation: 'overlay', rev: CHROME_REV })
    expect(c).toMatchObject({ appsSide: 'right', topbar: 'pinned', sidebarPresentation: 'overlay' })
    expect(sanitizeChrome({ sidebarPresentation: 'weird' as never, rev: CHROME_REV }).sidebarPresentation).toBe('overlay')
  })
})
