'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

/**
 * Create dialogs that also open from a link (`?novo=1`), so the suite's "+ Criar" and ⌘K reach
 * them from any app. Closing clears the param, so refresh or back does not reopen the dialog.
 */
export function useCreateParam(key: string): [boolean, (open: boolean) => void] {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [local, setLocal] = useState(false)
  const fromUrl = params.get(key) === '1'
  return [
    local || fromUrl,
    (open) => {
      setLocal(open)
      if (!open && fromUrl) router.replace(pathname, { scroll: false })
    },
  ]
}
