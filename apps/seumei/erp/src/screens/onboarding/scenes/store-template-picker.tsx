'use client'

import { useState } from 'react'
import type { SceneProps } from './types'

type OnboardingDraft = SceneProps['draft']
import { STORE_TEMPLATES, TEMPLATE_IDS, type TemplateId, recommendTemplates } from '@/domain/store/templates'
import { TemplateThumb } from '@/screens/erp/store-studio/editor/template-panel'
import { usePendingTemplate } from '@/screens/erp/store-studio/use-store-studio'
import { ChoiceGrid } from '../fields'

/**
 * Advanced-only: picks the structural Store Studio template. Stored locally until the company opens the
 * Studio for the first time (no onboarding contract change); the visual theme below stays independent.
 */
export function StoreTemplatePicker({ draft }: { draft: Pick<OnboardingDraft, 'businessType' | 'niche' | 'operationModes'> }) {
  const recs = recommendTemplates({ niche: draft.niche ?? null, businessType: draft.businessType, operationModes: draft.operationModes })
  const [pending, setPending] = useState<TemplateId | null>(null)
  const [stored, store] = usePendingTemplate()
  const [showAll, setShowAll] = useState(false)
  const recommended = recs.map((r) => r.templateId)
  const value = pending ?? stored ?? recommended[0] ?? 'vitrine-express'
  const ids = showAll ? [...recommended, ...TEMPLATE_IDS.filter((id) => !recommended.includes(id))] : recommended.length ? recommended : TEMPLATE_IDS.slice(0, 3)
  const reason = new Map(recs.map((r) => [r.templateId, r.reason]))

  return (
    <div className="flex flex-col gap-2">
      <ChoiceGrid<TemplateId>
        name="store-template"
        legend="Modelo da loja"
        requirement="recommended"
        hint="Define a estrutura do catálogo: navegação, cards, sacola e tipo de pedido. Você troca e edita tudo depois no Store Studio."
        value={value}
        onChange={(id) => {
          setPending(id)
          store(id)
        }}
        columns={3}
        dense
        options={ids.map((id) => ({
          value: id,
          label: STORE_TEMPLATES[id].label,
          hint: reason.get(id) ?? STORE_TEMPLATES[id].segments,
          visual: <TemplateThumb templateId={id} className="mb-2 w-full max-w-28" />,
        }))}
      />
      <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="self-start text-sm font-medium underline underline-offset-4">
        {showAll ? 'Mostrar só os sugeridos' : `Ver todos os ${TEMPLATE_IDS.length} modelos`}
      </button>
    </div>
  )
}
