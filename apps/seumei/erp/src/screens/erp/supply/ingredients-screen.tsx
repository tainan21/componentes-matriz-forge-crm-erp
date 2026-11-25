'use client'

import { Archive, ArchiveRestore, Plus } from 'lucide-react'
import { useState } from 'react'
import { money, qty } from '@/formatters'
import { type IngredientView, derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Unit } from '@/mocks/types'
import { ModuleGate, useUndoToast } from '@/screens/erp/common/helpers'
import { CollectionToolbar, DataTable, type DataColumn, Drawer, type FilterValues, PageHeader, PageLayout, Panel, SectionTabs, applyFilters, matchesSearch } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, Select } from '@matriz/primitives'
import { STOCK_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { EmptyState } from '@matriz/ui'
import { STOCK_TABS } from './stock-screens'

const UNITS: { value: Unit; label: string }[] = [
  { value: 'kg', label: 'Quilo (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'un', label: 'Unidade (un)' },
]

export function IngredientsScreen() {
  return (
    <ModuleGate requires="stock.ingredients">
      <Inner />
    </ModuleGate>
  )
}

function Inner() {
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('active')
  const [filters, setFilters] = useState<FilterValues>({})
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const groups = [...new Set(d.ingredients.map((i) => i.group))].sort()
  const usage = new Map<string, number>()
  for (const r of state.recipes) for (const it of r.items) usage.set(it.ingredientId, (usage.get(it.ingredientId) ?? 0) + 1)
  const rows = applyFilters(
    d.ingredients.filter((i) => (view === 'active' ? i.active : view === 'unused' ? i.active && !usage.has(i.id) : !i.active)).filter((i) => matchesSearch(search, i.name, i.code ?? '', i.group)),
    filters,
    { group: (i) => i.group, unit: (i) => i.unit, supplier: (i) => i.supplierId ?? 'none' },
  )
  const columns: DataColumn<IngredientView>[] = [
    { id: 'name', header: 'Ingrediente', sortValue: (i) => i.name, cell: (i) => <span className="font-medium">{i.name}</span> },
    { id: 'code', header: 'Código', hideBelow: 'lg', cell: (i) => <span className="font-mono text-xs text-muted-foreground">{i.code ?? '—'}</span> },
    { id: 'group', header: 'Grupo', sortValue: (i) => i.group, cell: (i) => <Badge tone="neutral">{i.group}</Badge> },
    { id: 'cost', header: 'Custo', align: 'right', sortValue: (i) => i.costCents, cell: (i) => <span className="tabular">{money(i.costCents)}/{i.unit}</span> },
    { id: 'min', header: 'Mínimo', align: 'right', hideBelow: 'lg', cell: (i) => <span className="tabular">{qty(i.minimum, i.unit)}</span> },
    { id: 'supplier', header: 'Fornecedor', hideBelow: 'xl', cell: (i) => <span className="text-sm">{i.supplierId ? d.supplierName.get(i.supplierId) : <span className="text-muted-foreground">—</span>}</span> },
    { id: 'usage', header: 'Receitas', align: 'right', sortValue: (i) => usage.get(i.id) ?? 0, cell: (i) => <span className="tabular text-sm">{usage.get(i.id) ?? 0}</span> },
    { id: 'status', header: 'Saldo', cell: (i) => <VocabBadge meta={STOCK_STATUS[i.status]} /> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Ingredientes"
        description="O cadastro dos insumos: unidade, custo, mínimo e fornecedor. O saldo vive em Estoque."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing('new')}>
            Novo ingrediente
          </Button>
        }
        tabs={<SectionTabs items={STOCK_TABS} active="/erp/ingredients" label="Estoque" />}
      />
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Nome, código ou grupo"
            views={[
              { id: 'active', label: 'Ativos', count: d.ingredients.filter((i) => i.active).length },
              { id: 'unused', label: 'Sem receita', count: d.ingredients.filter((i) => i.active && !usage.has(i.id)).length },
              { id: 'archived', label: 'Arquivados', count: d.ingredients.filter((i) => !i.active).length },
            ]}
            activeView={view}
            onViewChange={setView}
            filters={[
              { id: 'group', label: 'Grupo', multiple: true, options: groups.map((g) => ({ value: g, label: g })) },
              { id: 'unit', label: 'Unidade', multiple: true, options: UNITS },
              { id: 'supplier', label: 'Fornecedor', options: [...state.suppliers.map((s) => ({ value: s.id, label: s.name })), { value: 'none', label: 'Sem fornecedor' }] },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
          />
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(i) => i.id}
          caption="Ingredientes"
          rowHref={(i) => `/erp/ingredients/${i.id}/edit`}
          defaultSort={{ id: 'name', dir: 'asc' }}
          empty={<EmptyState variant="no-results" title="Nenhum ingrediente aqui" description="Troque a visão ou cadastre um novo." />}
        />
      </Panel>
      {editing && <IngredientDrawer id={editing === 'new' ? null : editing} groups={groups} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function IngredientDrawer({ id, groups, onClose }: { id: string | null; groups: string[]; onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const current = id ? state.ingredients.find((i) => i.id === id) : null
  const [name, setName] = useState(current?.name ?? '')
  const [code, setCode] = useState(current?.code ?? '')
  const [unit, setUnit] = useState<Unit>(current?.unit ?? 'kg')
  const [group, setGroup] = useState(current?.group ?? groups[0] ?? 'Mercearia')
  const [minimum, setMinimum] = useState(String(current?.minimum ?? ''))
  const [cost, setCost] = useState<number | null>(current?.costCents ?? null)
  const [supplierId, setSupplierId] = useState(current?.supplierId ?? '')
  const [tried, setTried] = useState(false)
  const dupe = state.ingredients.some((i) => i.id !== id && i.name.trim().toLowerCase() === name.trim().toLowerCase())
  const errors = {
    name: !name.trim() ? 'Dê um nome' : dupe ? 'Já existe um ingrediente com esse nome' : undefined,
    minimum: minimum === '' || Number(minimum) < 0 ? 'Informe o mínimo (pode ser 0)' : undefined,
    cost: cost === null ? 'Informe o custo por unidade' : undefined,
  }
  const ok = !errors.name && !errors.minimum && !errors.cost
  const save = () => {
    setTried(true)
    if (!ok) return
    const payload = { name: name.trim(), code: code.trim() || null, unit, group, minimum: Number(minimum), costCents: cost ?? 0, supplierId: supplierId || null }
    if (current) {
      actions.updateIngredient(current.id, payload)
      undoToast('Ingrediente atualizado', payload.name)
    } else {
      actions.createIngredient(payload)
      undoToast('Ingrediente cadastrado', 'Registre uma entrada em Estoque para ter saldo.')
    }
    onClose()
  }
  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={current ? 'Editar' : 'Novo'}
      title={current ? current.name : 'Ingrediente'}
      description={current ? 'Mudanças de custo refletem nas fichas técnicas e margens na hora.' : 'Cadastre o insumo uma vez; use em quantas receitas quiser.'}
      footer={
        <>
          {current && (
            <Button
              variant="ghost"
              className="mr-auto"
              icon={current.active ? <Archive aria-hidden="true" /> : <ArchiveRestore aria-hidden="true" />}
              onClick={() => {
                actions.updateIngredient(current.id, { active: !current.active })
                undoToast(current.active ? 'Ingrediente arquivado' : 'Ingrediente reativado')
                onClose()
              }}
            >
              {current.active ? 'Arquivar' : 'Reativar'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome" required error={tried ? errors.name : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Ex.: Farinha de trigo" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Código" optional>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: FAR-01" />
          </Field>
          <Field label="Grupo">
            <Input value={group} onChange={(e) => setGroup(e.target.value)} list="ing-groups" />
            <datalist id="ing-groups">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Unidade" hint={current ? 'Trocar a unidade não converte o saldo existente.' : undefined}>
            <Select value={unit} onChange={(e) => setUnit(e.target.value as Unit)} options={UNITS} />
          </Field>
          <Field label={`Custo por ${unit}`} required error={tried ? errors.cost : undefined}>
            <CurrencyInput valueCents={cost} onValueChange={setCost} />
          </Field>
          <Field label="Mínimo em estoque" required error={tried ? errors.minimum : undefined} hint="Abaixo disso, vira alerta.">
            <Input type="number" min={0} step={unit === 'un' ? 1 : 0.1} value={minimum} onChange={(e) => setMinimum(e.target.value)} suffix={unit} />
          </Field>
          <Field label="Fornecedor principal" optional>
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} options={[{ value: '', label: 'Nenhum' }, ...state.suppliers.filter((s) => s.active).map((s) => ({ value: s.id, label: s.name }))]} />
          </Field>
        </div>
      </div>
    </Drawer>
  )
}
