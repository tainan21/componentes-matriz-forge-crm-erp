'use client'

import { FlaskConical, Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { startDemoCompanyAction } from '@/actions/onboarding'
import { updateProfile } from './shared-profile'

/**
 * TEMPORARY test shortcut: skips onboarding with the fictitious demo company, already filled in
 * (including the front-end shared profile). Remove before launch.
 */
export function DemoShortcut() {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function run() {
    setError(null)
    updateProfile((p) => ({
      ...p,
      address: { cep: '01310-100', street: 'Avenida Paulista', number: '1578', district: 'Bela Vista', state: 'SP' },
      contact: { phone: '(11) 3456-7890', whatsapp: '(11) 98765-4321', email: 'contato@fornalha.com.br' },
      whatsappTouched: true,
      store: { address: null, contact: null, hours: 'Seg a sáb, 7h às 20h' },
    }))
    start(async () => {
      const res = await startDemoCompanyAction()
      if (res && !res.ok) setError('Não foi possível abrir a demo. Tente de novo.')
    })
  }

  return (
    <span className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-full border border-dashed border-border px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-70"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <FlaskConical className="size-4" aria-hidden="true" />}
        Entrar com demo preenchida
      </button>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  )
}
