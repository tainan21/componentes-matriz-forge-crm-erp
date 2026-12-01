'use client'

import { RotateCcw, TriangleAlert } from 'lucide-react'
import { MzLink } from '@matriz/react-utils'

export function RouteError({ error, reset, home }: { error: Error & { digest?: string }; reset: () => void; home: string }) {
  return (
    <div role="alert" className="flex min-h-[calc(100dvh-8rem)] w-full items-center justify-center px-4">
      <div className="flex w-full max-w-md flex-col items-start gap-5">
        <span className="flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <TriangleAlert className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-foreground">Algo travou nesta tela</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">Seus dados estão seguros. Tente de novo; se continuar, envie o código abaixo para o suporte.</p>
          {error.digest ? <code className="w-fit rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">{error.digest}</code> : null}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
            <RotateCcw className="size-4" aria-hidden="true" /> Tentar de novo
          </button>
          <MzLink href={home} className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted">
            Ir para o início
          </MzLink>
        </div>
      </div>
    </div>
  )
}
