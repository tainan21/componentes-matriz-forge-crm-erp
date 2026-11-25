'use client'

import { Bell, Boxes, Building2, ChevronRight, Eye, EyeOff, Home, LogIn, Palette, Plus, Receipt, Search, Settings, ShieldCheck, ShoppingBag, User, Users } from 'lucide-react'
import { useState } from 'react'
import { DataTable, type DataColumn } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, Field, Input, SearchInput, SegmentedControl, Select, Switch, Textarea } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { visibleThemes } from '@matriz/themes'
import { brl, RECORDS, STATUS_META, type DemoRecord } from '../lab/fixtures'

/* =========================== Login =========================== */

export function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [submitted, setSubmitted] = useState(false)
  const [success, setSuccess] = useState(false)
  const emailError = submitted && !/^\S+@\S+\.\S+$/.test(email) ? 'Informe um e-mail válido.' : null
  const passError = submitted && password.length < 6 ? 'A senha tem pelo menos 6 caracteres.' : null

  return (
    <div className="grid min-h-[620px] @4xl:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r-2 border-border-strong bg-primary p-10 text-primary-foreground @4xl:flex">
        <span className="font-display text-xl">SeuMei</span>
        <div className="flex flex-col gap-6">
          <p className="text-balance font-display text-5xl leading-[1.05]">Seu negócio inteiro, num só balcão.</p>
          <figure className="flex flex-col gap-3 border-l-2 border-primary-foreground/40 pl-4">
            <blockquote className="text-pretty leading-relaxed opacity-90">{'"Parei de anotar pedido em papel no primeiro dia. Hoje sei meu lucro de cada semana."'}</blockquote>
            <figcaption className="flex items-center gap-2 text-sm opacity-80"><Avatar name="Lúcia Ferraz" size="xs" />Lúcia Ferraz, Doceria Ferraz</figcaption>
          </figure>
        </div>
        <span className="text-xs opacity-70">Demonstração visual · nenhum dado é enviado</span>
      </div>

      <div className="flex items-center justify-center p-6 @2xl:p-12">
        {success ? (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-success/12 text-success"><ShieldCheck className="size-6" aria-hidden="true" /></span>
            <h2 className="font-display text-2xl">Validação concluída</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Na demonstração, o fluxo para aqui. O produto consumidor cuida da autenticação real.</p>
            <Button variant="secondary" onClick={() => { setSuccess(false); setSubmitted(false); setPassword('') }}>Voltar ao login</Button>
          </div>
        ) : (
          <form
            noValidate
            className="flex w-full max-w-sm flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault()
              setSubmitted(true)
              if (/^\S+@\S+\.\S+$/.test(email) && password.length >= 6) setSuccess(true)
            }}
          >
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-3xl">Entrar</h2>
              <p className="text-sm text-muted-foreground">Bom te ver de novo.</p>
            </div>
            <Field label="E-mail" error={emailError}>
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@empresa.com" aria-invalid={Boolean(emailError)} />
            </Field>
            <Field label="Senha" error={passError} action={<a href="#telas.login" className="text-xs font-medium underline-offset-4 hover:underline">Esqueci a senha</a>}>
              <Input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(passError)}
                suffix={
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} className="flex items-center text-muted-foreground hover:text-foreground">
                    {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                  </button>
                }
              />
            </Field>
            <Checkbox checked={remember} onCheckedChange={setRemember} label="Manter conectado neste aparelho" />
            <Button type="submit" variant="primary" size="lg" iconRight={<LogIn aria-hidden="true" />}>Entrar</Button>
            <p className="text-center text-sm text-muted-foreground">
              Ainda não tem conta? <a href="#telas.onboarding" className="font-medium text-foreground underline-offset-4 hover:underline">Criar grátis</a>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}

/* =========================== Workspace / Listagem =========================== */

const NAV = [
  { icon: Home, label: 'Início' },
  { icon: ShoppingBag, label: 'Pedidos', count: 12 },
  { icon: Boxes, label: 'Catálogo' },
  { icon: Users, label: 'Clientes' },
  { icon: Receipt, label: 'Financeiro' },
  { icon: Settings, label: 'Ajustes' },
]

export function WorkspaceScreen() {
  const [active, setActive] = useState('Pedidos')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'todos' | DemoRecord['status']>('todos')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const rows = RECORDS.filter((r) => (status === 'todos' || r.status === status) && (r.customer.toLowerCase().includes(query.toLowerCase()) || r.code.includes(query)))
  const columns: DataColumn<DemoRecord>[] = [
    { id: 'code', header: 'Pedido', cell: (r) => <span className="font-medium">{r.code}</span>, sortValue: (r) => r.code },
    { id: 'customer', header: 'Cliente', cell: (r) => <span className="flex items-center gap-2"><Avatar name={r.customer} size="xs" />{r.customer}</span>, sortValue: (r) => r.customer },
    { id: 'date', header: 'Data', cell: (r) => r.date, hideBelow: 'xl' },
    { id: 'status', header: 'Status', cell: (r) => <Badge tone={STATUS_META[r.status].tone} dot>{STATUS_META[r.status].label}</Badge> },
    { id: 'total', header: 'Total', align: 'right', cell: (r) => <span className="tabular">{brl(r.total)}</span>, sortValue: (r) => r.total },
  ]
  const counts = RECORDS.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {})

  return (
    <div className="flex min-h-[640px]">
      <aside className="hidden w-56 shrink-0 flex-col gap-1 border-r border-border bg-sidebar p-3 @3xl:flex">
        <span className="flex items-center gap-2 px-2 pb-4 pt-1 font-display">
          <span className="flex size-7 items-center justify-center rounded-lg border-2 border-border-strong bg-primary text-xs text-primary-foreground">S</span>
          Café Aurora
        </span>
        {NAV.map(({ icon: I, label, count }) => (
          <button key={label} type="button" onClick={() => setActive(label)} aria-current={active === label ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors', active === label ? 'bg-sidebar-active font-medium shadow-elev-1 ring-1 ring-border' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
            <I className="size-4" aria-hidden="true" />
            <span className="flex-1 text-left">{label}</span>
            {count && <span className="tabular rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">{count}</span>}
          </button>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 @2xl:px-6">
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            Operação <ChevronRight className="size-3.5" aria-hidden="true" /> <span className="text-foreground">{active}</span>
          </span>
          <span className="ml-auto flex items-center gap-2">
            <Button size="icon-sm" variant="ghost" aria-label="Buscar"><Search aria-hidden="true" /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Notificações"><Bell aria-hidden="true" /></Button>
            <Avatar name="Helena Prado" size="sm" />
          </span>
        </div>
        <div className="flex flex-col gap-5 p-4 @2xl:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-2xl">Pedidos</h2>
              <p className="text-sm text-muted-foreground">{RECORDS.length} pedidos nesta semana</p>
            </div>
            <Button variant="primary" size="sm" icon={<Plus aria-hidden="true" />}>Novo pedido</Button>
          </div>
          <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center">
            <SearchInput value={query} onValueChange={setQuery} placeholder="Buscar cliente ou número" className="@3xl:w-72" />
            <SegmentedControl
              label="Filtrar por status"
              size="sm"
              value={status}
              onValueChange={setStatus}
              options={[
                { value: 'todos', label: 'Todos', count: RECORDS.length },
                { value: 'pago', label: 'Pagos', count: counts.pago },
                { value: 'pendente', label: 'Pendentes', count: counts.pendente },
                { value: 'atrasado', label: 'Atrasados', count: counts.atrasado },
              ]}
            />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <DataTable rows={rows} columns={columns} getRowId={(r) => r.id} caption="Lista de pedidos" selectable selected={selected} onSelectedChange={setSelected} pageSize={8} empty={<p className="p-8 text-center text-sm text-muted-foreground">Nenhum pedido encontrado.</p>} />
          </div>
        </div>
      </div>
    </div>
  )
}

/* =========================== Configurações =========================== */

const SETTINGS_NAV = [
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'empresa', label: 'Empresa', icon: Building2 },
  { id: 'aparencia', label: 'Aparência', icon: Palette },
  { id: 'avisos', label: 'Notificações', icon: Bell },
] as const

export function SettingsScreen() {
  const [tab, setTab] = useState<(typeof SETTINGS_NAV)[number]['id']>('empresa')
  const [dirty, setDirty] = useState(false)
  const [n1, setN1] = useState(true)
  const [n2, setN2] = useState(false)
  const [n3, setN3] = useState(true)
  const [theme, setTheme] = useState('balcao')
  const mark = () => setDirty(true)

  return (
    <div className="relative flex min-h-[640px] flex-col @3xl:flex-row">
      <nav aria-label="Seções de configuração" className="flex gap-1 overflow-x-auto border-b border-border p-3 no-scrollbar @3xl:w-56 @3xl:shrink-0 @3xl:flex-col @3xl:border-b-0 @3xl:border-r">
        <span className="hidden px-3 pb-3 pt-1 font-display @3xl:block">Configurações</span>
        {SETTINGS_NAV.map(({ id, label, icon: I }) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={cn('flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors', tab === id ? 'bg-muted font-medium' : 'text-muted-foreground hover:text-foreground')}>
            <I className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <div key={tab} className="animate-fade-up flex max-w-2xl flex-1 flex-col gap-6 p-6 pb-24 @2xl:p-10 @2xl:pb-28">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl">{SETTINGS_NAV.find((s) => s.id === tab)?.label}</h2>
          <p className="text-sm text-muted-foreground">Alterações ficam pendentes até você salvar.</p>
        </div>
        {tab === 'perfil' && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-4"><Avatar name="Helena Prado" size="lg" /><Button size="sm" variant="secondary">Trocar foto</Button></div>
            <Field label="Nome"><Input defaultValue="Helena Prado" onChange={mark} /></Field>
            <Field label="E-mail"><Input type="email" defaultValue="helena@cafeaurora.com" onChange={mark} /></Field>
          </div>
        )}
        {tab === 'empresa' && (
          <div className="grid gap-5 @2xl:grid-cols-2">
            <Field label="Nome fantasia" className="@2xl:col-span-2"><Input defaultValue="Café Aurora" onChange={mark} /></Field>
            <Field label="CNPJ"><Input defaultValue="12.345.678/0001-90" onChange={mark} /></Field>
            <Field label="Segmento"><Select defaultValue="comida" onChange={mark} options={[{ value: 'comida', label: 'Comida & bebida' }, { value: 'varejo', label: 'Varejo' }]} /></Field>
            <Field label="Endereço" className="@2xl:col-span-2"><Textarea rows={2} defaultValue="Rua das Flores, 120 — Centro" onChange={mark} /></Field>
          </div>
        )}
        {tab === 'aparencia' && (
          <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3">
            {visibleThemes().slice(0, 9).map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => { setTheme(t.id); mark() }} className={cn('flex flex-col gap-2 rounded-xl border-2 p-3 text-left transition-colors', theme === t.id ? 'border-border-strong' : 'border-border hover:border-muted-foreground')}>
                <span className="flex gap-1" aria-hidden="true">
                  <span className="h-5 flex-1 rounded" style={{ background: t.swatch.accent }} />
                  <span className="h-5 flex-1 rounded" style={{ background: t.swatch.support }} />
                  <span className="h-5 flex-1 rounded" style={{ background: t.swatchDark.background }} />
                </span>
                <span className="text-sm font-medium">{t.label}</span>
              </button>
            ))}
          </div>
        )}
        {tab === 'avisos' && (
          <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
            {[
              [n1, setN1, 'Novos pedidos', 'Som e aviso na tela.'],
              [n2, setN2, 'Resumo diário por e-mail', 'Enviado às 20h.'],
              [n3, setN3, 'Estoque abaixo do mínimo', 'Avisa quem cuida de compras.'],
            ].map(([v, set, l, d]) => (
              <div key={l as string} className="p-4">
                <Switch checked={v as boolean} onCheckedChange={(x) => { (set as (b: boolean) => void)(x); mark() }} label={l as string} description={d as string} />
              </div>
            ))}
          </div>
        )}
      </div>
      <div className={cn('absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-border-strong bg-popover p-3 pl-5 shadow-hard transition-[opacity,transform] duration-300 @3xl:left-64', dirty ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0')} aria-hidden={!dirty}>
        <span className="text-sm font-medium">Alterações não salvas</span>
        <span className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setDirty(false)} tabIndex={dirty ? 0 : -1}>Descartar</Button>
          <Button size="sm" variant="primary" onClick={() => setDirty(false)} tabIndex={dirty ? 0 : -1}>Salvar</Button>
        </span>
      </div>
    </div>
  )
}
