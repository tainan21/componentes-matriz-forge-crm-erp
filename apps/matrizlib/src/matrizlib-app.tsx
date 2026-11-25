'use client'

import { useState, type CSSProperties } from 'react'
import { ToastProvider } from '@matriz/blocks'
import { cn } from '@matriz/react-utils'
import { APP_RAIL_WIDTH, AppRail, type AppRailSide, type AppSwitcherEntry, type EdgeMode, SkipLink, SmartDock, SmartEdge } from '@matriz/shells'
import { ThemeScope } from '@matriz/themes'
import { DocsFooter, DocsHeader, DocsMobileNav, DocsSidebar } from './lab/nav'
import { PreviewProvider, useLabRoute, usePreview, useScopeTheme } from './lab/state'
import { ComponentsSection } from './sections/components'
import { DesignSystemsSection } from './sections/design-systems'
import { ExamplesSection } from './sections/examples'
import { OverviewSection } from './sections/overview'
import { ScreensSection } from './sections/screens'
import { StudioSection } from './sections/studio'

export interface MatrizLibAppProps {
  /** Ecosystem apps provided by the host; MatrizLib marks itself as current. */
  apps: AppSwitcherEntry[]
}

export function MatrizLibApp({ apps }: MatrizLibAppProps) {
  return (
    <PreviewProvider>
      <ToastProvider>
        <LabShell apps={apps} />
      </ToastProvider>
    </PreviewProvider>
  )
}

/** Neutral, ink-on-paper frame so the documentation never competes with the previews. */
const NEUTRAL_FRAME = 'linho'
const HEADER_HEIGHT = '3.5rem'

/**
 * Documentation layout: apps bar on the far left, sticky header, page tree on the left and
 * the page in the middle. The frame stays neutral by default and can adopt the preview system.
 */
function LabShell({ apps }: MatrizLibAppProps) {
  const { section, sub, navigate } = useLabRoute()
  const preview = usePreview()
  const scope = useScopeTheme()
  const [frameFollows, setFrameFollows] = useState(false)
  const [appsSide, setAppsSide] = useState<AppRailSide>('left')
  const [appsMode, setAppsMode] = useState<EdgeMode>('pinned')
  const [menuOpen, setMenuOpen] = useState(false)

  const rail = <AppRail apps={apps} side={appsSide} onSideChange={setAppsSide} mode={appsMode} onModeChange={setAppsMode} />
  const frame = frameFollows ? scope : { theme: NEUTRAL_FRAME }
  const fullBleed = section === 'studio'

  return (
    <ThemeScope theme={frame.theme} style={frame.style} mode={preview.mode} className="min-h-dvh bg-background font-sans text-foreground">
      <SkipLink />
      <div className="flex min-h-dvh">
        {appsSide === 'left' && (
          <SmartEdge side="left" mode={appsMode} width={APP_RAIL_WIDTH} label="Menu de apps" shell="apps">
            {rail}
          </SmartEdge>
        )}
        <div className="flex min-w-0 flex-1 flex-col" style={{ '--lab-top': HEADER_HEIGHT } as CSSProperties}>
          <DocsHeader section={section} onNavigate={navigate} onOpenMenu={() => setMenuOpen(true)} frameFollows={frameFollows} onFrameFollowsChange={setFrameFollows} />
          <div className="flex min-w-0 flex-1">
            {!fullBleed && <DocsSidebar section={section} sub={sub} onNavigate={navigate} />}
            <main id="conteudo" tabIndex={-1} className={cn('flex min-w-0 flex-1 flex-col outline-none', appsSide === 'bottom' && appsMode === 'pinned' && 'md:pb-24')}>
              <div key={`${section}.${sub ?? ''}`} className="animate-page-in flex min-w-0 flex-1 flex-col motion-reduce:animate-none">
                {section === 'inicio' && <OverviewSection onNavigate={navigate} />}
                {section === 'design-systems' && <DesignSystemsSection selected={sub} onNavigate={navigate} />}
                {section === 'componentes' && <ComponentsSection category={sub} onNavigate={navigate} />}
                {section === 'telas' && <ScreensSection screen={sub} onNavigate={navigate} />}
                {section === 'exemplos' && <ExamplesSection onNavigate={navigate} />}
                {section === 'studio' && <StudioSection onNavigate={navigate} />}
              </div>
              <DocsFooter />
            </main>
          </div>
        </div>
        {appsSide === 'right' && (
          <SmartEdge side="right" mode={appsMode} width={APP_RAIL_WIDTH} label="Menu de apps" shell="apps">
            {rail}
          </SmartEdge>
        )}
        {appsSide === 'bottom' && (
          <SmartDock mode={appsMode} label="Menu de apps" shell="apps">
            {rail}
          </SmartDock>
        )}
      </div>
      <DocsMobileNav open={menuOpen} onOpenChange={setMenuOpen} section={section} sub={sub} onNavigate={navigate} />
    </ThemeScope>
  )
}
