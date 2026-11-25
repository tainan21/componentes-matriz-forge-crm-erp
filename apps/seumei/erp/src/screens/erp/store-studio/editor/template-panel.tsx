'use client'

import { Check, Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import { STORE_THEME_LIBRARY, storeTokens } from '@/domain/store/presets'
import type { StoreSection } from '@/domain/store/sections'
import { STORE_TEMPLATES, TEMPLATE_IDS, type TemplateId, type TemplateRecommendation } from '@/domain/store/templates'
import { ConfirmDialog } from '@matriz/blocks'
import { Badge, Button, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const FLOW_LABEL = { cart: 'Sacola → WhatsApp', 'order-request': 'Encomenda', quote: 'Lista → orçamento', booking: 'Agendamento' } as const

function Block({ s }: { s: StoreSection }) {
  const p = s.props as Record<string, unknown>
  switch (s.kind) {
    case 'announcement':
      return <div className="h-1.5 bg-[var(--a)]" />
    case 'hero':
      return p.variant === 'minimal' ? (
        <div className="flex flex-col gap-1 px-2 py-2"><div className="h-2 w-3/4 rounded-sm bg-[var(--f)]" /><div className="h-1 w-1/2 rounded-sm bg-[var(--m)]" /></div>
      ) : p.variant === 'compact' ? (
        <div className="mx-2 my-1 flex h-6 items-center gap-1 rounded-sm bg-[var(--s)] px-1"><div className="h-1.5 flex-1 rounded-sm bg-[var(--f)]" /><div className="size-4 rounded-sm bg-[var(--m)]/40" /></div>
      ) : (
        <div className={cn('mx-2 my-1 rounded-sm bg-[var(--m)]/35', p.variant === 'editorial' ? 'h-14' : p.variant === 'banner' ? 'h-11' : 'h-9')} />
      )
    case 'category-nav':
      return <div className="flex gap-0.5 px-2 py-1">{[0, 1, 2, 3].map((i) => <div key={i} className={cn('rounded-full bg-[var(--s)] ring-1 ring-[var(--b)]', p.variant === 'tiles' ? 'size-4 rounded-sm' : 'h-1.5 w-4')} />)}</div>
    case 'search':
      return <div className="mx-2 my-1 h-3 rounded-sm border border-[var(--b)] bg-[var(--s)]" />
    case 'product-grid': {
      const rows = p.card === 'horizontal' || p.card === 'technical' || p.card === 'service' || p.columnsMobile === 1
      return rows ? (
        <div className="flex flex-col gap-0.5 px-2 py-1">{[0, 1, 2].map((i) => <div key={i} className="flex h-3 items-center gap-1 rounded-sm bg-[var(--s)] px-0.5 ring-1 ring-[var(--b)]"><div className="h-1 flex-1 rounded-sm bg-[var(--m)]/50" /><div className="size-2 rounded-sm bg-[var(--a)]/60" /></div>)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-0.5 px-2 py-1">{[0, 1, 2, 3].map((i) => <div key={i} className={cn('rounded-sm bg-[var(--s)] ring-1 ring-[var(--b)]', p.card === 'editorial' ? 'h-6' : 'h-4')} />)}</div>
      )
    }
    case 'carousel':
      return <div className="flex gap-0.5 overflow-hidden px-2 py-1">{[0, 1, 2].map((i) => <div key={i} className="h-5 w-6 shrink-0 rounded-sm bg-[var(--s)] ring-1 ring-[var(--b)]" />)}</div>
    case 'combos':
      return <div className="flex flex-col gap-0.5 px-2 py-1">{[0, 1].map((i) => <div key={i} className="h-3 rounded-sm bg-[var(--a)]/25" />)}</div>
    case 'promo':
      return <div className="mx-2 my-1 h-2.5 rounded-sm border border-dashed border-[var(--a)]" />
    case 'booking':
      return <div className="mx-2 my-1 grid h-8 grid-cols-4 gap-0.5 rounded-sm bg-[var(--s)] p-0.5">{Array.from({ length: 8 }, (_, i) => <div key={i} className="rounded-[2px] bg-[var(--b)]" />)}</div>
    case 'whatsapp-float':
      return null
    default:
      return <div className="mx-2 my-1 h-2.5 rounded-sm bg-[var(--m)]/20" />
  }
}

export function TemplateThumb({ templateId, className }: { templateId: TemplateId; className?: string }) {
  const t = STORE_TEMPLATES[templateId]
  const k = storeTokens(t.preset, 'light')
  const sections = t.home().slice(0, 7)
  return (
    <div
      aria-hidden="true"
      className={cn('flex aspect-[3/4] flex-col overflow-hidden rounded-lg ring-1 ring-border', className)}
      style={{ background: k.background, ['--a' as string]: k.accent, ['--f' as string]: k.foreground, ['--m' as string]: k.muted, ['--s' as string]: k.surface, ['--b' as string]: k.border }}
    >
      <div className={cn('flex items-center px-2 py-1.5', t.layout.header === 'centered' ? 'justify-center' : 'justify-between')}>
        <div className={cn('rounded-sm bg-[var(--f)]', t.layout.header === 'editorial' ? 'h-2 w-10' : 'h-1.5 w-7')} />
        {t.layout.header !== 'centered' && <div className="size-2 rounded-full bg-[var(--a)]" />}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {sections.map((s) => (
          <Block key={s.id} s={s} />
        ))}
      </div>
      {t.layout.cart === 'bar' && <div className="mx-2 mb-1.5 h-2.5 rounded-sm bg-[var(--a)]" />}
      {t.layout.mobileNav === 'bottom' && <div className="flex h-2.5 justify-around border-t border-[var(--b)] px-2 pt-0.5">{[0, 1, 2].map((i) => <div key={i} className="size-1.5 rounded-full bg-[var(--m)]" />)}</div>}
    </div>
  )
}

export function TemplatePanel({
  config,
  recommendations,
  onApply,
  onExplore,
  exploringSample,
}: {
  config: StoreExperienceConfig
  recommendations: TemplateRecommendation[]
  onApply: (id: TemplateId, keepTheme: boolean) => void
  onExplore: (id: TemplateId) => void
  exploringSample: string | null
}) {
  const [pending, setPending] = useState<TemplateId | null>(null)
  const [keepTheme, setKeepTheme] = useState(false)
  const reason = new Map(recommendations.map((r) => [r.templateId, r.reason]))
  const ordered = [...recommendations.map((r) => r.templateId), ...TEMPLATE_IDS.filter((id) => !reason.has(id))]
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-relaxed text-muted-foreground">O modelo define a estrutura: navegação, cards, sacola e o tipo de pedido. O visual (cores e fontes) é escolhido na aba Visual.</p>
      <ul className="flex flex-col gap-3">
        {ordered.map((id) => {
          const t = STORE_TEMPLATES[id]
          const current = config.templateId === id
          return (
            <li key={id} className={cn('flex gap-3 rounded-xl border p-3', current ? 'border-border-strong bg-primary/8' : 'border-border')}>
              <TemplateThumb templateId={id} className="w-20 shrink-0 self-start" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-display font-semibold">{t.label}</p>
                  {current && <Badge tone="brand" icon={<Check aria-hidden="true" />}>Em uso</Badge>}
                  {reason.has(id) && !current && <Badge tone="success" icon={<Sparkles aria-hidden="true" />}>Sugerido</Badge>}
                </div>
                <p className="text-xs font-medium text-muted-foreground">{t.segments}</p>
                {reason.has(id) ? <p className="text-xs leading-relaxed">{reason.get(id)}</p> : <p className="text-xs leading-relaxed text-muted-foreground">{t.description}</p>}
                <ul className="flex flex-wrap gap-1">
                  <li><Badge>{FLOW_LABEL[t.flow]}</Badge></li>
                  <li><Badge>{STORE_THEME_LIBRARY[t.preset].label}</Badge></li>
                </ul>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {!current && (
                    <Button size="xs" variant="primary" onClick={() => setPending(id)}>
                      Usar modelo
                    </Button>
                  )}
                  <Button size="xs" variant="ghost" aria-pressed={exploringSample === t.sample && current} onClick={() => onExplore(id)}>
                    {current ? 'Ver com exemplo do segmento' : 'Pré-visualizar'}
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending ? `Usar o modelo ${STORE_TEMPLATES[pending].label}?` : ''}
        description="A estrutura das páginas Início, Campanha e Sobre é substituída pelo modelo. Seus componentes salvos continuam disponíveis e você pode desfazer."
        confirmLabel="Usar modelo"
        onConfirm={() => {
          if (pending) onApply(pending, keepTheme)
          setPending(null)
        }}
      >
        <Switch checked={keepTheme} onCheckedChange={setKeepTheme} label={`Manter o visual atual (${STORE_THEME_LIBRARY[config.themeId].label})`} description={pending ? `Senão, aplicamos ${STORE_THEME_LIBRARY[STORE_TEMPLATES[pending].preset].label}, sugerido para o modelo.` : undefined} />
      </ConfirmDialog>
    </div>
  )
}
