'use client'

import { CheckCircle2, Inbox, Package, Plus, Receipt, Send, Users } from 'lucide-react'
import { money } from '@/formatters'
import { type DataColumn, DataTable, Panel } from '@matriz/blocks'
import { Badge, Button, Checkbox, Field, Input, Select } from '@matriz/primitives'
import { type ColorMode, type GrammarId, ThemeScope, findGrammar, voiceOf } from '@matriz/themes'
import { StatCard, statGridClass } from '@matriz/ui'
import type { Density } from '@/domain/theme/policy'

export type PreviewScreen = 'inicio' | 'tabela' | 'formulario' | 'conversa'

export interface GrammarPreviewProps {
  grammar: GrammarId
  tint: string
  mode: Exclude<ColorMode, 'system'>
  density: Density
  screen: PreviewScreen
  /** Rendered inside the scope (contrast probes read the scope's real tokens). */
  probe?: React.ReactNode
}

interface Order {
  id: string
  customer: string
  status: 'preparing' | 'ready' | 'confirmed' | 'done'
  total: number
}

const ORDERS: Order[] = [
  { id: '#1042', customer: 'Ana Souza', status: 'preparing', total: 6490 },
  { id: '#1041', customer: 'Bruno Lima', status: 'ready', total: 3800 },
  { id: '#1040', customer: 'Carla Dias', status: 'confirmed', total: 11240 },
  { id: '#1039', customer: 'Diego Rocha', status: 'done', total: 2250 },
]
const STATUS: Record<Order['status'], { label: string; tone: 'warning' | 'success' | 'info' | 'neutral' }> = {
  preparing: { label: 'Preparando', tone: 'warning' },
  ready: { label: 'Pronto', tone: 'success' },
  confirmed: { label: 'Confirmado', tone: 'info' },
  done: { label: 'Entregue', tone: 'neutral' },
}
const COLUMNS: DataColumn<Order>[] = [
  { id: 'id', header: 'Pedido', cell: (o) => <span className="font-semibold">{o.id}</span> },
  { id: 'customer', header: 'Cliente', cell: (o) => o.customer },
  {
    id: 'status',
    header: 'Situação',
    cell: (o) => (
      <Badge tone={STATUS[o.status].tone} dot>
        {STATUS[o.status].label}
      </Badge>
    ),
  },
  { id: 'total', header: 'Total', align: 'right', cell: (o) => money(o.total) },
]
const BARS = [42, 68, 55, 80, 61, 92, 74]

/**
 * The real MatrizLib components rendered with one grammar × tint × mode × density inside a
 * ThemeScope. Nothing on <html> changes; `inert` keeps the picture out of the tab order.
 */
export function GrammarPreview({ grammar, tint, mode, density, screen, probe }: GrammarPreviewProps) {
  const def = findGrammar(grammar)
  const voice = voiceOf(grammar)
  return (
    <ThemeScope
      theme={tint}
      mode={mode}
      density={density}
      grammar={grammar}
      inert
      aria-label={`Prévia com a gramática ${def?.label ?? grammar}`}
      className="flex flex-col gap-3 overflow-hidden rounded-(--panel-radius) border border-border p-3 font-sans"
    >
      {probe}
      {screen === 'inicio' && (
        <>
          <div className="flex items-end justify-between gap-2">
            <p data-slot="page-title" className="font-display text-(length:--font-size-6) leading-none">
              Início
            </p>
            <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>
              Nova venda
            </Button>
          </div>
          <div className={statGridClass()}>
            <StatCard label="Vendas hoje" value={money(184250)} delta={12.4} />
            <StatCard label="Pedidos" value="12" icon={<Receipt aria-hidden="true" />} />
          </div>
          <Panel title="Vendas da semana">
            <div className="flex h-24 items-end gap-1.5">
              {BARS.map((h, i) => (
                <span key={i} className="flex-1 rounded-t-(--chart-radius)" style={{ height: `${h}%`, background: `var(--chart-${(i % 5) + 1})` }} />
              ))}
            </div>
          </Panel>
          <VoiceToast text={voice.created('venda')} dismiss={voice.dismiss} undo={voice.undo} />
        </>
      )}
      {screen === 'tabela' && (
        <>
          <DataTable caption="Pedidos de hoje" rows={ORDERS} columns={COLUMNS} getRowId={(o) => o.id} pageSize={5} />
          <div data-slot="empty" className="flex flex-col items-center gap-2 rounded-(--panel-radius) border border-dashed border-border px-4 py-6 text-center">
            <Package className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="font-display text-base font-semibold">{voice.emptyTitle('produto')}</p>
            <p className="text-sm text-muted-foreground">{voice.emptyHint}</p>
          </div>
        </>
      )}
      {screen === 'formulario' && (
        <Panel title="Novo cliente" description="Só o nome é obrigatório.">
          <div className="flex flex-col gap-3">
            <Field label="Nome" required>
              <Input defaultValue="Ana Souza" />
            </Field>
            <Field label="Como conheceu" hint="Ajuda a entender o que funciona.">
              <Select
                defaultValue="indicacao"
                options={[
                  { value: 'indicacao', label: 'Indicação' },
                  { value: 'instagram', label: 'Instagram' },
                ]}
              />
            </Field>
            <Checkbox checked onCheckedChange={() => {}} label="Aceita receber novidades" />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost">{voice.cancel}</Button>
              <Button variant="primary" icon={<Users aria-hidden="true" />}>
                Salvar cliente
              </Button>
            </div>
          </div>
        </Panel>
      )}
      {screen === 'conversa' && (
        <Panel title="Ana Souza" description="WhatsApp · online" flush>
          <ol className="flex flex-col gap-2 p-3 text-sm">
            <li className="max-w-[80%] self-start rounded-(--control-radius) bg-muted px-3 py-2">Oi! Ainda tem bolo de cenoura hoje?</li>
            <li className="max-w-[80%] self-end rounded-(--control-radius) bg-primary px-3 py-2 text-primary-foreground">Tem sim! Separo um para você?</li>
            <li className="max-w-[80%] self-start rounded-(--control-radius) bg-muted px-3 py-2">Por favor, busco às 17h.</li>
          </ol>
          <div className="flex items-center gap-2 border-t border-border p-3">
            <Input placeholder="Escreva uma mensagem" aria-label="Mensagem" className="flex-1" />
            <Button variant="primary" size="icon" aria-label="Enviar" icon={<Send aria-hidden="true" />} />
          </div>
          <div className="flex items-center gap-2 px-3 pb-3 text-xs text-muted-foreground">
            <Inbox className="size-3.5" aria-hidden="true" />
            {voice.emptyHint}
          </div>
        </Panel>
      )}
    </ThemeScope>
  )
}

/** Static picture of the grammar's toast (the real one lives in ToastProvider, outside the scope). */
function VoiceToast({ text, dismiss, undo }: { text: string; dismiss: string; undo: string }) {
  return (
    <div data-slot="toast" className="flex items-center gap-3 rounded-(--overlay-radius) border border-border bg-popover p-3 text-popover-foreground shadow-elev-3">
      <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-semibold">{text}</p>
      <span className="text-sm font-semibold underline underline-offset-4">{undo}</span>
      <span className="sr-only">{dismiss}</span>
    </div>
  )
}
