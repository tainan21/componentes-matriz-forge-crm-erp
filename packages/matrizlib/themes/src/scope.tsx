import type { CSSProperties, HTMLAttributes } from 'react'
import { type ColorMode, themeVars } from './registry'

export interface ThemeScopeProps extends HTMLAttributes<HTMLDivElement> {
  theme: string
  mode: ColorMode
  density?: 'standard' | 'compact'
}

/**
 * Renders children with a different theme/mode/density than the document, without touching <html>.
 * Relies on the `[data-theme-scope]` contract in @matriz/tokens/css. Use for previews and pickers.
 */
export function ThemeScope({ theme, mode, density = 'standard', className, children, style, ...rest }: ThemeScopeProps) {
  return (
    <div {...rest} style={{ ...(themeVars(theme) as CSSProperties), ...style }} data-theme-scope={theme} data-mode-scope={mode} data-density-scope={density} className={['bg-background text-foreground', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  )
}
