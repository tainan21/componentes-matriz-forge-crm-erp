'use client'

import { ArrowLeft, ArrowRight, BarChart3, Boxes, CalendarClock, Check, Coffee, PartyPopper, Scissors, ShoppingBasket, Store, Truck, Users, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Input, Select } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { ThemeScope, findTheme } from '@matriz/themes'

const STEPS = ['Negócio', 'Identidade', 'Prioridades', 'Revisão']

const BUSINESS = [
  { id: 'comida', label: 'Comida & bebida', icon: Coffee },
  { id: 'varejo', label: 'Varejo', icon: Store },
  { id: 'beleza', label: 'Beleza & estética', icon: Scissors },
  { id: 'servicos', label: 'Serviços técnicos', icon: Wrench },
  { id: 'mercado', label: 'Mercado', icon: ShoppingBasket },
  { id: 'agenda', label: 'Atendimento com hora', icon: CalendarClock },
]

const PRIORITIES = [
  { id: 'estoque', label: 'Controlar estoque', icon: Boxes },
  { id: 'vendas', label: 'Vender online', icon: Store },
  { id: 'entregas', label: 'Organizar entregas', icon: Truck },
  { id: 'clientes', label: 'Fidelizar clientes', icon: Users },
  { id: 'financeiro', label: 'Entender o lucro', icon: BarChart3 },
  { id: 'agenda', label: 'Agenda e horários', icon: CalendarClock },
]

const LOOKS = ['balcao', 'forno', 'atelie', 'clinica', 'grafite', 'onix']

export function OnboardingScreen() {
  const [step, setStep] = useState(0)
  const [business, setBusiness] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [size, setSize] = useState('1')
  const [look, setLook] = useState('balcao')
  const [priorities, setPriorities] = useState<string[]>([])
  const done = step === STEPS.length

  const canNext = [business !== null, name.trim().length > 1, priorities.length > 0, true][step] ?? false
  const togglePriority = (id: string) => setPriorities((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? p : [...p, id]))
  const reset = () => { setStep(0); setBusiness(null); setName(''); setPriorities([]); setLook('balcao') }

  return (
    <div className="grid min-h-[640px] @4xl:grid-cols-[18rem_1fr]">
      <aside className="flex flex-col gap-8 border-b border-border bg-sunken p-6 @4xl:border-b-0 @4xl:border-r">
        <span className="font-display text-lg">SeuMei</span>
        <ol className="flex gap-2 @4xl:flex-col @4xl:gap-1" aria-label="Etapas do cadastro">
          {STEPS.map((s, i) => {
            const state = done || i < step ? 'done' : i === step ? 'current' : 'todo'
            return (
              <li key={s} aria-current={state === 'current' ? 'step' : undefined} className="flex flex-1 items-center gap-3 @4xl:py-2">
                <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors', state === 'done' && 'border-border-strong bg-primary text-primary-foreground', state === 'current' && 'border-border-strong bg-card', state === 'todo' && 'border-border text-muted-foreground')}>
                  {state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn('hidden text-sm @4xl:inline', state === 'todo' ? 'text-muted-foreground' : 'font-medium')}>{s}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-auto hidden text-xs leading-relaxed text-muted-foreground @4xl:block">Demonstração visual: nada é salvo. O produto consumidor controla validação e persistência.</p>
      </aside>

      <div className="flex flex-col">
        <div key={step} className="animate-fade-up flex flex-1 flex-col gap-6 p-6 @2xl:p-10">
          {step === 0 && (
            <>
              <StepTitle n={1} title="Que tipo de negócio você tem?" hint="Ajustamos módulos e vocabulário. Dá para mudar depois." />
              <div role="radiogroup" aria-label="Tipo de negócio" className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
                {BUSINESS.map((b) => (
                  <ChoiceTile key={b.id} selected={business === b.id} onClick={() => setBusiness(b.id)} icon={<b.icon className="size-5" aria-hidden="true" />} label={b.label} />
                ))}
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <StepTitle n={2} title="Como sua empresa vai aparecer?" hint="Nome, equipe e o visual do seu sistema." />
              <div className="grid gap-4 @2xl:grid-cols-2">
                <Field label="Nome da empresa" required>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Café Aurora" autoFocus />
                </Field>
                <Field label="Quantas pessoas trabalham?">
                  <Select value={size} onChange={(e) => setSize(e.target.value)} options={[{ value: '1', label: 'Só eu' }, { value: '2', label: '2 a 5' }, { value: '6', label: '6 a 20' }, { value: '21', label: 'Mais de 20' }]} />
                </Field>
              </div>
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-3 text-sm font-medium">Visual do sistema</legend>
                <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3">
                  {LOOKS.map((id) => {
                    const t = findTheme('seumei', id)
                    if (!t) return null
                    return (
                      <label key={id} className={cn('cursor-pointer overflow-hidden rounded-2xl border-2 transition-colors', look === id ? 'border-border-strong' : 'border-border hover:border-muted-foreground')}>
                        <input type="radio" name="ml-look" value={id} checked={look === id} onChange={() => setLook(id)} className="sr-only" />
                        <ThemeScope theme={id} mode="light" className="flex flex-col gap-2 p-3">
                          <span className="flex items-center justify-between">
                            <span className="font-display text-sm">{t.label}</span>
                            {look === id && <Check className="size-4" aria-hidden="true" />}
                          </span>
                          <span className="flex gap-1" aria-hidden="true">
                            <span className="h-6 flex-1 rounded-md bg-primary" />
                            <span className="h-6 flex-1 rounded-md bg-chart-2" />
                            <span className="h-6 flex-1 rounded-md bg-card ring-1 ring-border" />
                          </span>
                        </ThemeScope>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </>
          )}
          {step === 2 && (
            <>
              <StepTitle n={3} title="O que é mais importante agora?" hint="Escolha até 3. Seu painel começa por elas." />
              <div role="group" aria-label="Prioridades" className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
                {PRIORITIES.map((p) => {
                  const selected = priorities.includes(p.id)
                  const blocked = !selected && priorities.length >= 3
                  return <ChoiceTile key={p.id} selected={selected} disabled={blocked} onClick={() => togglePriority(p.id)} icon={<p.icon className="size-5" aria-hidden="true" />} label={p.label} multi />
                })}
              </div>
              <p className="text-sm text-muted-foreground" aria-live="polite">{priorities.length} de 3 escolhidas</p>
            </>
          )}
          {step === 3 && (
            <>
              <StepTitle n={4} title="Tudo certo?" hint="Revise antes de criar seu espaço." />
              <div className="grid gap-4 @3xl:grid-cols-[1fr_1fr]">
                <dl className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
                  {[
                    ['Negócio', BUSINESS.find((b) => b.id === business)?.label],
                    ['Empresa', name],
                    ['Equipe', { '1': 'Só eu', '2': '2 a 5', '6': '6 a 20', '21': 'Mais de 20' }[size]],
                    ['Prioridades', priorities.map((id) => PRIORITIES.find((p) => p.id === id)?.label).join(', ')],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3">
                      <dt className="text-sm text-muted-foreground">{k}</dt>
                      <dd className="text-right text-sm font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                <ThemeScope theme={look} mode="light" className="flex flex-col gap-3 rounded-2xl border border-border p-4">
                  <span className="text-xs text-muted-foreground">Prévia do seu painel</span>
                  <span className="font-display text-xl">{name || 'Sua empresa'}</span>
                  <div className="grid grid-cols-2 gap-2">
                    {priorities.map((id) => {
                      const p = PRIORITIES.find((x) => x.id === id)!
                      return (
                        <span key={id} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs font-medium">
                          <p.icon className="size-4" aria-hidden="true" />
                          {p.label}
                        </span>
                      )
                    })}
                  </div>
                  <Button variant="primary" size="sm" className="self-start" tabIndex={-1}>Primeiro pedido</Button>
                </ThemeScope>
              </div>
            </>
          )}
          {done && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <span className="flex size-16 items-center justify-center rounded-2xl border-2 border-border-strong bg-primary text-primary-foreground shadow-hard">
                <PartyPopper className="size-7" aria-hidden="true" />
              </span>
              <h3 className="text-balance font-display text-3xl">{name || 'Sua empresa'} está pronta.</h3>
              <p className="max-w-md text-pretty leading-relaxed text-muted-foreground">Seu painel começa por {priorities.length} prioridades. Você pode reorganizar tudo depois.</p>
              <Button variant="secondary" onClick={reset}>Recomeçar demonstração</Button>
            </div>
          )}
        </div>

        {!done && (
          <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4 @2xl:px-10">
            <Button variant="ghost" icon={<ArrowLeft aria-hidden="true" />} disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
              Voltar
            </Button>
            <Button variant="primary" iconRight={<ArrowRight aria-hidden="true" />} disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
              {step === STEPS.length - 1 ? 'Criar meu espaço' : 'Continuar'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function StepTitle({ n, title, hint }: { n: number; title: string; hint: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-mono text-xs text-muted-foreground">Etapa {n} de {STEPS.length}</span>
      <h3 className="text-balance font-display text-2xl @2xl:text-3xl">{title}</h3>
      <p className="text-pretty text-muted-foreground">{hint}</p>
    </div>
  )
}

function ChoiceTile({ selected, onClick, icon, label, disabled, multi }: { selected: boolean; onClick: () => void; icon: React.ReactNode; label: string; disabled?: boolean; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left transition-[border-color,box-shadow,transform] disabled:cursor-not-allowed disabled:opacity-45',
        selected ? 'border-border-strong shadow-hard' : 'border-border hover:-translate-y-0.5 hover:border-muted-foreground',
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors', selected ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{icon}</span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      {selected && <Check className="size-4" aria-hidden="true" />}
    </button>
  )
}
