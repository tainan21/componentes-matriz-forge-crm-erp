'use client'

import { History } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useErp, useErpActions } from '@/mocks/store'
import { ModuleGate } from '@/screens/erp/common/helpers'
import { Callout, PageHeader, PageLayout, useToast } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { useUnsavedChangesGuard } from '@matriz/react-utils'
import { type ProductDraft, ProductForm, emptyProduct, validateProduct } from './product-form'
import { ProductPreview } from './product-preview'

const DRAFT_KEY = 'seumei-erp-lab:product-draft'

function readDraft(): ProductDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as ProductDraft) : null
  } catch {
    return null
  }
}

export function ProductNew() {
  return (
    <ModuleGate module="catalog">
      <ProductNewInner />
    </ModuleGate>
  )
}

function ProductNewInner() {
  const state = useErp()
  const actions = useErpActions()
  const router = useRouter()
  const { toast } = useToast()
  const [recovered] = useState(() => readDraft())
  const [draft, setDraft] = useState<ProductDraft>(() => recovered ?? emptyProduct(state.categories[0]?.id ?? ''))
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [recoveredNotice, setRecoveredNotice] = useState(Boolean(recovered))
  const errors = validateProduct(draft, state.products)
  const dirty = draft.name.trim().length > 0 || draft.variants.some((v) => v.priceCents > 0)
  useUnsavedChangesGuard(dirty && !saving)

  useEffect(() => {
    if (saving) return
    try {
      if (dirty) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // Storage full or blocked: the draft only lives in memory.
    }
  }, [draft, dirty, saving])

  const submit = () => {
    setShowErrors(true)
    if (Object.keys(errors).length > 0) {
      toast({ title: 'Revise os campos destacados', description: `${Object.keys(errors).length} ponto(s) para ajustar.`, tone: 'warning' })
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setSaving(true)
    const id = actions.createProduct(draft)
    window.sessionStorage.removeItem(DRAFT_KEY)
    toast({ title: 'Produto criado', description: `${draft.name} já está ${draft.status === 'active' ? 'à venda' : 'salvo como rascunho'}.`, tone: 'success', action: { label: 'Montar ficha técnica', onClick: () => router.push(`/erp/products/${id}/recipe`) } })
    router.push(`/erp/products/${id}`)
  }

  return (
    <PageLayout>
      <PageHeader
        title="Novo produto"
        description="O essencial é nome, categoria e preço. Foto, variantes e ficha técnica podem vir depois."
        actions={
          <>
            <Button variant="ghost" onClick={() => router.push('/erp/products')}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={submit} loading={saving}>
              Criar produto
            </Button>
          </>
        }
      />
      {recoveredNotice && (
        <Callout
          tone="info"
          icon={<History aria-hidden="true" />}
          title="Recuperamos seu rascunho"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                window.sessionStorage.removeItem(DRAFT_KEY)
                setDraft(emptyProduct(state.categories[0]?.id ?? ''))
                setRecoveredNotice(false)
              }}
            >
              Começar do zero
            </Button>
          }
        >
          Você saiu desta tela sem salvar. Continuamos de onde parou.
        </Callout>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ProductForm draft={draft} onChange={setDraft} errors={errors} showErrors={showErrors} />
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <ProductPreview draft={draft} />
        </aside>
      </div>
    </PageLayout>
  )
}
