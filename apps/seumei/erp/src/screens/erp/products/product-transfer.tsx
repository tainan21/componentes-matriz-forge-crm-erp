'use client'

import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useErp, useErpActions } from '@/mocks/store'
import { LinkButton, ModuleGate } from '@/screens/erp/common/helpers'
import { Callout, ExportPanel, ImportWizard, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { PRODUCT_STATUS, PRODUCT_TYPE } from '@matriz/product-ui/seumei-erp'
import { downloadCsv } from '@matriz/react-utils'
import type { Product } from '@/mocks/types'

type P = Product
type V = Product['variants'][number]

const SAMPLE = {
  fileName: 'cardapio-inverno.csv',
  rows: [
    ['nome', 'preço', 'sku', 'categoria', 'descrição'],
    ['Chocolate quente', '14,00', 'CAF-CHQ', 'Cafés', 'Cremoso, com chantilly'],
    ['Pão de queijo recheado', '7,50', 'PAO-PDQ-R', 'Pães', 'Requeijão cremoso'],
    ['Espresso', '7,00', 'CAF-ESP', 'Cafés', 'Duplicado de propósito'],
    ['Torrada', '', 'PAO-TOR', 'Pães', 'Sem preço: deve ser rejeitada'],
    ['Quentão', '12,00', 'GEL-QUE', 'Inexistente', 'Categoria nova vira Cafés'],
  ],
}

export function ProductImport() {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const skus = new Set(state.products.flatMap((p) => p.variants.map((v) => v.sku.toUpperCase())))
  return (
    <ModuleGate module="catalog">
      <PageLayout width="narrow">
        <PageHeader
          title="Importar produtos"
          description="Traga seu cardápio de uma planilha. Você vê a prévia, os duplicados e os erros antes de confirmar."
          actions={
            <LinkButton href="/erp/products" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Produtos
            </LinkButton>
          }
        />
        <Panel>
          <ImportWizard
            entity="produtos"
            sample={SAMPLE}
            fields={[
              { id: 'name', label: 'Nome', required: true, aliases: ['nome', 'produto', 'name'] },
              { id: 'price', label: 'Preço', required: true, aliases: ['preco', 'preço', 'valor', 'price'] },
              { id: 'sku', label: 'SKU', required: true, aliases: ['sku', 'codigo', 'código'] },
              { id: 'category', label: 'Categoria', aliases: ['categoria', 'category'] },
              { id: 'description', label: 'Descrição', aliases: ['descricao', 'descrição', 'description'] },
            ]}
            validate={(row, i, all) => {
              if (!row.name?.trim()) return { status: 'error', message: 'Sem nome', field: 'name' }
              const price = Number((row.price ?? '').replace(',', '.'))
              if (!row.price || !Number.isFinite(price) || price <= 0) return { status: 'error', message: 'Preço ausente ou inválido', field: 'price' }
              if (!row.sku?.trim()) return { status: 'error', message: 'Sem SKU', field: 'sku' }
              if (all.findIndex((r) => r.sku?.toUpperCase() === row.sku.toUpperCase()) !== i) return { status: 'error', message: 'SKU repetido no arquivo', field: 'sku' }
              if (skus.has(row.sku.toUpperCase())) return { status: 'duplicate', message: 'SKU já existe no catálogo' }
              return { status: 'ok' }
            }}
            confirmNotice={<Callout tone="info">Produtos novos entram como rascunho, com a tag “importado”. Nada vai para o balcão ou para a loja sem você ativar.</Callout>}
            onConfirm={(rows, opts) => {
              const accepted = actions.importProducts(rows, opts.duplicates)
              return { accepted, skipped: rows.length - accepted, rejected: 0 }
            }}
            onDone={() => router.push('/erp/products')}
          />
        </Panel>
      </PageLayout>
    </ModuleGate>
  )
}

export function ProductExport() {
  const state = useErp()
  const { toast } = useToast()
  const cats = new Map(state.categories.map((c) => [c.id, c.name]))
  const scopes = [
    { id: 'active', label: 'Ativos', rows: state.products.filter((p) => p.status === 'active') },
    { id: 'all', label: 'Todos, menos arquivados', rows: state.products.filter((p) => p.status !== 'archived') },
    { id: 'everything', label: 'Tudo, inclusive arquivados', rows: state.products },
  ]
  const columns = [
    { id: 'name', label: 'Nome', get: (p: P, _v: V) => p.name },
    { id: 'variant', label: 'Variante', get: (_p: P, v: V) => v.name },
    { id: 'sku', label: 'SKU', get: (_p: P, v: V) => v.sku },
    { id: 'price', label: 'Preço', get: (_p: P, v: V) => (v.priceCents / 100).toFixed(2).replace('.', ',') },
    { id: 'category', label: 'Categoria', get: (p: P) => cats.get(p.categoryId) ?? '' },
    { id: 'type', label: 'Tipo', get: (p: P) => PRODUCT_TYPE[p.type] },
    { id: 'status', label: 'Status', get: (p: P) => PRODUCT_STATUS[p.status].label },
    { id: 'channels', label: 'Canais', get: (p: P) => p.channels.join('|'), defaultOn: false },
    { id: 'description', label: 'Descrição', get: (p: P) => p.description, defaultOn: false },
  ]
  return (
    <ModuleGate module="catalog">
      <PageLayout width="narrow">
        <PageHeader
          title="Exportar produtos"
          description="Gera um CSV com uma linha por variante, separado por ponto e vírgula para abrir direto no Excel ou no Google Planilhas."
          actions={
            <LinkButton href="/erp/products" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Produtos
            </LinkButton>
          }
        />
        <Panel>
          <ExportPanel
            entity="produtos"
            columns={columns.map(({ id, label, defaultOn }) => ({ id, label, defaultOn }))}
            scopes={scopes.map((s) => ({ id: s.id, label: s.label, count: s.rows.length }))}
            onExport={(ids, scopeId) => {
              const scope = scopes.find((s) => s.id === scopeId) ?? scopes[0]
              const cols = columns.filter((c) => ids.includes(c.id))
              downloadCsv(
                `produtos-${scopeId}.csv`,
                cols.map((c) => c.label),
                scope.rows.flatMap((p) => p.variants.map((v) => cols.map((c) => c.get(p, v)))),
              )
              toast({ title: 'CSV gerado', description: `${scope.rows.length} produtos exportados no seu navegador.`, tone: 'success' })
            }}
          />
        </Panel>
      </PageLayout>
    </ModuleGate>
  )
}
