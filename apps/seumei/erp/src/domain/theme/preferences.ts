import 'server-only'
import { cookies } from 'next/headers'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'
import { type ColorMode, DEFAULT_GRAMMAR, DEFAULT_THEME, type GrammarId, type MotionPreference, type SystemPreferences, findTheme, normalizeAppearance, normalizeGrammar, swatchFor } from '@matriz/themes'
import { LOOK_COOKIE, companyLook, decodeLookCookie, lookBase } from './policy'
import { DEFAULT_SHELL, GRAMMAR_COOKIE, SHELL_COOKIE, type ShellLook, decodeGrammarCookie, decodeShellCookie } from './shell'

export interface ResolvedPreferences extends Required<SystemPreferences> {
  colorScheme: 'light' | 'dark' | 'light dark'
  background: string
  backgroundDark: string
  /** `personal` when the first paint uses the member's mirrored look (cookie) instead of the company default. */
  source: 'company' | 'personal' | 'global'
  shell: ShellLook
  /** Effective grammar mirrored by the client (cookie). Missing or unknown = Balcão. */
  grammar: GrammarId
}

/**
 * First-paint appearance. Company default comes from the onboarding snapshot; a member's personal
 * look is mirrored by the client into a cookie (AppearanceSync) so the server renders it without a flash.
 * The client re-resolves against the policy after hydration, so a stale cookie can only last one paint.
 */
export async function getSystemPreferences(): Promise<ResolvedPreferences> {
  let prefs: Required<SystemPreferences> = { theme: DEFAULT_THEME.theme, layout: 'standard', language: 'pt-BR', colorMode: 'light', motion: 'system' }
  let source: ResolvedPreferences['source'] = 'global'
  let shell: ShellLook = DEFAULT_SHELL
  let grammar: GrammarId = DEFAULT_GRAMMAR
  try {
    const ctx = await getCompanyContext()
    const snapshot = repository.load(ctx.companyId)
    if (snapshot) {
      prefs = {
        theme: snapshot.setup.appearance.theme,
        layout: snapshot.setup.appearance.layout,
        language: snapshot.setup.localization.language,
        colorMode: snapshot.setup.appearance.colorMode,
        motion: 'system',
      }
      source = 'company'
      const jar = await cookies()
      const personal = decodeLookCookie(jar.get(LOOK_COOKIE)?.value, ctx.companyId, lookBase(companyLook(snapshot.setup.appearance)))
      shell = decodeShellCookie(jar.get(SHELL_COOKIE)?.value, ctx.companyId) ?? DEFAULT_SHELL
      grammar = normalizeGrammar(decodeGrammarCookie(jar.get(GRAMMAR_COOKIE)?.value, ctx.companyId))
      if (personal) {
        prefs = { ...prefs, theme: personal.theme, colorMode: personal.colorMode, layout: personal.layout, motion: personal.motion as MotionPreference }
        source = 'personal'
      }
    }
  } catch {
    // No company session yet: defaults apply.
  }
  const normalized = normalizeAppearance(prefs.theme, prefs.colorMode as ColorMode)
  const theme = findTheme(DEFAULT_THEME.themeSystem, normalized.theme) ? normalized.theme : DEFAULT_THEME.theme
  const mode = normalized.colorMode
  return {
    ...prefs,
    theme,
    colorMode: mode,
    colorScheme: mode === 'system' ? 'light dark' : mode,
    background: swatchFor(theme, mode === 'dark' ? 'dark' : 'light').background,
    backgroundDark: swatchFor(theme, 'dark').background,
    source,
    shell,
    grammar,
  }
}
