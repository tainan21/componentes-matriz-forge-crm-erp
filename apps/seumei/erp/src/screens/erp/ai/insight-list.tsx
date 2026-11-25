'use client'

import { ArrowUpRight, Sparkles } from 'lucide-react'
import type { AiInsight } from '@/domain/ai/simulator'
import { cn, MzLink } from '@matriz/react-utils'

const TONE: Record<AiInsight['tone'], string> = {
  danger: 'bg-destructive',
  warning: 'bg-warning',
  success: 'bg-success',
  info: 'bg-info',
}

export function InsightList({ insights, onAsk, compact = false }: { insights: AiInsight[]; onAsk?: (prompt: string) => void; compact?: boolean }) {
  return (
    <ul className={cn('grid gap-2', !compact && 'sm:grid-cols-2')}>
      {insights.map((i) => (
        <li key={i.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
          <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE[i.tone])} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-semibold leading-snug">{i.title}</p>
            {i.detail && <p className="truncate text-xs text-muted-foreground">{i.detail}</p>}
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-medium">
              {onAsk && (
                <button type="button" onClick={() => onAsk(i.prompt)} className="inline-flex items-center gap-1 rounded text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Perguntar ao assistente
                </button>
              )}
              <MzLink href={i.href} className="inline-flex items-center gap-1 rounded text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Abrir
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </MzLink>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
