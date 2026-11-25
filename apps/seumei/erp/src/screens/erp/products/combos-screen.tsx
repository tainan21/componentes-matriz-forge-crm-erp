'use client'

import { Archive, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { type ComboInput, KNOWN_LEGACY_COMBOS, comboCostOf, comboSeparatePrice, legacyCombosWithoutDefinition, validateCombo, variantLabel } from '@/domain/catalog/combos'
import { breakdown } from '@/domain/catalog/pricing'
import { money, percent } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { ComboDefinition, ErpState } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, Dialog, PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge, Button, Checkbox, CurrencyInput, Field, Input, Select, Textarea } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'

let seq = 0
const sid = () => `slot_${Date.now().toString(36)}${(++seq).toString(36)}`

const emptyCombo = (): ComboInput => ({ name: '', description: '', priceCents: 0, components: [], slots: [], channels: ['counter', 'online'], status: 'active', legacyProductId: null, image: null })

export function CombosScreen() {
  return (
    <ModuleGate module="catalog">
      <CombosInner />
    </ModuleGate>
  )
}

function useLookups(state: ErpState) {
  const d = derive(state)
  return {
    lookup: (id: string) => d.variantById.get(id),
    costOf: (id: string) => d.recipeCost.get(id),
    variantOptions: useMemo(() => {
      const byCat = new Map<string, { value: string; label: string }[]>()
      const catName = new Map(state.categories.map((c) => [c.id, c.name]))
      for (const p of state.products) {
        if (p.status === 'archived' || p.type === 'combo') continue
        for (const v of p.variants) {
          const group = catName.get(p.categoryId) ?? 'Outros'
          const list = byCat.get(group) ?? []
          list.push({ value: v.id, label: p.variants.length > 1 ? `${p.name} · ${v.name}` : p.name })
          byCat.set(group, list)
        }
      }
      return [...byCat].map(([label, options]) => ({ label, options }))
    }, [state.products, state.categories]),
  }
}

function CombosInner() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { lookup, costOf } = useLookups(state)
  const combos = state.combos ?? []
  const legacy = legacyCombosWithoutDefinition(state.products, combos)
  const [editing, setEditing] = useState<{ id: string | null; draft: ComboInput } | null>(null)
  const visible = combos.filter((c) => c.status !== 'archived')
  const archived = combos.length - visible.length

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Combos"
        description="Combos têm composição própria: itens fixos, escolhas do cliente e preço do combo. O custo vem dos itens, então a margem é real."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing({ id: null, draft: emptyCombo() })}>
            Novo combo
          </Button>
        }
      />

      {legacy.length > 0 && (
        <Callout tone="info" icon={<Layers aria-hidden="true" />} title={`${legacy.length} combo(s) do catálogo sem composição`}>
          <p>Eles continuam vendendo normalmente. Defina os itens para ver custo, margem e economia, e para mostrar as escolhas na loja.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {legacy.map((p) => (
              <li key={p.id}>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setEditing({
                      id: null,
                      draft: { ...emptyCombo(), name: p.name, description: p.description, priceCents: Math.min(...p.variants.map((v) => v.priceCents)), channels: [...p.channels], legacyProductId: p.id, image: p.image, components: (KNOWN_LEGACY_COMBOS[p.id] ?? []).filter((c) => lookup(c.variantId)) },
                    })
                  }
                >
                  Definir {p.name}
                </Button>
              </li>
            ))}
          </ul>
        </Callout>
      )}

      {visible.length === 0 ? (
        <Panel>
          <EmptyState variant="first-use" title="Nenhum combo ainda" description="Junte itens do catálogo com um preço especial. Ex.: café + pão na chapa." action={<Button variant="primary" onClick={() => setEditing({ id: null, draft: emptyCombo() })}>Criar combo</Button>} />
        </Panel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-stagger>
          {visible.map((c) => {
            const cost = comboCostOf(c, costOf)
            const separate = comboSeparatePrice(c, lookup)
            const b = cost.cents !== null ? breakdown(c.priceCents, cost.cents) : null
            return (
              <li key={c.id}>
                <article data-surface="tile" className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4" aria-labelledby={`cmb-${c.id}`}>
                  <header className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 id={`cmb-${c.id}`} className="truncate font-display text-lg font-bold">
                        {c.name}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {c.channels.map((ch) => (ch === 'counter' ? 'Balcão' : 'Loja')).join(' · ')}
                        {c.legacyProductId && ' · vinculado ao catálogo'}
                      </p>
                    </div>
                    {c.status === 'draft' ? <Badge tone="neutral">Rascunho</Badge> : <Badge tone="success">Ativo</Badge>}
                  </header>
                  <ul className="flex flex-col gap-1 text-sm">
                    {c.components.map((it) => (
                      <li key={it.variantId} className="flex justify-between gap-2">
                        <span className="truncate">
                          {it.quantity}× {variantLabel(lookup, it.variantId)}
                        </span>
                      </li>
                    ))}
                    {c.slots.map((s) => (
                      <li key={s.id} className="text-muted-foreground">
                        Escolha: {s.label} ({s.choices.length} opções)
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">Preço</dt>
                      <dd className="tabular font-semibold">{money(c.priceCents)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Margem</dt>
                      <dd className={cn('tabular font-semibold', b && (b.grossMargin ?? 0) < 0.4 && 'text-warning')}>{b ? percent(b.grossMargin ?? 0) : 'Sem custo'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Economia</dt>
                      <dd className="tabular font-semibold">{separate !== null && separate > c.priceCents ? money(separate - c.priceCents) : '—'}</dd>
                    </div>
                  </dl>
                  {cost.cents === null && <p className="text-xs text-muted-foreground">Algum item não tem ficha técnica: a margem aparece quando todos tiverem custo.</p>}
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing({ id: c.id, draft: toInput(c) })}>
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Archive aria-hidden="true" />}
                      onClick={() => {
                        actions.setComboStatus(c.id, 'archived')
                        undoToast('Combo arquivado', c.legacyProductId ? 'O produto do catálogo continua como estava.' : undefined)
                      }}
                    >
                      Arquivar
                    </Button>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}
      {archived > 0 && <p className="text-sm text-muted-foreground">{archived} combo(s) arquivado(s) ficam guardados e não aparecem no balcão nem na loja.</p>}

      {editing && (
        <ComboDialog
          initial={editing.draft}
          isNew={editing.id === null}
          onClose={() => setEditing(null)}
          onSave={(draft) => {
            if (editing.id) actions.updateCombo(editing.id, draft)
            else actions.createCombo(draft)
            undoToast(editing.id ? 'Combo atualizado' : 'Combo criado', draft.name)
            setEditing(null)
          }}
        />
      )}
    </PageLayout>
  )
}

const toInput = (c: ComboDefinition): ComboInput => ({ name: c.name, description: c.description, priceCents: c.priceCents, components: c.components.map((x) => ({ ...x })), slots: c.slots.map((s) => ({ ...s, choices: s.choices.map((x) => ({ ...x })) })), channels: [...c.channels], status: c.status, legacyProductId: c.legacyProductId, image: c.image })

function ComboDialog({ initial, isNew, onClose, onSave }: { initial: ComboInput; isNew: boolean; onClose: () => void; onSave: (d: ComboInput) => void }) {
  const state = useErp()
  const { lookup, costOf, variantOptions } = useLookups(state)
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const errors = validateCombo(draft)
  const set = <K extends keyof ComboInput>(k: K, v: ComboInput[K]) => setDraft({ ...draft, [k]: v })
  const cost = comboCostOf(draft, costOf)
  const separate = comboSeparatePrice(draft, lookup)
  const b = cost.cents !== null && draft.priceCents > 0 ? breakdown(draft.priceCents, cost.cents) : null
  const used = new Set(draft.components.map((c) => c.variantId))
  const err = (k: keyof typeof errors) => (tried ? (errors[k] ?? null) : null)

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? 'Novo combo' : 'Editar combo'}
      description={draft.legacyProductId ? 'Vinculado a um produto do catálogo: o produto continua vendendo como antes.' : 'Itens fixos, escolhas do cliente e preço próprio.'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setTried(true)
              if (Object.keys(errors).length === 0) onSave(draft)
            }}
          >
            {isNew ? 'Criar combo' : 'Salvar'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" required error={err('name')}>
            <Input value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength={80} autoFocus placeholder="Ex.: Combo café da manhã" />
          </Field>
          <Field label="Preço do combo" required error={err('price')}>
            <CurrencyInput valueCents={draft.priceCents || null} onValueChange={(c) => set('priceCents', c ?? 0)} />
          </Field>
          <Field label="Descrição" optional className="sm:col-span-2">
            <Textarea rows={2} value={draft.description} onChange={(e) => set('description', e.target.value)} maxLength={240} />
          </Field>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Itens incluídos</legend>
          {draft.components.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item fixo.</p>}
          <ul className="flex flex-col gap-2">
            {draft.components.map((c, i) => (
              <li key={c.variantId} className="flex items-center gap-2 rounded-xl border border-border bg-sunken/40 p-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{variantLabel(lookup, c.variantId)}</span>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={c.quantity}
                  onChange={(e) => set('components', draft.components.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) || 1 } : x)))}
                  className="w-20"
                  aria-label={`Quantidade de ${variantLabel(lookup, c.variantId)}`}
                />
                <Button variant="danger-ghost" size="icon-sm" onClick={() => set('components', draft.components.filter((_, j) => j !== i))} aria-label={`Remover ${variantLabel(lookup, c.variantId)}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Select size="sm" aria-label="Adicionar item" value="" placeholder="Adicionar item do catálogo…" options={variantOptions.map((g) => ({ ...g, options: g.options.filter((o) => !used.has(o.value)) })).filter((g) => g.options.length)} onChange={(e) => e.target.value && set('components', [...draft.components, { variantId: e.target.value, quantity: 1 }])} className="max-w-md" />
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Escolhas do cliente</legend>
          <p className="text-xs text-muted-foreground">Ex.: “Bebida” com três opções. Na loja vira um seletor; o custo considera a opção mais cara.</p>
          {draft.slots.map((s, i) => (
            <div key={s.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <div className="flex items-end gap-2">
                <Field label="Nome da escolha" className="flex-1">
                  <Input value={s.label} onChange={(e) => set('slots', draft.slots.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} maxLength={40} />
                </Field>
                <Button variant="danger-ghost" size="icon-sm" onClick={() => set('slots', draft.slots.filter((_, j) => j !== i))} aria-label={`Remover escolha ${s.label}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {s.choices.map((ch) => (
                  <li key={ch.variantId} className="flex items-center gap-1 rounded-lg border border-border bg-card py-1 pl-2.5 pr-1 text-sm">
                    {variantLabel(lookup, ch.variantId)}
                    <button type="button" className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10" onClick={() => set('slots', draft.slots.map((x, j) => (j === i ? { ...x, choices: x.choices.filter((y) => y.variantId !== ch.variantId) } : x)))} aria-label={`Tirar ${variantLabel(lookup, ch.variantId)}`}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <Select size="sm" aria-label={`Adicionar opção em ${s.label}`} value="" placeholder="Adicionar opção…" options={variantOptions.map((g) => ({ ...g, options: g.options.filter((o) => !s.choices.some((c) => c.variantId === o.value)) })).filter((g) => g.options.length)} onChange={(e) => e.target.value && set('slots', draft.slots.map((x, j) => (j === i ? { ...x, choices: [...x.choices, { variantId: e.target.value, extraCents: 0 }] } : x)))} className="max-w-md" />
            </div>
          ))}
          <Button variant="ghost" size="sm" icon={<Plus aria-hidden="true" />} onClick={() => set('slots', [...draft.slots, { id: sid(), label: 'Bebida', choices: [] }])} disabled={draft.slots.length >= 6} className="self-start">
            Adicionar escolha
          </Button>
          {err('items') && (
            <p role="alert" className="text-sm text-destructive">
              {err('items')}
            </p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Canais</legend>
            <Checkbox checked={draft.channels.includes('counter')} onCheckedChange={(on) => set('channels', on ? [...draft.channels, 'counter'] : draft.channels.filter((c) => c !== 'counter'))} label="Balcão" />
            <Checkbox checked={draft.channels.includes('online')} onCheckedChange={(on) => set('channels', on ? [...draft.channels, 'online'] : draft.channels.filter((c) => c !== 'online'))} label="Loja online" />
            {err('channels') && <p className="text-sm text-destructive">{err('channels')}</p>}
          </fieldset>
          <Field label="Status">
            <Select value={draft.status} onChange={(e) => set('status', e.target.value as ComboInput['status'])} options={[{ value: 'active', label: 'Ativo' }, { value: 'draft', label: 'Rascunho' }]} />
          </Field>
        </div>

        <dl className="grid grid-cols-3 gap-3 rounded-xl bg-sunken/60 p-3 text-sm" aria-live="polite">
          <div>
            <dt className="text-xs text-muted-foreground">Custo</dt>
            <dd className="tabular font-semibold">{cost.cents !== null ? money(cost.cents) : 'Sem ficha'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Margem</dt>
            <dd className="tabular font-semibold">{b ? percent(b.grossMargin ?? 0) : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Avulso custaria</dt>
            <dd className="tabular font-semibold">{separate !== null ? money(separate) : '—'}</dd>
          </div>
        </dl>
      </div>
    </Dialog>
  )
}
