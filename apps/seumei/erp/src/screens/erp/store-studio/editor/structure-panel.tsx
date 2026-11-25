'use client'

import { ArrowDown, ArrowUp, Bookmark, Copy, Eye, EyeOff, FolderPlus, MoreHorizontal, Plus, Trash2, Ungroup } from 'lucide-react'
import { useState } from 'react'
import { type PageId, type SavedComponent, type StoreExperienceConfig, type StorePage, canAdd, canDisableOrRemove, moveSections } from '@/domain/store/experience'
import { SECTION_DEFS, SECTION_KINDS, type SectionKind, type StoreSection, makeSection, sectionId } from '@/domain/store/sections'
import { fitFor } from '@/domain/store/templates'
import { Menu } from '@matriz/blocks'
import { Badge, Button, Input, SegmentedControl, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const FIT_LABEL = { essential: 'Essencial', recommended: 'Recomendado', optional: 'Opcional', unavailable: 'Não se aplica' } as const
const FIT_TONE = { essential: 'brand', recommended: 'success', optional: 'neutral', unavailable: 'neutral' } as const

export interface StructureApi {
  config: StoreExperienceConfig
  pageId: PageId
  setPageId: (p: PageId) => void
  selectedId: string | null
  select: (id: string | null) => void
  updatePage: (id: PageId, fn: (p: StorePage) => StorePage) => void
  saveFavorite: (s: StoreSection) => void
  removeFavorite: (id: string) => void
  notify: (text: string, tone?: 'danger') => void
}

function titleOf(s: StoreSection) {
  const p = s.props as { title?: string; headline?: string; text?: string }
  return p.title || p.headline || p.text || ''
}

export function StructurePanel(api: StructureApi) {
  const { config, pageId, setPageId, selectedId, select, updatePage, notify } = api
  const page = config.pages.find((p) => p.id === pageId) as StorePage
  const [adding, setAdding] = useState(false)
  const update = (fn: (p: StorePage) => StorePage) => updatePage(pageId, fn)

  const toggle = (s: StoreSection) => {
    if (s.enabled) {
      const rule = canDisableOrRemove(page, s.id)
      if (!rule.ok) return notify(rule.reason, 'danger')
    }
    update((p) => ({ ...p, sections: p.sections.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)) }))
  }
  const remove = (s: StoreSection) => {
    const rule = canDisableOrRemove(page, s.id)
    if (!rule.ok) return notify(rule.reason, 'danger')
    if (selectedId === s.id) select(null)
    update((p) => ({ ...p, sections: p.sections.filter((x) => x.id !== s.id) }))
  }
  const duplicate = (s: StoreSection) => {
    if (SECTION_DEFS[s.kind].single) return notify('Este componente só pode aparecer uma vez por página.', 'danger')
    const copy = { ...structuredClone(s), id: sectionId(s.kind) }
    update((p) => {
      const i = p.sections.findIndex((x) => x.id === s.id)
      return { ...p, sections: [...p.sections.slice(0, i + 1), copy, ...p.sections.slice(i + 1)] }
    })
    select(copy.id)
  }
  const groupWithNext = (s: StoreSection) => {
    const i = page.sections.findIndex((x) => x.id === s.id)
    const next = page.sections[i + 1]
    if (!next) return notify('Não há componente abaixo para agrupar.', 'danger')
    const group = s.group ?? next.group ?? { id: `grp-${sectionId('steps').slice(6)}`, label: 'Grupo' }
    update((p) => ({ ...p, sections: p.sections.map((x) => (x.id === s.id || x.id === next.id ? { ...x, group } : x)) }))
  }
  const ungroup = (groupId: string) => update((p) => ({ ...p, sections: p.sections.map((x) => (x.group?.id === groupId ? { ...x, group: undefined } : x)) }))
  const move = (ids: string[], dir: -1 | 1) => update((p) => ({ ...p, sections: moveSections(p.sections, ids, dir) }))
  const add = (kind: SectionKind) => {
    const rule = canAdd(config, page, kind)
    if (!rule.ok) return notify(rule.reason, 'danger')
    const s = makeSection(kind)
    update((p) => ({ ...p, sections: kind === 'announcement' ? [s, ...p.sections] : [...p.sections, s] }))
    select(s.id)
    setAdding(false)
  }
  const insertFavorite = (f: SavedComponent) => {
    const rule = canAdd(config, page, f.section.kind)
    if (!rule.ok) return notify(rule.reason, 'danger')
    const s = { ...structuredClone(f.section), id: sectionId(f.section.kind), group: undefined }
    update((p) => ({ ...p, sections: [...p.sections, s] }))
    select(s.id)
  }

  // Contiguous runs of the same group id render as one block.
  const blocks: { group?: StoreSection['group']; items: StoreSection[] }[] = []
  for (const s of page.sections) {
    const last = blocks[blocks.length - 1]
    if (s.group && last?.group?.id === s.group.id) last.items.push(s)
    else blocks.push({ group: s.group, items: [s] })
  }

  const row = (s: StoreSection, i: number, total: number, inGroup: boolean) => {
    const selected = selectedId === s.id
    return (
      <li key={s.id} className={cn('group flex items-center gap-1 rounded-lg border pl-2 pr-1 transition-colors', selected ? 'border-border-strong bg-primary/10' : 'border-transparent hover:bg-muted', !s.enabled && 'opacity-60')}>
        <button type="button" onClick={() => select(s.id)} aria-pressed={selected} className="flex min-w-0 flex-1 flex-col items-start py-1.5 text-left">
          <span className="truncate text-sm font-medium">{SECTION_DEFS[s.kind].label}</span>
          {titleOf(s) && <span className="w-full truncate text-xs text-muted-foreground">{titleOf(s)}</span>}
        </button>
        {fitFor(config.templateId, s.kind) === 'essential' && <span className="sr-only">essencial</span>}
        <Button size="icon-xs" variant="ghost" onClick={() => toggle(s)} aria-label={s.enabled ? `Ocultar ${SECTION_DEFS[s.kind].label}` : `Mostrar ${SECTION_DEFS[s.kind].label}`}>
          {s.enabled ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
        </Button>
        {!inGroup && (
          <>
            <Button size="icon-xs" variant="ghost" disabled={i === 0 || s.kind === 'announcement'} onClick={() => move([s.id], -1)} aria-label={`Subir ${SECTION_DEFS[s.kind].label}`}>
              <ArrowUp aria-hidden="true" />
            </Button>
            <Button size="icon-xs" variant="ghost" disabled={i === total - 1 || s.kind === 'announcement'} onClick={() => move([s.id], 1)} aria-label={`Descer ${SECTION_DEFS[s.kind].label}`}>
              <ArrowDown aria-hidden="true" />
            </Button>
          </>
        )}
        <Menu
          label={`Ações de ${SECTION_DEFS[s.kind].label}`}
          trigger={(t) => (
            <Button size="icon-xs" variant="ghost" onClick={t.toggle} aria-expanded={t['aria-expanded']} aria-haspopup="menu" aria-controls={t['aria-controls']} aria-label={`Mais ações: ${SECTION_DEFS[s.kind].label}`}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          )}
          items={[
            { label: 'Duplicar', icon: <Copy aria-hidden="true" />, onSelect: () => duplicate(s), disabled: SECTION_DEFS[s.kind].single, disabledReason: 'Só um por página' },
            { label: 'Salvar nos meus componentes', icon: <Bookmark aria-hidden="true" />, onSelect: () => api.saveFavorite(s) },
            s.group ? { label: 'Tirar do grupo', icon: <Ungroup aria-hidden="true" />, onSelect: () => update((p) => ({ ...p, sections: p.sections.map((x) => (x.id === s.id ? { ...x, group: undefined } : x)) })) } : { label: 'Agrupar com o de baixo', icon: <FolderPlus aria-hidden="true" />, onSelect: () => groupWithNext(s) },
            { type: 'separator' },
            { label: 'Remover', icon: <Trash2 aria-hidden="true" />, tone: 'danger', onSelect: () => remove(s) },
          ]}
        />
      </li>
    )
  }

  const kindsByGroup = (['Comercial', 'Descoberta', 'Conversão', 'Conteúdo'] as const).map((g) => ({ g, kinds: SECTION_KINDS.filter((k) => SECTION_DEFS[k].group === g) }))

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label="Página" value={pageId} onValueChange={(v) => { setPageId(v); select(null) }} options={config.pages.map((p) => ({ value: p.id, label: p.title }))} size="sm" />
      {pageId !== 'home' && (
        <Switch
          checked={page.enabled}
          onCheckedChange={(v) => update((p) => ({ ...p, enabled: v }))}
          label="Página ativa na loja"
          description={pageId === 'campaign' ? 'Uma vitrine temporária: promoção, data especial.' : 'História da marca e informações.'}
        />
      )}

      <ol className="flex flex-col gap-1" aria-label={`Componentes da página ${page.title}`}>
        {blocks.map((b, bi) =>
          b.group ? (
            <li key={b.group.id} className="rounded-xl border border-dashed border-border-strong/40 p-1.5">
              <div className="flex items-center gap-1 pb-1">
                <Input aria-label="Nome do grupo" value={b.group.label} maxLength={40} onChange={(e) => update((p) => ({ ...p, sections: p.sections.map((x) => (x.group?.id === b.group?.id ? { ...x, group: { id: x.group!.id, label: e.target.value } } : x)) }))} className="h-7 flex-1 text-xs" />
                <Button size="icon-xs" variant="ghost" disabled={bi === 0} onClick={() => move(b.items.map((x) => x.id), -1)} aria-label={`Subir grupo ${b.group.label}`}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button size="icon-xs" variant="ghost" disabled={bi === blocks.length - 1} onClick={() => move(b.items.map((x) => x.id), 1)} aria-label={`Descer grupo ${b.group.label}`}>
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button size="icon-xs" variant="ghost" onClick={() => ungroup(b.group!.id)} aria-label={`Desfazer grupo ${b.group.label}`}>
                  <Ungroup aria-hidden="true" />
                </Button>
              </div>
              <ul className="flex flex-col gap-1">{b.items.map((s) => row(s, page.sections.indexOf(s), page.sections.length, true))}</ul>
            </li>
          ) : (
            row(b.items[0] as StoreSection, page.sections.indexOf(b.items[0] as StoreSection), page.sections.length, false)
          ),
        )}
      </ol>

      <Button variant={adding ? 'subtle' : 'secondary'} size="sm" icon={<Plus aria-hidden="true" />} onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
        Adicionar componente
      </Button>
      {adding && (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-3">
          {kindsByGroup.map(({ g, kinds }) => {
            const usable = kinds.filter((k) => fitFor(config.templateId, k) !== 'unavailable')
            if (!usable.length) return null
            return (
              <div key={g} className="flex flex-col gap-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</p>
                <ul className="flex flex-col gap-1">
                  {usable.map((k) => {
                    const fit = fitFor(config.templateId, k)
                    const rule = canAdd(config, page, k)
                    return (
                      <li key={k}>
                        <button type="button" disabled={!rule.ok} onClick={() => add(k)} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="text-sm font-medium">{SECTION_DEFS[k].label}</span>
                            <span className="text-xs text-muted-foreground">{rule.ok ? SECTION_DEFS[k].description : rule.reason}</span>
                          </span>
                          <Badge tone={FIT_TONE[fit]}>{FIT_LABEL[fit]}</Badge>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
          <p className="text-xs text-muted-foreground">
            {`Fora deste modelo: ${SECTION_KINDS.filter((k) => fitFor(config.templateId, k) === 'unavailable').map((k) => SECTION_DEFS[k].label.toLowerCase()).join(', ') || 'nada'}. Troque de modelo se precisar deles.`}
          </p>
        </div>
      )}

      {config.favorites.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Meus componentes</p>
          <ul className="flex flex-col gap-1">
            {config.favorites.map((f) => (
              <li key={f.id} className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-muted">
                <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                <Button size="xs" variant="ghost" onClick={() => insertFavorite(f)}>
                  Inserir
                </Button>
                <Button size="icon-xs" variant="ghost" onClick={() => api.removeFavorite(f.id)} aria-label={`Excluir ${f.name}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
        <p className="font-semibold text-foreground">Fluxo do pedido</p>
        Catálogo, detalhe do produto, sacola, revisão e confirmação são automáticos e seguem o modelo. Ajuste regras na aba Pedido e teste em “Testar compra”.
      </div>
    </div>
  )
}
