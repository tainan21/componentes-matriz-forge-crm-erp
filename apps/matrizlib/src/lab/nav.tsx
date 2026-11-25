'use client'

import { ArrowUpRight, Menu as MenuIcon, Monitor, Moon, Paintbrush, Search, Sun } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { CommandPalette, Drawer, type CommandItem } from '@matriz/blocks'
import { Kbd, Tooltip } from '@matriz/primitives'
import { cn, useHotkey } from '@matriz/react-utils'
import { findTheme, visibleThemes, type ColorMode } from '@matriz/themes'
import { COMPONENT_CATEGORIES } from '../sections/components'
import { SCREENS } from '../sections/screens'
import { SECTIONS, STUDIO_THEME, usePreview, type LabSection } from './state'

type Navigate = (s: LabSection, sub?: string) => void

interface NavItem {
  label: string
  section: LabSection
  sub?: string
  badge?: string
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const SCREEN_ORDER = ['Dashboards', 'Operação', 'Comércio', 'Fluxos']

/** The whole library at a glance, the way component docs list every page in the sidebar. */
const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Começando',
    items: [
      { label: 'Introdução', section: 'inicio' },
      { label: 'Design Systems', section: 'design-systems' },
      { label: 'Studio', section: 'studio', badge: 'Beta' },
      { label: 'Exemplos & Templates', section: 'exemplos' },
    ],
  },
  {
    title: 'Componentes',
    items: [{ label: 'Visão geral', section: 'componentes' }, ...COMPONENT_CATEGORIES.map((c) => ({ label: c.label, section: 'componentes' as const, sub: c.id, badge: c.isNew ? 'Novo' : undefined }))],
  },
  {
    title: 'Telas',
    items: [...SCREENS].sort((a, b) => SCREEN_ORDER.indexOf(a.group) - SCREEN_ORDER.indexOf(b.group)).map((s) => ({ label: s.group === 'Dashboards' ? `Dashboard ${s.label.toLowerCase()}` : s.label, section: 'telas' as const, sub: s.id })),
  },
]

function isActive(item: NavItem, section: LabSection, sub: string | null) {
  if (item.section !== section) return false
  if (section === 'telas') return item.sub === (sub ?? SCREENS[0].id)
  if (section === 'componentes') return (item.sub ?? null) === (COMPONENT_CATEGORIES.some((c) => c.id === sub) ? sub : null)
  return true
}

/** Text-only tree shared by the desktop sidebar and the mobile drawer. */
function NavTree({ section, sub, onNavigate }: { section: LabSection; sub: string | null; onNavigate: Navigate }) {
  return (
    <div className="flex flex-col gap-6">
      {NAV_GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-1">
          <h4 className="px-2 pb-1 text-xs font-semibold text-foreground">{g.title}</h4>
          <ul className="flex flex-col gap-px">
            {g.items.map((item) => {
              const active = isActive(item, section, sub)
              return (
                <li key={`${item.section}-${item.sub ?? 'root'}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.section, item.sub)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.badge && (
                      <span className="rounded border border-border px-1 font-mono text-[10px] leading-4 text-muted-foreground">{item.badge}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

function PreviewSystemCard({ onNavigate }: { onNavigate: Navigate }) {
  const preview = usePreview()
  const current = preview.theme === STUDIO_THEME ? null : findTheme('seumei', preview.theme)
  const colors = current ? [current.swatch.accent, current.swatch.support, current.swatchDark.background] : [preview.custom?.seed ?? 'var(--primary)']
  return (
    <button
      type="button"
      onClick={() => onNavigate('design-systems', current?.id)}
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-card p-2.5 text-left outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex -space-x-1.5" aria-hidden="true">
        {colors.map((c, i) => (
          <span key={i} className="size-4 rounded-full ring-2 ring-card" style={{ background: c }} />
        ))}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{current?.label ?? 'Meu sistema'}</span>
        <span className="truncate text-xs text-muted-foreground">Sistema das prévias</span>
      </span>
    </button>
  )
}

/** Desktop sidebar: sticky under the header, scrolls on its own. */
export function DocsSidebar({ section, sub, onNavigate }: { section: LabSection; sub: string | null; onNavigate: Navigate }) {
  return (
    <aside aria-label="Navegação da MatrizLib" className="sticky top-(--lab-top) hidden h-[calc(100dvh-var(--lab-top))] w-64 shrink-0 flex-col border-r border-border lg:flex">
      <nav className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6">
        <NavTree section={section} sub={sub} onNavigate={onNavigate} />
      </nav>
      <div className="shrink-0 border-t border-border p-4">
        <PreviewSystemCard onNavigate={onNavigate} />
      </div>
    </aside>
  )
}

/** Phones and tablets: the same tree inside a drawer. */
export function DocsMobileNav({ open, onOpenChange, section, sub, onNavigate }: { open: boolean; onOpenChange: (o: boolean) => void; section: LabSection; sub: string | null; onNavigate: Navigate }) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title="MatrizLib" description="Componentes, temas e telas" width="sm">
      <div className="flex flex-col gap-6">
        <NavTree
          section={section}
          sub={sub}
          onNavigate={(s, k) => {
            onOpenChange(false)
            onNavigate(s, k)
          }}
        />
        <PreviewSystemCard
          onNavigate={(s, k) => {
            onOpenChange(false)
            onNavigate(s, k)
          }}
        />
      </div>
    </Drawer>
  )
}

const MODE_NEXT: Record<ColorMode, ColorMode> = { light: 'dark', dark: 'system', system: 'light' }
const MODE_META: Record<ColorMode, { label: string; icon: typeof Sun }> = {
  light: { label: 'Claro', icon: Sun },
  dark: { label: 'Escuro', icon: Moon },
  system: { label: 'Sistema', icon: Monitor },
}

/** Sticky header: brand, top-level areas, ⌘K search and appearance controls. */
export function DocsHeader({
  section,
  onNavigate,
  onOpenMenu,
  frameFollows,
  onFrameFollowsChange,
}: {
  section: LabSection
  onNavigate: Navigate
  onOpenMenu: () => void
  frameFollows: boolean
  onFrameFollowsChange: (f: boolean) => void
}) {
  const preview = usePreview()
  const [paletteOpen, setPaletteOpen] = useState(false)
  useHotkey('k', () => setPaletteOpen((o) => !o), { mod: true, allowInFields: true })
  const ModeIcon = MODE_META[preview.mode].icon

  const items = useMemo<CommandItem[]>(
    () => [
      ...SECTIONS.map((s) => ({ id: `s-${s.id}`, group: 'Páginas', label: s.label, hint: s.hint, icon: <s.icon aria-hidden="true" />, onRun: () => onNavigate(s.id) })),
      ...COMPONENT_CATEGORIES.map((c) => ({ id: `c-${c.id}`, group: 'Componentes', label: c.label, hint: c.description, onRun: () => onNavigate('componentes', c.id) })),
      ...SCREENS.map((s) => ({ id: `t-${s.id}`, group: 'Telas', label: s.label, hint: `${s.group} · ${s.description}`, onRun: () => onNavigate('telas', s.id) })),
      ...visibleThemes().map((t) => ({
        id: `d-${t.id}`,
        group: 'Design Systems',
        label: t.label,
        hint: t.personality ?? t.description,
        keywords: 'tema sistema',
        icon: <span className="size-3.5 rounded-full ring-1 ring-border" style={{ background: t.swatch.accent }} />,
        onRun: () => {
          preview.setTheme(t.id)
          onNavigate('design-systems', t.id)
        },
      })),
    ],
    [onNavigate, preview],
  )

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/80 backdrop-blur-lg">
        <div className="flex h-14 items-center gap-2 px-4 md:px-6">
          <span className="lg:hidden">
            <HeaderIcon label="Abrir navegação" onClick={onOpenMenu}>
              <MenuIcon aria-hidden="true" />
            </HeaderIcon>
          </span>
          <button type="button" onClick={() => onNavigate('inicio')} className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="MatrizLib, início">
            <MatrixMark />
            <span className="text-[15px] font-semibold tracking-tight">
              matriz<span className="text-muted-foreground">/ui</span>
            </span>
          </button>
          <nav aria-label="Áreas" className="ml-4 hidden items-center gap-0.5 md:flex">
            {SECTIONS.map((s) => {
              const active = s.id === section
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onNavigate(s.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'h-8 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {s.short}
                </button>
              )
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-keyshortcuts="Control+K Meta+K"
              className="hidden h-8 w-56 items-center gap-2 rounded-md border border-border bg-muted/50 pl-2.5 pr-1.5 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:flex lg:w-64"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-left">Buscar na documentação…</span>
              <Kbd>⌘K</Kbd>
            </button>
            <span className="sm:hidden">
              <HeaderIcon label="Buscar" onClick={() => setPaletteOpen(true)}>
                <Search aria-hidden="true" />
              </HeaderIcon>
            </span>
            <span className="mx-1.5 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <HeaderIcon label={`Modo de cor: ${MODE_META[preview.mode].label}. Trocar para ${MODE_META[MODE_NEXT[preview.mode]].label.toLowerCase()}`} onClick={() => preview.setMode(MODE_NEXT[preview.mode])}>
              <ModeIcon aria-hidden="true" />
            </HeaderIcon>
            <HeaderIcon label={frameFollows ? 'Interface segue o sistema da prévia' : 'Aplicar o sistema da prévia à interface'} pressed={frameFollows} onClick={() => onFrameFollowsChange(!frameFollows)}>
              <Paintbrush aria-hidden="true" />
            </HeaderIcon>
          </div>
        </div>
      </header>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={items} placeholder="Buscar páginas, componentes, telas e sistemas…" />
    </>
  )
}

function HeaderIcon({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip content={label} side="bottom">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        className={cn(
          'flex size-8 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4',
          pressed ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
      >
        {children}
      </button>
    </Tooltip>
  )
}

export function DocsFooter() {
  return (
    <footer className="border-t border-border">
      <div className="flex flex-col gap-2 px-4 py-6 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:px-6">
        <p className="text-pretty">
          MatrizLib · a mesma base de código do SeuMei ERP. Dados das prévias são fictícios.
        </p>
        <a href="/erp/dashboard" className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
          Ver em produção no ERP
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </footer>
  )
}

/** 3×3 matrix mark: the "matriz" that every product grid grows from. */
export function MatrixMark({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-5 shrink-0 grid-cols-3 gap-[2px]', className)} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={cn('rounded-[1.5px]', i === 0 || i === 4 || i === 8 ? 'bg-foreground' : 'bg-foreground/25')} />
      ))}
    </span>
  )
}
