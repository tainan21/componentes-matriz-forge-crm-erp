'use client'

import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, History, Scale, TrendingDown, TrendingUp } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmtDateTime, money, qty, relative } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { Ingredient, Unit } from '@/mocks/types'
import { LinkButton, ModuleGate, RecordNotFound, useUndoToast } from '@/screens/erp/common/helpers'
import { Callout, ConfirmDialog, DescriptionList, PageHeader, PageLayout, Panel, SaveBar } from '@matriz/blocks'
import { Badge, Button, CurrencyInput, Field, Input, Select } from '@matriz/primitives'
import { STOCK_STATUS, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn, MzLink, useUnsavedChangesGuard } from '@matriz/react-utils'
import { EmptyState, Timeline } from '@matriz/ui'

const UNITS: { value: Unit; label: string }[] = [
  { value: 'kg', label: 'Quilo (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'un', label: 'Unidade (un)' },
]

type Draft = Pick<Ingredient, 'name' | 'code' | 'unit' | 'group' | 'minimum' | 'costCents' | 'supplierId'>

export function IngredientEdit({ ingredientId }: { ingredientId: string }) {
  const state = useErp()
  const ing = state.ingredients.find((i) => i.id === ingredientId)
  return (
    <ModuleGate requires="stock.ingredients">
      {ing ? <EditInner key={ing.id} ing={ing} /> : <RecordNotFound entity="Ingrediente" backHref="/erp/ingredients" backLabel="Ingredientes" />}
    </ModuleGate>
  )
}

function EditInner({ ing }: { ing: Ingredient }) {
  const state = useErp()
  const d = derive(state)
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const router = useRouter()
  const view = d.ingredients.find((i) => i.id === ing.id)!
  const initial: Draft = { name: ing.name, code: ing.code, unit: ing.unit, group: ing.group, minimum: ing.minimum, costCents: ing.costCents, supplierId: ing.supplierId }
  const [draft, setDraft] = useState<Draft>(initial)
  const [minText, setMinText] = useState(String(ing.minimum))
  const [confirmUnit, setConfirmUnit] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((x) => ({ ...x, [k]: v }))
  const groups = [...new Set(state.ingredients.map((i) => i.group))].sort()
  const dupe = state.ingredients.some((i) => i.id !== ing.id && i.name.trim().toLowerCase() === draft.name.trim().toLowerCase())
  const errors = {
    name: !draft.name.trim() ? 'Dê um nome' : dupe ? 'Já existe um ingrediente com esse nome' : undefined,
    minimum: minText === '' || Number(minText) < 0 ? 'Informe o mínimo (pode ser 0)' : undefined,
  }
  const valid = !errors.name && !errors.minimum
  const dirty = JSON.stringify({ ...draft, minimum: Number(minText) }) !== JSON.stringify(initial)
  useUnsavedChangesGuard(dirty)

  const uses = state.recipes
    .filter((r) => r.items.some((it) => it.ingredientId === ing.id))
    .map((r) => {
      const v = d.variantById.get(r.variantId)
      const it = r.items.find((x) => x.ingredientId === ing.id)!
      const before = d.recipeCost.get(r.variantId) ?? null
      const deltaPerPortion = ((draft.costCents - ing.costCents) * it.quantity) / Math.max(1, r.yield)
      const after = before === null ? null : Math.round(before + deltaPerPortion)
      const price = v?.variant.priceCents ?? 0
      const margin = (c: number | null) => (c === null || price <= 0 ? null : ((price - c) / price) * 100)
      return { r, v, it, before, after, mBefore: margin(before), mAfter: margin(after) }
    })
    .sort((a, b) => (a.mAfter ?? 100) - (b.mAfter ?? 100))
  const costChanged = draft.costCents !== ing.costCents
  const unitChanged = draft.unit !== ing.unit
  const squeezed = uses.filter((u) => u.mAfter !== null && u.mAfter < 30)
  const history = state.audit.filter((a) => a.entity.id === ing.id).slice(0, 8)

  const commit = () => {
    actions.updateIngredient(ing.id, { ...draft, name: draft.name.trim(), code: draft.code?.trim() || null, minimum: Number(minText) })
    undoToast('Ingrediente atualizado', costChanged ? `Custo de ${uses.length} ficha(s) recalculado.` : draft.name)
    setConfirmUnit(false)
  }
  const save = () => {
    if (!valid) return
    if (unitChanged && (view.balance !== 0 || uses.length > 0)) setConfirmUnit(true)
    else commit()
  }

  return (
    <PageLayout>
      <PageHeader
        eyebrow="Ingrediente"
        title={ing.name}
        description="Dados mestres do insumo. Saldo e movimentos ficam no Estoque e não mudam por aqui."
        meta={
          <>
            <VocabBadge meta={STOCK_STATUS[view.status]} />
            {!ing.active && <Badge tone="neutral">Arquivado</Badge>}
            <span className="text-sm text-muted-foreground">
              Saldo {qty(view.balance, ing.unit)} · {uses.length} ficha(s) técnica(s)
            </span>
          </>
        }
        actions={
          <>
            <LinkButton href="/erp/ingredients" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Ingredientes
            </LinkButton>
            <LinkButton href={`/erp/stock/${ing.id}`} variant="secondary" icon={<Scale aria-hidden="true" />}>
              Saldo e movimentos
            </LinkButton>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Identificação">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" required error={errors.name} className="sm:col-span-2">
                <Input value={draft.name} onChange={(e) => set('name', e.target.value)} />
              </Field>
              <Field label="Código" optional hint="Interno, para etiquetas e importação.">
                <Input value={draft.code ?? ''} onChange={(e) => set('code', e.target.value || null)} placeholder="Ex.: FAR-01" />
              </Field>
              <Field label="Grupo">
                <Select value={draft.group} onChange={(e) => set('group', e.target.value)} options={groups.map((g) => ({ value: g, label: g }))} />
              </Field>
            </div>
          </Panel>
          <Panel title="Medida e custo" description="O custo alimenta todas as fichas técnicas e margens em tempo real.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Unidade" hint={unitChanged ? 'Trocar a unidade não converte saldo nem quantidades das receitas.' : 'Unidade em que você compra e conta.'}>
                <Select value={draft.unit} onChange={(e) => set('unit', e.target.value as Unit)} options={UNITS} />
              </Field>
              <Field label={`Custo por ${draft.unit}`} hint={costChanged ? `Antes: ${money(ing.costCents)}/${ing.unit}` : undefined}>
                <CurrencyInput valueCents={draft.costCents} onValueChange={(v) => set('costCents', v ?? 0)} />
              </Field>
              <Field label="Mínimo em estoque" required error={errors.minimum} hint="Abaixo disso vira alerta e entra na compra sugerida.">
                <Input type="number" min={0} step={draft.unit === 'un' ? 1 : 0.1} value={minText} onChange={(e) => setMinText(e.target.value)} suffix={draft.unit} />
              </Field>
              <Field label="Fornecedor principal" optional>
                <Select value={draft.supplierId ?? ''} onChange={(e) => set('supplierId', e.target.value || null)} options={[{ value: '', label: 'Nenhum' }, ...state.suppliers.filter((s) => s.active).map((s) => ({ value: s.id, label: s.name }))]} />
              </Field>
            </div>
          </Panel>
          <Panel
            title="Impacto nas fichas técnicas"
            description={costChanged ? 'Prévia com o novo custo. Nada muda até salvar.' : 'Altere o custo para ver o efeito em cada produto.'}
            flush
          >
            {uses.length === 0 ? (
              <div className="p-5">
                <EmptyState title="Nenhuma ficha usa este ingrediente" description="Ele pode ser arquivado sem afetar produtos." />
              </div>
            ) : (
              <>
                {costChanged && squeezed.length > 0 && (
                  <div className="px-5 pt-4">
                    <Callout tone="warning" title={`${squeezed.length} produto(s) ficam com margem abaixo de 30%`} action={<LinkButton href="/erp/pricing" size="sm" variant="secondary">Revisar preços</LinkButton>}>
                      Considere ajustar o preço no estúdio de preços depois de salvar.
                    </Callout>
                  </div>
                )}
                <ul className="divide-y divide-border">
                  {uses.map(({ r, v, it, before, after, mBefore, mAfter }) => {
                    const worse = mAfter !== null && mBefore !== null && mAfter < mBefore - 0.05
                    const better = mAfter !== null && mBefore !== null && mAfter > mBefore + 0.05
                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                        <MzLink href={`/erp/products/${r.productId}/recipe`} className="min-w-0 flex-1 hover:underline">
                          <span className="block truncate font-medium">{v ? `${v.product.name}${v.product.variants.length > 1 ? ` · ${v.variant.name}` : ''}` : 'Variante removida'}</span>
                          <span className="block text-xs text-muted-foreground">
                            {qty(it.quantity, ing.unit)} por receita · rende {r.yield}
                          </span>
                        </MzLink>
                        <span className="tabular flex items-center gap-1.5 text-sm">
                          {money(before ?? 0)}
                          {costChanged && (
                            <>
                              <ArrowRight className="size-3.5 text-muted-foreground" aria-label="passa para" />
                              <span className="font-semibold">{money(after ?? 0)}</span>
                            </>
                          )}
                        </span>
                        <span className={cn('tabular flex w-24 items-center justify-end gap-1 text-sm font-semibold', worse && 'text-destructive', better && 'text-success')}>
                          {worse && <TrendingDown className="size-3.5" aria-hidden="true" />}
                          {better && <TrendingUp className="size-3.5" aria-hidden="true" />}
                          {mAfter === null ? '—' : `${mAfter.toFixed(1).replace('.', ',')}%`}
                          <span className="sr-only">de margem</span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </Panel>
        </div>
        <aside className="flex flex-col gap-6" aria-label="Contexto do ingrediente">
          <Panel title="Estoque agora">
            <DescriptionList
              items={[
                { label: 'Saldo', value: qty(view.balance, ing.unit) },
                { label: 'Consumo médio', value: view.dailyUse > 0 ? `${qty(view.dailyUse, ing.unit)}/dia` : 'sem consumo recente' },
                { label: 'Cobertura', value: view.coverageDays === null ? '—' : `${Math.floor(view.coverageDays)} dia(s)` },
                { label: 'A caminho', value: view.incoming > 0 ? qty(view.incoming, ing.unit) : '—' },
                { label: 'Último movimento', value: view.lastMovementAt ? relative(view.lastMovementAt) : '—' },
              ]}
            />
          </Panel>
          <Panel title="Histórico de cadastro" actions={<History className="size-4 text-muted-foreground" aria-hidden="true" />}>
            {history.length ? <Timeline items={history.map((h) => ({ id: h.id, title: h.action, description: h.detail, time: fmtDateTime(h.at), actor: d.memberName.get(h.actorId) }))} /> : <p className="text-sm text-muted-foreground">Sem alterações registradas.</p>}
          </Panel>
          <Panel title={ing.active ? 'Arquivar' : 'Reativar'}>
            <p className="mb-3 text-sm text-muted-foreground">{ing.active ? 'Some das listas e da compra sugerida. Fichas que usam continuam calculando.' : 'Volta para as listas e alertas.'}</p>
            <Button variant="secondary" icon={ing.active ? <Archive aria-hidden="true" /> : <ArchiveRestore aria-hidden="true" />} onClick={() => (ing.active ? setArchiving(true) : (actions.updateIngredient(ing.id, { active: true }), undoToast('Ingrediente reativado')))}>
              {ing.active ? 'Arquivar ingrediente' : 'Reativar ingrediente'}
            </Button>
          </Panel>
        </aside>
      </div>
      <SaveBar dirty={dirty} message={valid ? 'Alterações no cadastro ainda não salvas' : 'Corrija os campos destacados'} onDiscard={() => (setDraft(initial), setMinText(String(ing.minimum)))} onSave={save} />
      <ConfirmDialog
        open={confirmUnit}
        onOpenChange={setConfirmUnit}
        tone="danger"
        title={`Trocar unidade de ${ing.unit} para ${draft.unit}?`}
        consequences={[`O saldo atual (${view.balance}) passa a ser lido como ${qty(view.balance, draft.unit)}, sem conversão.`, `${uses.length} ficha(s) técnica(s) mantêm as quantidades numéricas e devem ser revisadas.`, 'Recomendado: faça uma contagem logo depois.']}
        confirmLabel="Trocar mesmo assim"
        onConfirm={commit}
      />
      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        title={`Arquivar ${ing.name}?`}
        consequences={uses.length ? [`Continua nas ${uses.length} ficha(s) que já o usam.`, 'Não aparece mais para novas receitas nem na compra sugerida.'] : ['Não aparece mais nas listas nem na compra sugerida.']}
        confirmLabel="Arquivar"
        onConfirm={() => {
          actions.updateIngredient(ing.id, { active: false })
          setArchiving(false)
          undoToast('Ingrediente arquivado')
          router.push('/erp/ingredients')
        }}
      />
    </PageLayout>
  )
}
