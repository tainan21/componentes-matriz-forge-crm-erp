'use client'

import { Lightbulb, Sparkles } from 'lucide-react'
import { insightsFrom } from '@/domain/ai/simulator'
import { useExperience } from '@/screens/erp/shell/experience'
import { Panel } from '@matriz/blocks'
import { useAssistant } from './assistant-context'
import { InsightList } from './insight-list'
import { useAiData } from './use-ai-data'

/**
 * "Inteligência do dia" — rule-based signals from the modules the company uses. They do not
 * need the AI add-on; asking a follow-up opens the assistant (or its restricted state).
 */
export function SmartInsights({ className }: { className?: string }) {
  const data = useAiData()
  const { open } = useAssistant()
  const { experience } = useExperience()
  const insights = insightsFrom(data)
  const aiOn = experience.isModuleActive('ai-assistant')
  return (
    <Panel
      className={className}
      title="Inteligência do dia"
      description="Sinais calculados a partir dos módulos ativos. Atualizam sozinhos."
      actions={
        <button type="button" onClick={() => open()} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary">
          <Sparkles className="size-4" aria-hidden="true" />
          {aiOn ? 'Assistente' : 'Conhecer o assistente'}
        </button>
      }
    >
      {insights.length ? (
        <InsightList insights={insights} onAsk={(p) => open(p)} />
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Lightbulb className="size-4" aria-hidden="true" />
          Tudo em dia. Nenhum sinal pede atenção agora.
        </p>
      )}
    </Panel>
  )
}
