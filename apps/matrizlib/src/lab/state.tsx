'use client'

import { Blocks, Component, LayoutTemplate, MonitorSmartphone, Palette, Sparkles, type LucideIcon } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { recipeVars, type ColorMode, type ThemeRecipe } from '@matriz/themes'

export type LabSection = 'inicio' | 'design-systems' | 'componentes' | 'telas' | 'exemplos' | 'studio'

export const SECTIONS: { id: LabSection; label: string; short: string; hint: string; icon: LucideIcon }[] = [
  { id: 'inicio', label: 'Introdução', short: 'Docs', hint: 'Visão geral da biblioteca', icon: Sparkles },
  { id: 'componentes', label: 'Componentes', short: 'Componentes', hint: 'Catálogo e variações', icon: Component },
  { id: 'design-systems', label: 'Design Systems', short: 'Temas', hint: 'Identidades, tokens e temas', icon: Palette },
  { id: 'telas', label: 'Telas', short: 'Telas', hint: 'Dashboards, onboarding e mais', icon: MonitorSmartphone },
  { id: 'exemplos', label: 'Exemplos & Templates', short: 'Blocos', hint: 'Composições reutilizáveis', icon: LayoutTemplate },
  { id: 'studio', label: 'Studio', short: 'Studio', hint: 'Crie o seu sistema', icon: Blocks },
]

const SECTION_IDS = new Set<string>(SECTIONS.map((s) => s.id))

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
  }
}

/** Hash routing keeps every view linkable without touching the host app's routes. */
export function useLabRoute() {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => '',
  )
  const [rawSection, sub = null] = decodeURIComponent(hash).split(/[./]/)
  const section: LabSection = SECTION_IDS.has(rawSection) ? (rawSection as LabSection) : 'inicio'
  const navigate = useCallback((next: LabSection, nextSub?: string) => {
    // "." separator keeps the hash a valid CSS selector; the preview runtime querySelector()s every hash ("a/b" throws).
    const hash = `#${nextSub ? `${next}.${nextSub}` : next}`
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    window.scrollTo({ top: 0 })
  }, [])
  return { section, sub, navigate }
}

/* ---------- Preview settings shared by every canvas (seed of the future Studio) ---------- */

export type Density = 'standard' | 'compact'

/** Theme id used by the toolbar when the Studio recipe is applied to every preview. */
export const STUDIO_THEME = 'studio'
/** Base theme under a Studio recipe: recipe vars override its tokens. */
const STUDIO_BASE = 'forno'

interface PreviewState {
  theme: string
  mode: ColorMode
  density: Density
  custom: ThemeRecipe | null
  setTheme: (t: string) => void
  setMode: (m: ColorMode) => void
  setDensity: (d: Density) => void
  setCustom: (r: ThemeRecipe | null) => void
}

const PreviewCtx = createContext<PreviewState | null>(null)

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState('balcao')
  const [mode, setMode] = useState<ColorMode>('system')
  const [density, setDensity] = useState<Density>('standard')
  const [custom, setCustom] = useState<ThemeRecipe | null>(null)
  const value = useMemo(() => ({ theme, mode, density, custom, setTheme, setMode, setDensity, setCustom }), [theme, mode, density, custom])
  return <PreviewCtx.Provider value={value}>{children}</PreviewCtx.Provider>
}

export function usePreview() {
  const ctx = useContext(PreviewCtx)
  if (!ctx) throw new Error('usePreview must be used inside <PreviewProvider>')
  return ctx
}

/** Resolves the ThemeScope props for a theme id, expanding the Studio recipe when selected. */
export function useScopeTheme(themeOverride?: string): { theme: string; style?: CSSProperties } {
  const { theme, custom } = usePreview()
  const id = themeOverride ?? theme
  if (id === STUDIO_THEME && custom) return { theme: STUDIO_BASE, style: recipeVars(custom) as CSSProperties }
  return { theme: id === STUDIO_THEME ? 'balcao' : id }
}
