'use client'

import { Grid3x3, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Button, Field, Input } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const PRESETS = { Roupas: ['PP', 'P', 'M', 'G', 'GG'], Calçados: ['34', '35', '36', '37', '38', '39', '40'], Infantil: ['2', '4', '6', '8', '10'] }
const SWATCH: Record<string, string> = { Preto: '#111', Branco: '#f5f5f5', Off: '#ece4d4', Azul: '#2b5cd6', Verde: '#2f7d4f', Rosa: '#e28aa8', Vermelho: '#c9302c', Bege: '#cdb894', Cinza: '#8a8a8a' }

const key = (s: string, c: string) => `${s}|${c}`
const sku = (base: string, s: string, c: string) => `${base}-${c.slice(0, 3).toUpperCase()}-${s}`.replace(/\s+/g, '')

export function VariantsScreen() {
  const { toast } = useToast()
  const [name, setName] = useState('Camiseta Básica')
  const [base, setBase] = useState('CAM')
  const [price, setPrice] = useState('89.9')
  const [sizes, setSizes] = useState(PRESETS.Roupas)
  const [colors, setColors] = useState(['Preto', 'Branco', 'Azul'])
  const [stock, setStock] = useState<Record<string, number>>(() => ({ [key('M', 'Preto')]: 12, [key('G', 'Preto')]: 8, [key('P', 'Branco')]: 5, [key('M', 'Azul')]: 3 }))
  const [disabled, setDisabled] = useState<Set<string>>(() => new Set([key('PP', 'Azul')]))
  const [newSize, setNewSize] = useState('')
  const [newColor, setNewColor] = useState('')
  const [bulk, setBulk] = useState('')

  const active = sizes.flatMap((s) => colors.filter((c) => !disabled.has(key(s, c))).map((c) => key(s, c)))
  const total = active.reduce((t, k) => t + (stock[k] ?? 0), 0)
  const empty = active.filter((k) => !stock[k]).length

  const setCell = (k: string, v: string) => {
    const n = Math.max(0, Math.min(99_999, Math.trunc(Number(v) || 0)))
    setStock((s) => ({ ...s, [k]: n }))
  }
  const toggle = (k: string) => setDisabled((d) => { const n = new Set(d); n.has(k) ? n.delete(k) : n.add(k); return n })
  const fillRow = (s: string) => setStock((st) => ({ ...st, ...Object.fromEntries(colors.map((c) => [key(s, c), Number(bulk) || 0])) }))
  const fillCol = (c: string) => setStock((st) => ({ ...st, ...Object.fromEntries(sizes.map((s) => [key(s, c), Number(bulk) || 0])) }))
  const addSize = () => { const v = newSize.trim().toUpperCase(); if (v && !sizes.includes(v)) setSizes((x) => [...x, v]); setNewSize('') }
  const addColor = () => { const v = newColor.trim(); if (v && !colors.includes(v)) setColors((x) => [...x, v[0].toUpperCase() + v.slice(1)]); setNewColor('') }

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Grade de variantes"
        description="Monte a grade tamanho × cor, desligue combinações que não existem e lance o estoque de tudo de uma vez."
        leading={<span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Grid3x3 className="size-5" aria-hidden="true" /></span>}
        actions={<Button variant="primary" onClick={() => toast({ title: `${active.length} variantes salvas`, description: `${total} peças em estoque`, tone: 'success' })}>Salvar grade</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[20rem_1fr]">
        <div className="flex flex-col gap-4">
          <Panel title="Produto">
            <div className="flex flex-col gap-4">
              <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Prefixo SKU"><Input value={base} onChange={(e) => setBase(e.target.value.toUpperCase().slice(0, 6))} className="font-mono" /></Field>
                <Field label="Preço (R$)"><Input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className="tabular-nums" /></Field>
              </div>
            </div>
          </Panel>
          <Panel title="Tamanhos">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(PRESETS).map(([k, v]) => (
                  <button key={k} type="button" onClick={() => setSizes(v)} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground">{k}</button>
                ))}
              </div>
              <Chips items={sizes} onRemove={(v) => setSizes((x) => x.filter((y) => y !== v))} />
              <form onSubmit={(e) => { e.preventDefault(); addSize() }} className="flex gap-2">
                <Input value={newSize} onChange={(e) => setNewSize(e.target.value)} placeholder="Novo tamanho" aria-label="Novo tamanho" />
                <Button type="submit" variant="secondary" aria-label="Adicionar tamanho"><Plus className="size-4" aria-hidden="true" /></Button>
              </form>
            </div>
          </Panel>
          <Panel title="Cores">
            <div className="flex flex-col gap-3">
              <Chips items={colors} onRemove={(v) => setColors((x) => x.filter((y) => y !== v))} swatch />
              <form onSubmit={(e) => { e.preventDefault(); addColor() }} className="flex gap-2">
                <Input value={newColor} onChange={(e) => setNewColor(e.target.value)} placeholder="Ex.: Verde" aria-label="Nova cor" list="colors-list" />
                <datalist id="colors-list">{Object.keys(SWATCH).map((c) => <option key={c} value={c} />)}</datalist>
                <Button type="submit" variant="secondary" aria-label="Adicionar cor"><Plus className="size-4" aria-hidden="true" /></Button>
              </form>
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Variantes ativas" value={String(active.length)} />
            <Stat label="Peças em estoque" value={String(total)} />
            <Stat label="Sem estoque" value={String(empty)} tone={empty ? 'warn' : undefined} />
            <Stat label="Valor em estoque" value={brl.format(total * (Number(price.replace(',', '.')) || 0))} />
          </div>

          <Panel
            title={name || 'Grade'}
            description="Clique no canto da célula para desligar a combinação. Use “preencher” para lançar a mesma quantidade numa linha ou coluna."
            actions={<div className="flex items-center gap-2 text-sm"><label htmlFor="bulk" className="text-muted-foreground">Preencher com</label><Input id="bulk" value={bulk} onChange={(e) => setBulk(e.target.value.replace(/\D/g, ''))} className="w-20 tabular-nums" placeholder="0" /></div>}
            flush
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th scope="col" className="sticky left-0 bg-card px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Tam. \ Cor</th>
                    {colors.map((c) => (
                      <th key={c} scope="col" className="min-w-28 px-2 py-3">
                        <button type="button" onClick={() => fillCol(c)} disabled={!bulk} className="mx-auto flex items-center gap-2 rounded-lg px-2 py-1 font-medium text-foreground hover:bg-muted disabled:hover:bg-transparent" title={bulk ? `Preencher ${c} com ${bulk}` : undefined}>
                          <span className="size-3.5 rounded-full ring-1 ring-border" style={{ background: SWATCH[c] ?? 'var(--muted)' }} aria-hidden="true" />{c}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((s) => (
                    <tr key={s} className="border-t border-border">
                      <th scope="row" className="sticky left-0 bg-card px-4 py-2 text-left">
                        <button type="button" onClick={() => fillRow(s)} disabled={!bulk} className="rounded-lg px-2 py-1 font-mono font-semibold text-foreground hover:bg-muted disabled:hover:bg-transparent">{s}</button>
                      </th>
                      {colors.map((c) => {
                        const k = key(s, c)
                        const off = disabled.has(k)
                        const q = stock[k] ?? 0
                        return (
                          <td key={c} className="p-1.5">
                            <div className={cn('group relative rounded-xl border transition', off ? 'border-dashed border-border bg-transparent' : q === 0 ? 'border-warning/50 bg-warning/5' : 'border-border bg-muted/30')}>
                              {off ? (
                                <button type="button" onClick={() => toggle(k)} className="flex h-14 w-full items-center justify-center text-xs text-muted-foreground hover:text-foreground">Não existe</button>
                              ) : (
                                <>
                                  <input
                                    aria-label={`Estoque ${s} ${c}`}
                                    value={q}
                                    onChange={(e) => setCell(k, e.target.value)}
                                    inputMode="numeric"
                                    className="h-9 w-full rounded-t-xl bg-transparent text-center text-base font-semibold tabular-nums text-foreground outline-none focus:bg-background"
                                  />
                                  <span className="block truncate pb-1.5 text-center font-mono text-[10px] text-muted-foreground">{sku(base, s, c)}</span>
                                  <button type="button" onClick={() => toggle(k)} aria-label={`Desligar ${s} ${c}`} className="absolute -right-1.5 -top-1.5 hidden size-5 items-center justify-center rounded-full bg-foreground text-background group-hover:flex group-focus-within:flex">
                                    <X className="size-3" aria-hidden="true" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </PageLayout>
  )
}

function Chips({ items, onRemove, swatch }: { items: string[]; onRemove: (v: string) => void; swatch?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((v) => (
        <li key={v} className="inline-flex items-center gap-1.5 rounded-full bg-muted py-1 pl-2.5 pr-1 text-sm text-foreground">
          {swatch ? <span className="size-3 rounded-full ring-1 ring-border" style={{ background: SWATCH[v] ?? 'var(--muted-foreground)' }} aria-hidden="true" /> : null}
          {v}
          <button type="button" onClick={() => onRemove(v)} aria-label={`Remover ${v}`} className="flex size-5 items-center justify-center rounded-full hover:bg-background"><X className="size-3" aria-hidden="true" /></button>
        </li>
      ))}
    </ul>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'warn' }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn('text-xl font-semibold tabular-nums', tone === 'warn' ? 'text-warning' : 'text-foreground')}>{value}</span>
    </div>
  )
}
