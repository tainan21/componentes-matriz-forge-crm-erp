'use client'

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { useHotkey } from '@matriz/react-utils'
import { AssistantPanel } from './assistant-panel'

interface AssistantCtx {
  /** Opens the panel; with a prompt it starts a new conversation asking it. */
  open: (prompt?: string) => void
}

const Ctx = createContext<AssistantCtx>({ open: () => {} })

export const useAssistant = () => useContext(Ctx)

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [request, setRequest] = useState<{ prompt: string; seq: number } | null>(null)
  const open = useCallback((prompt?: string) => {
    if (prompt) setRequest((r) => ({ prompt, seq: (r?.seq ?? 0) + 1 }))
    setOpen(true)
  }, [])
  useHotkey('j', () => setOpen((o) => !o), { mod: true, allowInFields: true })
  const value = useMemo(() => ({ open }), [open])
  return (
    <Ctx.Provider value={value}>
      {children}
      <AssistantPanel open={isOpen} onOpenChange={setOpen} request={request} />
    </Ctx.Provider>
  )
}
