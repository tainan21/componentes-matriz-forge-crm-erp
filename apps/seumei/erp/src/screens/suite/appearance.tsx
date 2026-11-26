'use client'

import { useEffect, useRef } from 'react'
import { capabilitiesOf } from '@/domain/erp/permissions'
import {
  type AppearanceLook,
  type AppearancePolicy,
  EMPTY_APPEARANCE_STORE,
  LOOK_COOKIE,
  type PersonalLook,
  type ResolvedLook,
  compactPersonal,
  companyLook,
  encodeLookCookie,
  lookBase,
  resolveLook,
  sanitizePolicy,
} from '@/domain/theme/policy'
import { type ChromePrefs, GRAMMAR_COOKIE, SHELL_COOKIE, type ShellLook, applyShellLook, cookieAttrs, encodeGrammarCookie, encodeShellCookie, sanitizeChrome, sanitizeShell } from '@/domain/theme/shell'
import { useErp, useErpActions } from '@/mocks/store'
import { useToast } from '@matriz/blocks'
import { type ColorMode, type GrammarId, applyGrammar, grammarForTheme, normalizeGrammar } from '@matriz/themes'
import { applyLookWithReveal } from '@/screens/theme-reveal'
import { useExperience } from './experience'

const MODE_ORDER: ColorMode[] = ['light', 'dark', 'system']

/**
 * Single entry point for ERP appearance inside the shell: company default (snapshot),
 * policy and personal looks (mock repository). Use inside <StoreGate>.
 */
export function useAppearance() {
  const state = useErp()
  const actions = useErpActions()
  const { snapshot, savePreferences, busy } = useExperience()
  const store = state.appearance ?? EMPTY_APPEARANCE_STORE
  const company = companyLook(snapshot.setup.appearance)
  const policy = sanitizePolicy(store.policy, company)
  const memberId = state.currentMemberId
  const member = state.members.find((m) => m.id === memberId)
  const canManage = member ? capabilitiesOf(member).has('settings.manage') : false
  const resolveFor = (id: string): ResolvedLook => resolveLook({ company, policy, personal: store.personal[id] })
  const mine = resolveFor(memberId)

  const setPersonal = (look: PersonalLook | null) => actions.setPersonalLook(memberId, look ? compactPersonal(look, company) : null)

  return {
    company,
    policy,
    mine,
    memberId,
    canManage,
    busy,
    personalOf: (id: string): PersonalLook | null => store.personal[id] ?? null,
    resolveFor,
    setPersonal,
    saveCompany(look: Pick<AppearanceLook, 'theme' | 'colorMode' | 'layout'>) {
      savePreferences({ theme: look.theme, colorMode: look.colorMode, layout: look.layout })
    },
    setPolicy(next: AppearancePolicy) {
      actions.setAppearancePolicy(sanitizePolicy(next, company))
    },
    /** Topbar / ⌘K quick toggle: personal when allowed, company default for admins otherwise. */
    quickMode: (() => {
      const modes = MODE_ORDER.filter((m) => policy.allowedModes.includes(m))
      const current = mine.look.colorMode
      const next = modes[(modes.indexOf(current) + 1) % modes.length] ?? current
      const target: 'personal' | 'company' | null = modes.length < 2 ? null : policy.allowPersonal ? 'personal' : canManage ? 'company' : null
      return {
        current,
        next,
        target,
        run() {
          if (target === 'personal')
            actions.setPersonalLook(memberId, (cur) => {
              const now = resolveLook({ company, policy, personal: cur }).look.colorMode
              const after = modes[(modes.indexOf(now) + 1) % modes.length] ?? now
              return compactPersonal({ ...(cur ?? {}), colorMode: after }, company)
            })
          else if (target === 'company') savePreferences({ colorMode: next })
        },
        /** Direct light/dark choice (topbar sun/moon), respecting the same policy target. */
        setMode(mode: ColorMode) {
          if (!modes.includes(mode)) return
          if (target === 'personal') actions.setPersonalLook(memberId, (cur) => compactPersonal({ ...(cur ?? {}), colorMode: mode }, company))
          else if (target === 'company') savePreferences({ colorMode: mode })
        },
      }
    })(),
  }
}

/** Personal shell look (topbar, side menu, cards, canvas, effects, shortcuts) of the current member. */
export function useShellLook() {
  const state = useErp()
  const actions = useErpActions()
  const memberId = state.currentMemberId
  const stored = state.ui.shell?.[memberId] ?? null
  const look = sanitizeShell(stored)
  return {
    look,
    customized: stored !== null,
    set: (patch: Partial<ShellLook>) => actions.setShellLook(memberId, sanitizeShell({ ...look, ...patch })),
    reset: () => actions.setShellLook(memberId, null),
  }
}

/**
 * Grammar of the current member: personal override (when the policy allows personal looks) over the
 * company default over Balcão. Locked grammars are never accepted from storage.
 */
export function useGrammar() {
  const state = useErp()
  const actions = useErpActions()
  const { policy, canManage, company: companyAppearance } = useAppearance()
  const memberId = state.currentMemberId
  // No explicit company grammar yet: the company's design system decides (Balcão for frozen themes).
  const stored = state.ui.grammar?.company
  const company = stored ? normalizeGrammar(stored) : grammarForTheme(companyAppearance.theme)
  const personalRaw = state.ui.grammar?.personal?.[memberId]
  const personal = policy.allowPersonal && personalRaw ? normalizeGrammar(personalRaw) : null
  return {
    company,
    personal,
    effective: (personal ?? company) as GrammarId,
    canPersonal: policy.allowPersonal,
    canManage,
    setPersonal: (id: GrammarId | null) => actions.setGrammar('personal', memberId, id),
    setCompany: (id: GrammarId) => actions.setGrammar('company', memberId, id),
  }
}

/** Smart chrome behavior of the current member: which panels are pinned and where the apps menu lives. */
export function useChrome() {
  const state = useErp()
  const actions = useErpActions()
  const memberId = state.currentMemberId
  const chrome = sanitizeChrome(state.ui.chrome?.[memberId])
  return {
    chrome,
    set: (patch: Partial<ChromePrefs>) => actions.setChrome(memberId, sanitizeChrome({ ...chrome, ...patch })),
  }
}

/**
 * Applies the effective look of the current member to <html> and mirrors it in a cookie so the
 * next server render paints it immediately. Personal choices invalidated by the policy fall back
 * to the company default with a one-time explanation.
 */
export function AppearanceSync({ themeOverride, grammarOverride }: { themeOverride?: string; grammarOverride?: GrammarId } = {}) {
  const { mine, company } = useAppearance()
  const { effective: grammar } = useGrammar()
  const base = lookBase(company)
  const { look: shell } = useShellLook()
  const shellKey = encodeShellCookie('', shell)
  const { snapshot } = useExperience()
  const { toast } = useToast()
  const language = snapshot.setup.localization.language
  const companyId = snapshot.company.id
  const { theme, colorMode, layout, motion } = mine.look
  const conflictKey = mine.conflicts.map((c) => `${c.field}:${c.value}`).join('|')
  const announced = useRef<string>('')

  // The cookie always mirrors the *effective* look (not only personal overrides): every server
  // render of <html> — first paint, refresh or revalidation — then matches what the client applied,
  // so React never reconciles the attributes back to a stale theme.
  // An app-owned override (the locked `wppcrm` of the CRM WhatsApp experience) only paints the DOM:
  // the cookie keeps the person's real look, so other apps never inherit the override.
  const applied = themeOverride ?? theme
  useEffect(() => {
    applyLookWithReveal({ theme: applied, colorMode, layout, language, motion })
    document.cookie = `${LOOK_COOKIE}=${encodeLookCookie(companyId, { theme, colorMode, layout, motion }, base)}; ${cookieAttrs(31536000)}`
  }, [applied, theme, colorMode, layout, motion, language, companyId, base])

  // Same contract as the theme: an app-owned grammar (WhatsApp) only paints; the cookie keeps the real one.
  const paintedGrammar = grammarOverride ?? grammar
  useEffect(() => {
    applyGrammar(paintedGrammar)
    document.cookie = `${GRAMMAR_COOKIE}=${encodeGrammarCookie(companyId, grammar)}; ${cookieAttrs(31536000)}`
  }, [paintedGrammar, grammar, companyId])

  useEffect(() => {
    applyShellLook(shell)
    document.cookie = `${SHELL_COOKIE}=${encodeShellCookie(companyId, shell)}; ${cookieAttrs(31536000)}`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shellKey, companyId])

  useEffect(() => {
    if (!conflictKey || announced.current === conflictKey) return
    announced.current = conflictKey
    toast({ title: 'Sua aparência voltou ao padrão da empresa', description: mine.conflicts[0]?.reason, tone: 'info' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflictKey])

  return null
}
