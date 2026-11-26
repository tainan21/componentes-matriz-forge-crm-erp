'use client'

import { Check, ChevronDown, Minus, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { type ArchetypeCapability, CAPABILITY_GROUPS, type CapabilityGroupId, businessArchetype, capabilitiesFor } from '@/domain/archetype/archetype'
import type { Layout, ModuleKey } from '@/domain/onboarding/contracts'
import { MODULES } from '@/domain/onboarding/copy'
import { MODULE_ORDER } from '@/domain/onboarding/domain'
import { CAPABILITY_RULES } from '@/domain/experience/capabilities'
import { type ModuleEffect, groupModules, moduleEffect } from '@/domain/onboarding/module-groups'
import { cn } from '@matriz/react-utils'
import { DEFAULT_THEME, DESIGN_SYSTEMS, type DesignSystemDefinition, designSystemForTheme, findGrammar, swatchFor } from '@matriz/themes'
import { ChoiceGrid, RequirementBadge } from '../fields'
import { SuggestedTag } from '../choice-card'
import { archetypeInput } from '../draft'
import { MODULE_ICON } from '../intake-live-panel'
import type { SceneProps } from './types'

function CapabilityRow({ c }: { c: ArchetypeCapability }) {
  return (
    <li className="flex items-start gap-2.5 py-2">
      <span
        className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border', c.on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground')}
        aria-hidden="true"
      >
        {c.on ? <Check className="size-3" /> : <Minus className="size-3" />}
      </span>
      <span className="flex flex-col">
        <span className={cn('text-sm font-semibold', !c.on && 'text-muted-foreground')}>
          {c.label}
          <span className="sr-only">{c.on ? ' (ativa)' : ' (desligada)'}</span>
        </span>
        <span className="text-xs leading-relaxed text-muted-foreground">{c.why}</span>
      </span>
    </li>
  )
}

/** What the chosen modules actually unlock: relevant first, the rest one click away. */
function CapabilityMap({ caps, grouped }: { caps: ArchetypeCapability[]; grouped: boolean }) {
  const [open, setOpen] = useState(false)
  const top = caps.slice(0, 8)
  const rest = caps.slice(8)
  const onCount = caps.filter((c) => c.on).length

  if (grouped) {
    const groups = (Object.keys(CAPABILITY_GROUPS) as CapabilityGroupId[]).map((g) => ({ id: g, items: caps.filter((c) => c.group === g) })).filter((g) => g.items.length)
    return (
      <section aria-labelledby="cap-title" className="flex flex-col gap-3">
        <h3 id="cap-title" className="font-display text-lg font-semibold">
          O que você ganha <span className="text-muted-foreground">· {onCount} funções ativas</span>
        </h3>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.id} className="flex flex-col">
              <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{CAPABILITY_GROUPS[g.id]}</p>
              <ul className="divide-y divide-border">
                {g.items.map((c) => (
                  <CapabilityRow key={c.capability} c={c} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="cap-title" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
      <h3 id="cap-title" className="font-display text-lg font-semibold">
        O que você ganha <span className="text-muted-foreground">· {onCount} funções ativas</span>
      </h3>
      <ul className="grid divide-y divide-border sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0">
        {top.map((c) => (
          <CapabilityRow key={c.capability} c={c} />
        ))}
        {open && rest.map((c) => <CapabilityRow key={c.capability} c={c} />)}
      </ul>
      {rest.length > 0 && (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline">
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          {open ? 'Mostrar menos' : `Ver mais ${rest.length} funções`}
        </button>
      )}
    </section>
  )
}

/** "Libera X, Y" + "com Vendas: Z" under each module, from the same capability rules the ERP uses. */
function effectHint(effect: ModuleEffect, base: string): string {
  const parts: string[] = []
  if (effect.unlocks.length) parts.push(`Libera: ${effect.unlocks.slice(0, 3).join(', ')}${effect.unlocks.length > 3 ? '…' : ''}`)
  const more = effect.withMore[0]
  if (more) parts.push(`Com ${more.needs.map((m) => MODULES[m].label).join(' + ')}: ${more.label}`)
  return parts.length ? parts.join(' · ') : base
}

export function ModulesScene({ draft, mode, errors, onChange }: SceneProps) {
  const recommended = new Set(draft.recommendedModules)
  const isCustom = draft.modules.join() !== draft.recommendedModules.join()
  const input = archetypeInput(draft)
  const archetype = businessArchetype(input)
  const caps = capabilitiesFor(input, draft.modules)
  const groups = groupModules(input, draft.recommendedModules)
  const [showLater, setShowLater] = useState(() => groups.later.some((m) => draft.modules.includes(m)))
  const [removed, setRemoved] = useState<ModuleKey | null>(null)
  const optionFor = (value: ModuleKey) => ({
    value,
    label: MODULES[value].label,
    icon: MODULE_ICON[value],
    hint: effectHint(moduleEffect(input, draft.modules, value), recommended.has(value) ? (archetype.moduleWhy[value] ?? MODULES[value].hint) : MODULES[value].hint),
    badge: archetype.featuredModules.includes(value) ? <SuggestedTag>Seu foco</SuggestedTag> : recommended.has(value) ? <RequirementBadge requirement="recommended" /> : undefined,
  })
  const setSubset = (subset: ModuleKey[], picked: ModuleKey[]) => {
    const outside = draft.modules.filter((m) => !subset.includes(m))
    const lost = subset.find((m) => draft.modules.includes(m) && !picked.includes(m) && recommended.has(m)) ?? null
    setRemoved(lost)
    onChange({ modules: MODULE_ORDER.filter((m) => outside.includes(m) || picked.includes(m)) })
  }
  const lostCaps = removed ? CAPABILITY_RULES.filter((r) => r.modules.includes(removed)).map((r) => r.label) : []
  const featuredFirst = (list: ModuleKey[]) => [...list.filter((m) => archetype.featuredModules.includes(m)), ...list.filter((m) => !archetype.featuredModules.includes(m))]
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          {draft.niche || draft.businessType ? `Escolhido para ${archetype.label.toLowerCase()}.` : 'Escolhido pelo seu negócio.'}
        </p>
        {isCustom && (
          <button type="button" onClick={() => onChange({ modules: draft.recommendedModules })} className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Voltar ao recomendado
          </button>
        )}
      </div>
      {groups.recommended.length > 0 && (
        <ChoiceGrid<ModuleKey>
          multiple
          dense
          name="modules-recommended"
          legend="Recomendados para você"
          requirement="recommended"
          value={draft.modules.filter((m) => groups.recommended.includes(m))}
          onChange={(picked) => setSubset(groups.recommended, picked)}
          options={featuredFirst(groups.recommended).map(optionFor)}
        />
      )}
      {removed && lostCaps.length > 0 && (
        <p role="status" className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          {`Sem ${MODULES[removed].label}, ficam de fora: ${lostCaps.join(', ')}. Dá para ativar depois sem perder nada.`}
        </p>
      )}
      {groups.maybe.length > 0 && (
        <ChoiceGrid<ModuleKey>
          multiple
          dense
          name="modules-maybe"
          legend="Você pode precisar"
          requirement="optional"
          value={draft.modules.filter((m) => groups.maybe.includes(m))}
          onChange={(picked) => setSubset(groups.maybe, picked)}
          options={groups.maybe.map(optionFor)}
        />
      )}
      {groups.later.length > 0 && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setShowLater((v) => !v)}
            aria-expanded={showLater}
            className="inline-flex items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline"
          >
            <ChevronDown className={cn('size-4 transition-transform', showLater && 'rotate-180')} aria-hidden="true" />
            {showLater ? 'Esconder' : `Adicionar depois (${groups.later.length})`}
          </button>
          {showLater && (
            <ChoiceGrid<ModuleKey>
              multiple
              dense
              name="modules-later"
              legend="Para adicionar depois"
              requirement="optional"
              value={draft.modules.filter((m) => groups.later.includes(m))}
              onChange={(picked) => setSubset(groups.later, picked)}
              options={groups.later.map(optionFor)}
            />
          )}
        </div>
      )}
      {errors.modules ? (
        <p className="text-sm font-medium text-destructive" role="alert">
          {errors.modules}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Pelo menos um. Muda depois sem perder dados, em Configurações → Módulos.</p>
      )}
      <CapabilityMap caps={caps} grouped={mode === 'ADVANCED'} />
    </div>
  )
}

/**
 * Identity choice: a design system (tint + grammar) as one finished package. Legacy themes are
 * frozen and no longer offered here; a company that already uses one keeps it until it picks a system.
 */
export function ThemePackPicker({ draft, errors, onChange }: Pick<SceneProps, 'draft' | 'errors' | 'onChange'>) {
  const current = designSystemForTheme(draft.theme)
  const pick = (ds: DesignSystemDefinition) => onChange({ theme: ds.theme, themeSystem: DEFAULT_THEME.themeSystem, themeTouched: true })
  return (
    <div className="flex flex-col gap-4">
      <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
        <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          {draft.themeTouched ? 'Você escolheu' : 'Já escolhemos para você'}: <span className="font-semibold">{current?.label ?? 'tema anterior'}</span>
          {!draft.themeTouched && <span className="text-muted-foreground">. Troque abaixo ou continue.</span>}
        </span>
      </p>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <span className="font-display text-base font-semibold">Design system</span>
          <span className="text-sm text-muted-foreground">Cor, tipografia, forma e jeito de falar, tudo junto.</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {DESIGN_SYSTEMS.map((ds) => (
            <DesignSystemCard key={ds.id} ds={ds} selected={current?.id === ds.id} onSelect={() => pick(ds)} />
          ))}
        </div>
      </fieldset>
      {errors.theme && <p className="text-sm font-medium text-destructive">{errors.theme}</p>}
    </div>
  )
}

function DesignSystemCard({ ds, selected, onSelect }: { ds: DesignSystemDefinition; selected: boolean; onSelect: () => void }) {
  const light = swatchFor(ds.theme, 'light')
  const grammar = findGrammar(ds.grammar)
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        selected ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-border-strong',
      )}
    >
      <input type="radio" name="design-system" value={ds.id} checked={selected} onChange={onSelect} className="sr-only" />
      <span className="flex h-16 overflow-hidden rounded-xl border border-border" aria-hidden="true">
        <span className="flex flex-1 items-end p-2" style={{ background: light.background }}>
          <span className="rounded-md px-2 py-1 text-xs font-semibold" style={{ background: light.accent, color: light.accentForeground }}>
            Aa
          </span>
        </span>
        <span className="w-8" style={{ background: light.surface }} />
        <span className="w-8" style={{ background: light.support }} />
        <span className="w-8" style={{ background: light.foreground }} />
      </span>
      <span className="flex flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-base font-semibold">{ds.label}</span>
          {ds.original ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">Original</span> : <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">Novo</span>}
          {selected && <Check className="ml-auto size-4 text-primary" aria-hidden="true" />}
        </span>
        <span className="text-xs font-medium text-muted-foreground">{ds.personality}</span>
        <span className="text-sm leading-relaxed">{ds.description}</span>
        {grammar && <span className="text-xs text-muted-foreground">Gramática {grammar.label} · {grammar.fonts.display}</span>}
      </span>
    </label>
  )
}

export function AppearanceScene({ draft, onChange }: SceneProps) {
  const archetype = businessArchetype(archetypeInput(draft))
  return (
    <div className="flex flex-col gap-8">

      <ChoiceGrid<Layout>
        name="layout"
        legend="Densidade"
        requirement="recommended"
        
        value={draft.layout}
        onChange={(layout) => onChange({ layout })}
        options={[
          { value: 'standard', label: 'Confortável', hint: 'Respiro e leitura tranquila' },
          { value: 'compact', label: 'Compacta', hint: archetype.layout === 'compact' ? 'Recomendado: muitos itens por tela' : 'Mais informação por tela' },
        ]}
      />
    </div>
  )
}
