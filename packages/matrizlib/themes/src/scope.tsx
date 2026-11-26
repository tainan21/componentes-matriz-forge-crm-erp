'use client'

import { type CSSProperties, type HTMLAttributes, useSyncExternalStore } from 'react'
import { DEFAULT_GRAMMAR, type GrammarId, normalizeGrammar, type VoicePack, voiceOf } from './grammar'
import { type ColorMode, themeVars } from './registry'

export interface ThemeScopeProps extends HTMLAttributes<HTMLDivElement> {
  theme: string
  mode: ColorMode
  density?: 'standard' | 'compact'
  /** Grammar of the scope. Omitted = the tint finishes the shape (Balcão contract). */
  grammar?: GrammarId
}

/**
 * Renders children with a different grammar/theme/mode/density than the document, without touching
 * <html>. Relies on the `[data-theme-scope]` + `[data-grammar-scope]` contracts in @matriz/tokens/css.
 */
export function ThemeScope({ theme, mode, density = 'standard', grammar, className, children, style, ...rest }: ThemeScopeProps) {
  return (
    <div
      {...rest}
      style={{ ...(themeVars(theme) as CSSProperties), ...style }}
      data-theme-scope={theme}
      data-mode-scope={mode}
      data-density-scope={density}
      data-grammar-scope={grammar}
      className={['bg-background text-foreground', className].filter(Boolean).join(' ')}
    >
      {children}
    </div>
  )
}

function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-grammar'] })
  return () => obs.disconnect()
}

/** Active grammar of the document (reads `html[data-grammar]`, painted before hydration). */
export function useGrammarId(): GrammarId {
  return useSyncExternalStore(
    subscribe,
    () => normalizeGrammar(document.documentElement.dataset.grammar, { allowLocked: true }),
    () => DEFAULT_GRAMMAR,
  )
}

/** Microcopy of the active grammar: success, error, empty and confirmation lines. */
export function useVoice(): VoicePack {
  return voiceOf(useGrammarId())
}

type VoiceLine = { [K in keyof VoicePack]: VoicePack[K] extends string ? K : never }[keyof VoicePack]

/** A fixed system line of the active grammar, usable from server components (client island). */
export function Voice({ line }: { line: VoiceLine }) {
  return useVoice()[line]
}
