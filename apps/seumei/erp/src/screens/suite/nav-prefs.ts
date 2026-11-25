'use client'

import { navPrefsFor } from '@/domain/navigation/prefs'
import { useErp, useErpActions } from '@/mocks/store'

/** Menu organization of the current member (pins, collapsed groups, custom groups). */
export function useNavPrefs() {
  const state = useErp()
  const actions = useErpActions()
  const prefs = navPrefsFor(state.ui, state.currentMemberId)
  return {
    prefs,
    customized: Boolean(state.ui.nav?.[state.currentMemberId]),
    togglePin: actions.togglePin,
    toggleGroup: actions.toggleGroup,
    setGroups: actions.setNavGroups,
    reset: actions.resetNavPrefs,
  }
}
