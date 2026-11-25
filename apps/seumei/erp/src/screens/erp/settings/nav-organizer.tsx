'use client'

import { ArrowDown, ArrowUp, FolderPlus, RotateCcw, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { type CustomNavGroup, MAX_CUSTOM_GROUPS, MAX_GROUP_LABEL, assignItem, hiddenItemsOf, moveGroup } from '@/domain/navigation/prefs'
import { useExperience } from '@/screens/erp/shell/experience'
import { ALL_NAV_ENTRIES, sideMenuEntries } from '@/screens/erp/shell/nav'
import { useNavPrefs } from '@/screens/erp/shell/nav-prefs'
import { useErp } from '@/mocks/store'
import { Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Input, Select } from '@matriz/primitives'

let seq = 0
const newId = () => `g${Date.now().toString(36)}${(++seq).toString(36)}`

/**
 * Personal menu groups. Only reorganizes what is already available: the list of items comes from
 * the resolver, unavailable items stay stored (counted, never linked) and the original groups
 * are not edited.
 */
export function NavOrganizer() {
  const state = useErp()
  const { experience, home } = useExperience()
  const nav = useNavPrefs()
  const { toast } = useToast()
  const groups = nav.prefs.groups
  const [focusId, setFocusId] = useState<string | null>(null)

  const available = useMemo(() => sideMenuEntries({ experience, simpleMode: state.settings.simpleMode, homeRetired: home.retired }), [experience, state.settings.simpleMode, home.retired])
  const availableIds = useMemo(() => new Set(available.map((e) => e.id)), [available])
  const labelOf = (id: string) => ALL_NAV_ENTRIES.find((e) => e.id === id)?.label ?? id
  const owned = new Set(groups.flatMap((g) => g.items))

  const save = (next: CustomNavGroup[]) => nav.setGroups(next)
  const patch = (id: string, change: Partial<CustomNavGroup>) => save(groups.map((g) => (g.id === id ? { ...g, ...change } : g)))

  const options = (group: CustomNavGroup) => {
    const bySection = new Map<string, { value: string; label: string }[]>()
    for (const e of available) {
      if (group.items.includes(e.id)) continue
      const list = bySection.get(e.group) ?? []
      list.push({ value: e.id, label: owned.has(e.id) ? `${e.label} (mover de outro grupo)` : e.label })
      bySection.set(e.group, list)
    }
    return [...bySection].map(([label, opts]) => ({ label, options: opts }))
  }

  return (
    <Panel
      title="Organizar menu"
      description="Crie grupos seus no topo do menu. Só muda para você; os grupos originais continuam iguais e voltam ao excluir um grupo."
      actions={
        nav.customized && (
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw aria-hidden="true" />}
            onClick={() => {
              nav.reset()
              toast({ title: 'Menu original restaurado', description: 'Seus grupos, fixados e grupos recolhidos foram limpos.', tone: 'success' })
            }}
          >
            Restaurar menu original
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {groups.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-border p-4">
            <p className="text-sm font-medium">Nenhum grupo seu ainda</p>
            <p className="text-sm text-muted-foreground">Exemplo: um grupo “Meu dia” com Balcão, Pedidos e Caixa no topo do menu.</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-3">
            {groups.map((g, i) => {
              const hidden = hiddenItemsOf(g, availableIds)
              const visible = g.items.filter((id) => availableIds.has(id))
              const opts = options(g)
              return (
                <li key={g.id} className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-sm font-medium">
                      Nome do grupo
                      <Input
                        value={g.label}
                        maxLength={MAX_GROUP_LABEL}
                        autoFocus={focusId === g.id}
                        onChange={(e) => patch(g.id, { label: e.target.value })}
                        onBlur={(e) => !e.target.value.trim() && patch(g.id, { label: 'Meu grupo' })}
                      />
                    </label>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" icon={<ArrowUp aria-hidden="true" />} disabled={i === 0} onClick={() => save(moveGroup(groups, g.id, -1))} aria-label={`Subir ${g.label}`} />
                      <Button variant="ghost" size="sm" icon={<ArrowDown aria-hidden="true" />} disabled={i === groups.length - 1} onClick={() => save(moveGroup(groups, g.id, 1))} aria-label={`Descer ${g.label}`} />
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Trash2 aria-hidden="true" />}
                        onClick={() => {
                          save(groups.filter((x) => x.id !== g.id))
                          toast({ title: `Grupo “${g.label}” excluído`, description: 'Os itens voltaram aos grupos originais.', tone: 'info' })
                        }}
                        aria-label={`Excluir ${g.label}`}
                      />
                    </div>
                  </div>

                  {visible.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5" aria-label={`Itens de ${g.label}`}>
                      {visible.map((id) => (
                        <li key={id} className="flex items-center gap-1 rounded-lg border border-border bg-card py-1 pl-2.5 pr-1 text-sm">
                          {labelOf(id)}
                          <button
                            type="button"
                            onClick={() => patch(g.id, { items: g.items.filter((x) => x !== id) })}
                            className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Tirar ${labelOf(id)} de ${g.label}`}
                          >
                            <X className="size-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sem itens visíveis: o grupo não aparece no menu até você adicionar um.</p>
                  )}

                  {hidden.length > 0 && (
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge tone="neutral">{hidden.length} guardado(s)</Badge>
                      {hidden.map(labelOf).join(', ')} — indisponível agora; volta quando o módulo for reativado.
                    </p>
                  )}

                  {opts.length > 0 && (
                    <label className="flex max-w-sm flex-col gap-1.5 text-sm font-medium">
                      Adicionar item
                      <Select
                        size="sm"
                        value=""
                        placeholder="Escolha uma tela…"
                        options={opts}
                        onChange={(e) => e.target.value && save(assignItem(groups, g.id, e.target.value))}
                      />
                    </label>
                  )}
                </li>
              )
            })}
          </ol>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            icon={<FolderPlus aria-hidden="true" />}
            disabled={groups.length >= MAX_CUSTOM_GROUPS}
            onClick={() => {
              const id = newId()
              setFocusId(id)
              save([...groups, { id, label: 'Novo grupo', items: [] }])
            }}
          >
            Novo grupo
          </Button>
          <span className="text-xs text-muted-foreground">
            {groups.length}/{MAX_CUSTOM_GROUPS} grupos · fixar um item continua no ícone de alfinete do menu
          </span>
        </div>
      </div>
    </Panel>
  )
}
