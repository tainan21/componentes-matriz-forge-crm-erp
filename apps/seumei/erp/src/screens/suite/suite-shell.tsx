'use client'

import { usePathname } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import type { AppId } from '@/domain/apps/registry'
import { useMediaQuery } from '@matriz/react-utils'
import { AppRail, type BottomNavItem, MOBILE_NAV_RESERVE, MobileBottomNav, NavSheet, type SidebarNavGroup, SkipLink, SmartSidebar, useSidebarDock, WorkspaceShell } from '@matriz/shells'
import { ThemeScope } from '@matriz/themes'
import { useAppearance, useChrome, useShellLook } from './appearance'
import { useAppEntries } from './app-entries'
import { CompanySwitcher } from './company-switcher'
import { useNavPrefs } from './nav-prefs'

/**
 * The SeuMei shell, shared by every app (ERP, CRM…). It owns the frame and the person's chrome
 * preferences (fixed/automatic menu, apps bar side, contrast menu, pins and collapsed groups), so
 * moving between apps keeps the same habits. Each app brings its own menu, top bar and bottom nav:
 * the frame is inherited, the content is not.
 */
export function SuiteShell({
  app,
  groups,
  topbar,
  bottomNav,
  sidebarFooter,
  sheetLabel,
  rail,
  children,
}: {
  app: AppId
  /** Desktop compact rail replacing the menu (CRM WhatsApp experience). Mobile keeps the sheet. */
  rail?: ReactNode
  groups: SidebarNavGroup[]
  /** The app's own top bar. Receives `openMenu` for the mobile menu button. */
  topbar: (ctx: { openMenu: () => void }) => ReactNode
  /** Mobile bottom navigation (up to 5 items). Receives `openMenu` for the "Menu" slot. */
  bottomNav: (ctx: { openMenu: () => void }) => BottomNavItem[]
  /** Footer of the side menu; `rail` is true when the menu rests as the icon rail. */
  sidebarFooter?: (rail: boolean) => ReactNode
  sheetLabel?: string
  children: ReactNode
}) {
  const pathname = usePathname()
  const [sheetOpen, setSheetOpen] = useState(false)
  const { look: shellLook } = useShellLook()
  const { mine } = useAppearance()
  const { chrome, set: setChrome } = useChrome()
  const apps = useAppEntries(app)
  const nav = useNavPrefs()
  // Tablets and small laptops: the menu rests as the icon rail and opens over the content
  // (never pushes it), and the apps menu goes smart, so the page keeps its width. The saved
  // preferences are left untouched and apply again on wide screens.
  const compactScreen = useMediaQuery('(max-width: 1279px)')
  const sidebarPinned = !compactScreen && chrome.sidebar === 'pinned'
  const sidebarPresentation = compactScreen ? 'overlay' : chrome.sidebarPresentation
  const appsMode = compactScreen ? 'smart' : chrome.apps
  const openMenu = () => setSheetOpen(true)

  const sidebar = (variant: 'desktop' | 'sheet') => (
    <SmartSidebar
      variant={variant}
      header={<SidebarHeader variant={variant} />}
      groups={groups}
      pathname={pathname}
      collapsed={false}
      onCollapsedChange={() => {}}
      pinned={nav.prefs.pinned}
      onTogglePin={nav.togglePin}
      collapsedGroups={nav.prefs.collapsedGroups}
      onToggleGroup={nav.toggleGroup}
      onNavigate={() => setSheetOpen(false)}
      footer={sidebarFooter ? <SidebarFooterSlot variant={variant} render={sidebarFooter} /> : undefined}
    />
  )

  return (
    <>
      <SkipLink />
      <WorkspaceShell
        sidebarPinned={sidebarPinned}
        onSidebarPinnedChange={(p) => setChrome({ sidebar: p ? 'pinned' : 'smart' })}
        sidebarPresentation={sidebarPresentation}
        sidebarLocked={compactScreen}
        appRail={
          <AppRail
            apps={apps}
            side={chrome.appsSide}
            onSideChange={(appsSide) => setChrome({ appsSide })}
            mode={appsMode}
            // On compact screens the bar is always automático; the saved choice applies again on wide ones.
            onModeChange={compactScreen ? undefined : (m) => setChrome({ apps: m })}
          />
        }
        appRailSide={chrome.appsSide}
        appRailMode={appsMode}
        appRailInset={chrome.topbarSide === 'bottom' ? 64 : 0}
        sidebarRail={rail}
        sidebar={
          shellLook.sidebar === 'contrast' ? (
            // A dark-mode copy of the current theme, scoped to the menu: contrast in any theme/mode.
            <ThemeScope theme={mine.look.theme} mode="dark" density={mine.look.layout} className="h-full">
              {sidebar('desktop')}
            </ThemeScope>
          ) : (
            sidebar('desktop')
          )
        }
        topbar={topbar({ openMenu })}
        bottomNav={<MobileBottomNav items={bottomNav({ openMenu })} variant={chrome.mobileNav} labels={chrome.mobileLabels} />}
        mobileNavReserve={MOBILE_NAV_RESERVE[chrome.mobileNav]}
      >
        {children}
      </WorkspaceShell>
      <NavSheet open={sheetOpen} onOpenChange={setSheetOpen} label={sheetLabel}>
        {sidebar('sheet')}
      </NavSheet>
    </>
  )
}

/** Header / footer read the dock state themselves: they render inside the desktop SidebarDock. */
function SidebarHeader({ variant }: { variant: 'desktop' | 'sheet' }) {
  const dock = useSidebarDock()
  const switcher = <CompanySwitcher collapsed={variant === 'desktop' && Boolean(dock?.rail)} />
  return variant === 'sheet' ? <div className="pr-10">{switcher}</div> : switcher
}

function SidebarFooterSlot({ variant, render }: { variant: 'desktop' | 'sheet'; render: (rail: boolean) => ReactNode }) {
  const dock = useSidebarDock()
  return <>{render(variant === 'desktop' && Boolean(dock?.rail))}</>
}
