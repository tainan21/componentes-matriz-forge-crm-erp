'use client'

import { Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { type Coupon, normalizeCode } from '@/domain/store/cart'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import type { OrderFlow, TemplateLayout } from '@/domain/store/templates'
import { FULFILLMENT_LABEL, type FulfillmentKind, PAYMENT_LABEL, type PaymentChoice } from '@/domain/store/whatsapp'
import type { StoreSettings } from '@/mocks/types'
import { Badge, Button, Checkbox, Field, Input, Select, Switch } from '@matriz/primitives'

const FLOWS: { value: OrderFlow; label: string; hint: string }[] = [
  { value: 'cart', label: 'Sacola → WhatsApp', hint: 'Cliente monta a sacola e envia o pedido.' },
  { value: 'order-request', label: 'Encomenda', hint: 'Pede data e trata o pedido como encomenda.' },
  { value: 'quote', label: 'Lista → orçamento', hint: 'Itens sem preço fechado; a loja responde o valor.' },
  { value: 'booking', label: 'Agendamento', hint: 'Serviço + horário sugerido. Inclui serviços do ERP.' },
]

const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function CouponForm({ existing, onAdd }: { existing: Coupon[]; onAdd: (c: Coupon) => void }) {
  const [code, setCode] = useState('')
  const [kind, setKind] = useState<Coupon['kind']>('percent')
  const [value, setValue] = useState('10')
  const [min, setMin] = useState('0')
  const [combosOnly, setCombosOnly] = useState(false)
  const n = Number(value.replace(',', '.'))
  const minN = Number(min.replace(',', '.'))
  const clean = normalizeCode(code)
  const error = !clean
    ? null
    : !/^[A-Z0-9]{3,16}$/.test(clean)
      ? 'Use de 3 a 16 letras ou números.'
      : existing.some((c) => normalizeCode(c.code) === clean)
        ? 'Já existe um cupom com este código.'
        : !Number.isFinite(n) || n <= 0 || (kind === 'percent' && n > 90)
          ? kind === 'percent' ? 'Percentual entre 1 e 90.' : 'Valor maior que zero.'
          : !Number.isFinite(minN) || minN < 0
            ? 'Mínimo inválido.'
            : null
  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!clean || error) return
        const cents = kind === 'fixed' ? Math.round(n * 100) : Math.round(n)
        onAdd({ code: clean, kind, value: cents, minSubtotalCents: Math.round(minN * 100), combosOnly: combosOnly || undefined, label: kind === 'percent' ? `${cents}% de desconto` : `${brl(cents)} de desconto` })
        setCode('')
      }}
    >
      <p className="text-sm font-semibold">Novo cupom</p>
      <Field label="Código" error={error}>
        <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EX.: SEXTOU" className="font-mono uppercase" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Tipo">
          <Select value={kind} onChange={(e) => setKind(e.target.value as Coupon['kind'])} options={[{ value: 'percent', label: 'Percentual' }, { value: 'fixed', label: 'Valor fixo' }]} />
        </Field>
        <Field label={kind === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}>
          <Input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" />
        </Field>
      </div>
      <Field label="Pedido mínimo (R$)">
        <Input value={min} onChange={(e) => setMin(e.target.value)} inputMode="decimal" />
      </Field>
      <Checkbox checked={combosOnly} onCheckedChange={setCombosOnly} label="Vale só para combos e kits" />
      <Button type="submit" size="sm" variant="secondary" disabled={!clean || !!error} icon={<Plus aria-hidden="true" />}>
        Adicionar cupom
      </Button>
    </form>
  )
}

export function CommercePanel({ config, ops, onChange }: { config: StoreExperienceConfig; ops: StoreSettings; onChange: (c: StoreExperienceConfig) => void }) {
  const c = config.commerce
  const setCommerce = (patch: Partial<StoreExperienceConfig['commerce']>) => onChange({ ...config, commerce: { ...c, ...patch } })
  const setLayout = (patch: Partial<TemplateLayout>) => onChange({ ...config, layout: { ...config.layout, ...patch } })
  const toggleIn = <T extends string>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v))
  const opsOff = (k: FulfillmentKind) => (k === 'pickup' && !ops.pickupEnabled) || (k === 'delivery' && !ops.deliveryEnabled)
  return (
    <div className="flex flex-col gap-5">
      <Field label="Tipo de pedido" hint={FLOWS.find((f) => f.value === c.flow)?.hint}>
        <Select value={c.flow} onChange={(e) => setCommerce({ flow: e.target.value as OrderFlow })} options={FLOWS.map((f) => ({ value: f.value, label: f.label }))} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Atendimento oferecido</legend>
        {(['pickup', 'delivery', 'order', 'booking'] as FulfillmentKind[]).map((k) => (
          <div key={k} className="flex items-center justify-between gap-2">
            <Checkbox
              checked={c.fulfillment.includes(k)}
              onCheckedChange={(on) => {
                const next = toggleIn(c.fulfillment, k, on)
                if (next.length) setCommerce({ fulfillment: next })
              }}
              label={FULFILLMENT_LABEL[k]}
            />
            {opsOff(k) && <Badge tone="warning">Desligado na operação</Badge>}
          </div>
        ))}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Retirada, entrega, horários e WhatsApp vêm da operação.{' '}
          <Link href="/erp/store" className="font-medium underline underline-offset-4">
            Abrir Loja › Operação
          </Link>
        </p>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Formas de pagamento combinadas</legend>
        {(['pix', 'cash', 'card_on_delivery', 'online_demo'] as PaymentChoice[]).map((p) => (
          <Checkbox
            key={p}
            checked={c.payments.includes(p)}
            onCheckedChange={(on) => {
              const next = toggleIn(c.payments, p, on)
              if (next.some((x) => x !== 'online_demo')) setCommerce({ payments: next })
            }}
            label={PAYMENT_LABEL[p]}
            description={p === 'online_demo' ? 'Aparece como “em breve”. Nenhuma cobrança é feita nesta versão.' : undefined}
          />
        ))}
      </fieldset>

      <div className="flex flex-col gap-3">
        <Switch size="sm" checked={c.askCustomerPhone} onCheckedChange={(v) => setCommerce({ askCustomerPhone: v })} label="Pedir WhatsApp do cliente" />
        <Switch size="sm" checked={c.orderNotes} onCheckedChange={(v) => setCommerce({ orderNotes: v })} label="Observação por item" />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Cupons de demonstração</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Validados no navegador para testar a jornada. Regras reais de campanha serão validadas no servidor.</p>
        <ul className="flex flex-col gap-1">
          {c.coupons.map((cp) => (
            <li key={cp.code} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
              <span className="font-mono text-sm font-semibold">{cp.code}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{`${cp.label}${cp.minSubtotalCents ? ` · mín. ${brl(cp.minSubtotalCents)}` : ''}${cp.combosOnly ? ' · combos' : ''}${cp.categoryIds?.length ? ' · por categoria' : ''}`}</span>
              <Button size="icon-xs" variant="ghost" onClick={() => setCommerce({ coupons: c.coupons.filter((x) => x.code !== cp.code) })} aria-label={`Excluir cupom ${cp.code}`}>
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
        {c.coupons.length < 8 && <CouponForm existing={c.coupons} onAdd={(cp) => setCommerce({ coupons: [...c.coupons, cp] })} />}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Navegação e layout</legend>
        <Field label="Cabeçalho">
          <Select value={config.layout.header} onChange={(e) => setLayout({ header: e.target.value as TemplateLayout['header'] })} options={[{ value: 'compact', label: 'Compacto' }, { value: 'editorial', label: 'Editorial' }, { value: 'centered', label: 'Centralizado' }]} />
        </Field>
        <Field label="Navegação no celular">
          <Select value={config.layout.mobileNav} onChange={(e) => setLayout({ mobileNav: e.target.value as TemplateLayout['mobileNav'] })} options={[{ value: 'bottom', label: 'Barra inferior' }, { value: 'drawer', label: 'Menu lateral' }, { value: 'sticky-categories', label: 'Categorias fixas' }]} />
        </Field>
        <Field label="Sacola">
          <Select value={config.layout.cart} onChange={(e) => setLayout({ cart: e.target.value as TemplateLayout['cart'] })} options={[{ value: 'bar', label: 'Barra fixa (celular)' }, { value: 'floating', label: 'Botão flutuante' }, { value: 'drawer', label: 'Só no ícone do topo' }]} />
        </Field>
        <Field label="Espaçamento">
          <Select value={config.layout.density} onChange={(e) => setLayout({ density: e.target.value as TemplateLayout['density'] })} options={[{ value: 'airy', label: 'Arejado' }, { value: 'regular', label: 'Normal' }, { value: 'tight', label: 'Compacto' }]} />
        </Field>
      </fieldset>
    </div>
  )
}
