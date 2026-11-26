'use client'

import { Check, Lock, MessageCircle, Palette, RotateCcw } from 'lucide-react'
import { CRM_EXPERIENCE_META, CRM_EXPERIENCES, CRM_ROLE_LABEL, type CrmExperience, crmThemeFor, defaultExperienceFor } from '@/domain/crm/experience'
import { useAppearance } from '@/screens/suite/appearance'
import { useCrmIdentity } from '@/screens/suite/crm-identity'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge, Button } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { ThemeScope } from '@matriz/themes'

/** Personal CRM preferences. Company-wide settings (channels, users, billing) live in the ERP/Hub. */
export function CrmSettings() {
  const { role, experience, source, setExperience } = useCrmIdentity()
  const roleDefault = defaultExperienceFor(role)
  return (
    <PageLayout>
      <PageHeader title="Preferências do CRM" description="Só para você. As duas experiências têm as mesmas telas e funções; muda a apresentação." />
      <Panel
        title="Experiência"
        description={`Padrão do seu papel (${CRM_ROLE_LABEL[role]}): ${CRM_EXPERIENCE_META[roleDefault].name}.`}
        actions={
          source === 'escolha' ? (
            <Button variant="ghost" size="sm" icon={<RotateCcw aria-hidden="true" />} onClick={() => setExperience(null)}>
              Voltar ao padrão do papel
            </Button>
          ) : (
            <Badge tone="neutral">Seguindo o seu papel</Badge>
          )
        }
      >
        <div role="radiogroup" aria-label="Experiência do CRM" className="grid gap-4 md:grid-cols-2">
          {CRM_EXPERIENCES.map((x) => (
            <ExperienceCard key={x} experience={x} selected={experience === x} onSelect={() => setExperience(x)} />
          ))}
        </div>
      </Panel>
    </PageLayout>
  )
}

function ExperienceCard({ experience, selected, onSelect }: { experience: CrmExperience; selected: boolean; onSelect: () => void }) {
  const { mine } = useAppearance()
  const meta = CRM_EXPERIENCE_META[experience]
  const theme = crmThemeFor(experience, mine.look.theme)
  const locked = meta.designSystem === 'wppcrm'
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border bg-card p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', selected ? 'border-foreground' : 'border-border hover:border-foreground/40')}>
      {/* Decorative preview; the radio below carries the choice for keyboard and screen readers. */}
      <ThemeScope theme={theme} mode={mine.look.colorMode} onClick={onSelect} className="cursor-pointer overflow-hidden rounded-xl border border-border" aria-hidden="true">
        <MiniPreview experience={experience} />
      </ThemeScope>
      <button type="button" role="radio" aria-checked={selected} onClick={onSelect} className="flex items-start justify-between gap-3 rounded-lg px-1 text-left outline-none">
        <span className="flex flex-col gap-0.5">
          <span className="font-display text-base font-semibold">{meta.name}</span>
          <span className="text-sm leading-relaxed text-muted-foreground">{meta.description}</span>
        </span>
        <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border', selected ? 'border-foreground bg-foreground text-background' : 'border-border')} aria-hidden="true">
          {selected && <Check className="size-3.5" />}
        </span>
      </button>
      <p className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted-foreground">
        {locked ? <Lock className="size-3.5" aria-hidden="true" /> : <Palette className="size-3.5" aria-hidden="true" />}
        {locked ? 'Aparência travada: CRM WhatsApp' : 'Aparência do seu ERP.'}
        {!locked && (
          <MzLink href="/erp/settings/appearance" className="font-semibold text-foreground underline-offset-4 hover:underline">
            Ajustar
          </MzLink>
        )}
      </p>
    </div>
  )
}

/** Static sketch of each presentation, painted with its real tokens (decorative). */
function MiniPreview({ experience }: { experience: CrmExperience }) {
  const wa = experience === 'whatsapp'
  return (
    <span className="flex h-36 bg-background text-foreground">
      <span className={cn('flex shrink-0 flex-col items-center gap-2 border-r border-border bg-sidebar py-2', wa ? 'w-10' : 'w-24 items-stretch px-2')}>
        {wa ? (
          <>
            <span className="grid size-6 place-items-center rounded-lg bg-primary text-primary-foreground">
              <MessageCircle className="size-3.5" />
            </span>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn('h-2 w-5 rounded-full', i === 0 ? 'bg-primary/40' : 'bg-muted')} />
            ))}
          </>
        ) : (
          [0, 1, 2, 3, 4].map((i) => <span key={i} className={cn('h-2 rounded-full', i === 0 ? 'bg-primary/60' : 'bg-muted')} />)
        )}
      </span>
      {wa ? (
        <span className="flex flex-1 flex-col justify-end gap-1.5 bg-chat-bg p-2">
          <span className="h-4 w-2/3 rounded-lg bg-bubble-in" />
          <span className="h-4 w-1/2 self-end rounded-lg bg-bubble-out" />
          <span className="h-4 w-3/5 rounded-lg bg-bubble-in" />
          <span className="mt-1 h-5 rounded-full border border-border bg-card" />
        </span>
      ) : (
        <span className="flex flex-1 flex-col gap-2 p-2">
          <span className="h-3 w-1/3 rounded bg-foreground/80" />
          <span className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-8 rounded-md border border-border bg-card" />
            ))}
          </span>
          <span className="flex-1 rounded-md border border-border bg-card" />
        </span>
      )}
    </span>
  )
}
