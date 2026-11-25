'use client'

import { Store } from 'lucide-react'
import { useState } from 'react'
import { money } from '@/formatters'
import { useErp } from '@/mocks/store'
import { Panel } from '@matriz/blocks'
import { SegmentedControl } from '@matriz/primitives'
import { ProductThumb } from '@matriz/product-ui/seumei-erp'
import type { ProductDraft } from './product-form'

/** Live preview of the draft in the two places customers and staff see it. */
export function ProductPreview({ draft }: { draft: ProductDraft }) {
  const state = useErp()
  const [where, setWhere] = useState<'pos' | 'store'>('pos')
  const color = state.categories.find((c) => c.id === draft.categoryId)?.color
  const name = draft.name || 'Nome do produto'
  const price = draft.variants[0]?.priceCents ?? 0
  return (
    <Panel title="Prévia" description="Atualiza enquanto você digita." actions={<SegmentedControl size="sm" label="Onde ver a prévia" value={where} onValueChange={setWhere} options={[{ value: 'pos', label: 'Balcão' }, { value: 'store', label: 'Loja' }]} />}>
      {where === 'pos' ? (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-border-strong bg-card p-3 shadow-hard">
          <ProductThumb name={name} image={draft.image} color={color} size="lg" />
          <span className="line-clamp-2 font-semibold leading-snug">{name}</span>
          <span className="tabular text-sm font-bold">{price ? money(price) : 'R$ —'}</span>
          {draft.variants.length > 1 && <span className="text-xs text-muted-foreground">{draft.variants.length} opções</span>}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="flex items-center gap-1.5 border-b border-border px-3 py-2 text-xs text-muted-foreground">
            <Store className="size-3.5" aria-hidden="true" />
            Prévia da vitrine
          </div>
          <div className="flex flex-col gap-2 p-3">
            {draft.image ? <img src={draft.image} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" /> : <ProductThumb name={name} color={color} size="xl" className="aspect-[4/3] w-full rounded-xl" />}
            <span className="font-display text-lg font-semibold leading-tight">{name}</span>
            <span className="line-clamp-3 text-sm text-muted-foreground">{draft.description || 'Sua descrição aparece aqui.'}</span>
            <div className="flex flex-wrap gap-1.5">
              {draft.variants.map((v, i) => (
                <span key={i} className="rounded-full border border-border px-2.5 py-1 text-xs">
                  {v.name || 'Opção'} · {v.priceCents ? money(v.priceCents) : '—'}
                </span>
              ))}
            </div>
            {!draft.channels.includes('online') && <p className="text-xs font-medium text-warning">Este produto não está marcado para a loja online.</p>}
          </div>
        </div>
      )}
    </Panel>
  )
}
