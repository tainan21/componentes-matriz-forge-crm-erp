import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Anton, Archivo_Narrow, Atkinson_Hyperlegible, Bricolage_Grotesque, Caveat, Fraunces, Geist, Geist_Mono, Syne } from 'next/font/google'
import { getSystemPreferences } from '@/domain/theme/preferences'
import { themeVars } from '@matriz/themes'
import './globals.css'

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap' })
const serif = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' })
const sans = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
// Grammar fonts: declared, never preloaded. The browser only downloads a family the active grammar uses.
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap', preload: false })
const narrow = Archivo_Narrow({ subsets: ['latin'], variable: '--font-archivo-narrow', display: 'swap', preload: false })
const syne = Syne({ subsets: ['latin'], variable: '--font-syne', display: 'swap', preload: false })
const atkinson = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-atkinson', display: 'swap', preload: false })
const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--font-anton', display: 'swap', preload: false })
const caveat = Caveat({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-caveat', display: 'swap', preload: false })

export const metadata: Metadata = {
  title: { default: 'SeuMei', template: '%s · SeuMei' },
  description: 'O sistema para quem empreende de verdade: pedidos, estoque, produção, clientes e financeiro num só lugar.',
  generator: 'v0.app',
  applicationName: 'SeuMei ERP',
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export async function generateViewport(): Promise<Viewport> {
  const prefs = await getSystemPreferences()
  return {
    colorScheme: prefs.colorScheme === 'light dark' ? 'light dark' : prefs.colorScheme,
    themeColor:
      prefs.colorMode === 'system'
        ? [
            { media: '(prefers-color-scheme: light)', color: prefs.background },
            { media: '(prefers-color-scheme: dark)', color: prefs.backgroundDark },
          ]
        : prefs.background,
  }
}

/**
 * The look attributes on <html> have exactly one owner after hydration: AppearanceSync on the client.
 * The server only paints the first frame through this blocking script (it runs once, during HTML
 * parsing, and never again on soft navigations or revalidations). Rendering them as React props
 * instead made every layout re-render reconcile <html> back to whatever the cookie said at request
 * time — the theme "snapped back" and AppearanceSync, whose deps had not changed, never re-applied.
 */
function firstPaintScript(prefs: Awaited<ReturnType<typeof getSystemPreferences>>): string {
  const attrs: Record<string, string> = {
    theme: prefs.theme,
    grammar: prefs.grammar,
    mode: prefs.colorMode,
    density: prefs.layout,
    topbar: prefs.shell.topbar,
    sidebar: prefs.shell.sidebar,
    cards: prefs.shell.cards,
    canvas: prefs.shell.canvas,
    fx: prefs.shell.fx,
  }
  if (prefs.motion === 'reduced') attrs.motion = 'reduced'
  const payload = JSON.stringify({ a: attrs, s: prefs.colorScheme, v: themeVars(prefs.theme) }).replace(/</g, '\\u003c')
  return `(function(p){var d=document.documentElement;for(var k in p.a)d.dataset[k]=p.a[k];for(var v in p.v)d.style.setProperty(v,p.v[v]);d.style.colorScheme=p.s})(${payload})`
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const prefs = await getSystemPreferences()
  return (
    <html lang={prefs.language} suppressHydrationWarning className={`${display.variable} ${sans.variable} ${serif.variable} ${mono.variable} ${narrow.variable} ${syne.variable} ${atkinson.variable} ${anton.variable} ${caveat.variable} bg-background`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: firstPaintScript(prefs) }} />
      </head>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
