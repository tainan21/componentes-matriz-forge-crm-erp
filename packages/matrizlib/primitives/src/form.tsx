'use client'

import { Check, ChevronDown, Minus, Search, X } from 'lucide-react'
import {
  createContext,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  use,
  useId,
} from 'react'
import { cn } from '@matriz/react-utils'

const controlBase =
  'w-full min-w-0 rounded-(--control-radius) border border-input bg-card text-sm text-foreground shadow-elev-1 transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-border-strong focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/45 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20'

/* ---------- Field (label + hint + error wiring) ---------- */

interface FieldCtx {
  id: string
  hintId: string
  errorId: string
  invalid: boolean
  hasHint: boolean
}
const FieldContext = createContext<FieldCtx | null>(null)

function useFieldA11y(props: { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling' }) {
  const field = use(FieldContext)
  if (!field) return props
  const describedBy = [props['aria-describedby'], field.hasHint && field.hintId, field.invalid && field.errorId].filter(Boolean).join(' ')
  return {
    id: props.id ?? field.id,
    'aria-describedby': describedBy || undefined,
    'aria-invalid': props['aria-invalid'] ?? (field.invalid || undefined),
  }
}

export interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  required?: boolean
  optional?: boolean
  /** Inline action next to the label (e.g. "Criar categoria"). */
  action?: ReactNode
  id?: string
  className?: string
  children: ReactNode
}

export function Field({ label, hint, error, required, optional, action, id, className, children }: FieldProps) {
  const auto = useId()
  const fieldId = id ?? `f${auto}`
  const ctx: FieldCtx = { id: fieldId, hintId: `${fieldId}-hint`, errorId: `${fieldId}-error`, invalid: Boolean(error), hasHint: Boolean(hint) }
  return (
    <FieldContext value={ctx}>
      <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={fieldId} className="flex items-center gap-1.5 text-sm font-medium">
            {label}
            {required && (
              <span className="text-destructive" aria-hidden="true">
                *
              </span>
            )}
            {required && <span className="sr-only">(obrigatório)</span>}
            {optional && <span className="text-xs font-normal text-muted-foreground">opcional</span>}
          </label>
          {action}
        </div>
        {children}
        {hint && !error && (
          <p id={ctx.hintId} className="text-xs leading-relaxed text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={ctx.errorId} className="text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    </FieldContext>
  )
}

export function Fieldset({ legend, description, children, className }: { legend: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-4', className)}>
      <legend className="mb-1 flex flex-col gap-0.5">
        <span className="font-display text-base font-semibold tracking-tight">{legend}</span>
        {description && <span className="text-sm text-muted-foreground">{description}</span>}
      </legend>
      {children}
    </fieldset>
  )
}

/* ---------- Inputs ---------- */

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  prefix?: ReactNode
  suffix?: ReactNode
  ref?: Ref<HTMLInputElement>
}

export function Input({ className, prefix, suffix, ref, ...props }: InputProps) {
  const a11y = useFieldA11y(props)
  if (!prefix && !suffix) return <input ref={ref} data-slot="control" className={cn(controlBase, 'h-(--control-h) px-3', className)} {...props} {...a11y} />
  return (
    <div className={cn('relative flex items-center', className)}>
      {prefix && <span className="pointer-events-none absolute left-3 text-sm text-muted-foreground">{prefix}</span>}
      <input ref={ref} data-slot="control" className={cn(controlBase, 'h-(--control-h) px-3', prefix && 'pl-10', suffix && 'pr-12')} {...props} {...a11y} />
      {suffix && <span className="pointer-events-none absolute right-3 text-sm text-muted-foreground">{suffix}</span>}
    </div>
  )
}

/**
 * Currency field in cents. Typing is free-form ("12,5", "1.250,00"); the value is
 * normalized on blur so the cursor never jumps while typing.
 */
export function CurrencyInput({
  valueCents,
  onValueChange,
  currencySymbol = 'R$',
  ...props
}: Omit<InputProps, 'value' | 'onChange' | 'prefix' | 'type'> & { valueCents: number | null; onValueChange: (cents: number | null) => void; currencySymbol?: string }) {
  const format = (c: number | null) => (c === null ? '' : (c / 100).toFixed(2).replace('.', ','))
  return (
    <Input
      {...props}
      key={String(valueCents)}
      inputMode="decimal"
      prefix={currencySymbol}
      defaultValue={format(valueCents)}
      onBlur={(e) => {
        const raw = e.target.value.trim()
        if (!raw) {
          onValueChange(null)
          return
        }
        const clean = raw.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
        const n = Number(clean)
        if (Number.isFinite(n)) {
          const cents = Math.round(n * 100)
          onValueChange(cents)
          e.target.value = format(cents)
        }
        props.onBlur?.(e)
      }}
    />
  )
}

export function Textarea({ className, ref, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const a11y = useFieldA11y(props)
  return <textarea ref={ref} data-slot="control" className={cn(controlBase, 'min-h-24 px-3 py-2.5 leading-relaxed', className)} {...props} {...a11y} />
}

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'size'> {
  options: SelectOption[] | { label: string; options: SelectOption[] }[]
  placeholder?: string
  size?: 'sm' | 'md'
  ref?: Ref<HTMLSelectElement>
}

/** Native select: best mobile UX, full keyboard and screen reader support for free. */
export function Select({ className, options, placeholder, size = 'md', ref, ...props }: SelectProps) {
  const a11y = useFieldA11y(props)
  return (
    <div className={cn('relative flex items-center', className)}>
      <select
        data-slot="control"
        ref={ref}
        className={cn(controlBase, 'cursor-pointer appearance-none pr-9', size === 'sm' ? 'h-(--control-h-sm) rounded-(--button-radius-sm) pl-2.5 text-[13px]' : 'h-(--control-h) pl-3')}
        {...props}
        {...a11y}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) =>
          'options' in o ? (
            <optgroup key={o.label} label={o.label}>
              {o.options.map((x) => (
                <option key={x.value} value={x.value} disabled={x.disabled}>
                  {x.label}
                </option>
              ))}
            </optgroup>
          ) : (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ),
        )}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden="true" />
    </div>
  )
}

export function SearchInput({
  value,
  onValueChange,
  className,
  placeholder = 'Buscar',
  shortcut,
  ref,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onValueChange: (v: string) => void
  shortcut?: string
  ref?: Ref<HTMLInputElement>
}) {
  return (
    <div className={cn('relative flex min-w-0 items-center', className)}>
      <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        aria-label={props['aria-label'] ?? placeholder}
        className={cn(controlBase, 'h-9 pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden')}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onValueChange('')}
          className="absolute right-2 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Limpar busca"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : (
        shortcut && (
          <kbd className="pointer-events-none absolute right-2.5 rounded border border-border bg-muted px-1.5 font-sans text-[11px] text-muted-foreground">
            {shortcut}
          </kbd>
        )
      )}
    </div>
  )
}

/* ---------- Choice controls ---------- */

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  checked: boolean
  indeterminate?: boolean
  onCheckedChange: (checked: boolean) => void
  label?: ReactNode
  description?: ReactNode
}

export function Checkbox({ checked, indeterminate, onCheckedChange, label, description, className, id, ...props }: CheckboxProps) {
  const auto = useId()
  const inputId = id ?? `cb${auto}`
  const box = (
    <span className="relative inline-flex size-[18px] shrink-0 items-center justify-center">
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = Boolean(indeterminate)
        }}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-(--radius-check) border-[1.5px] border-input bg-card transition-colors checked:border-border-strong checked:bg-foreground indeterminate:border-border-strong indeterminate:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      />
      {indeterminate ? (
        <Minus className="pointer-events-none relative size-3 text-background" strokeWidth={3.5} aria-hidden="true" />
      ) : (
        <Check className="pointer-events-none relative size-3 text-background opacity-0 peer-checked:opacity-100" strokeWidth={3.5} aria-hidden="true" />
      )}
    </span>
  )
  if (!label) return <span className={className}>{box}</span>
  return (
    <label htmlFor={inputId} className={cn('flex cursor-pointer items-start gap-2.5', className)}>
      <span className="mt-0.5">{box}</span>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium leading-snug">{label}</span>
        {description && <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>}
      </span>
    </label>
  )
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
  size = 'md',
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  label?: ReactNode
  description?: ReactNode
  disabled?: boolean
  className?: string
  size?: 'sm' | 'md'
}) {
  const id = useId()
  const toggle = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-full border-[1.5px] transition-colors disabled:opacity-50',
        size === 'sm' ? 'h-5 w-9' : 'h-6 w-11',
        checked ? 'border-border-strong bg-primary' : 'border-input bg-muted',
      )}
    >
      <span
        className={cn(
          'block rounded-full border-[1.5px] border-border-strong bg-card shadow-sm transition-transform duration-(--motion-base) ease-out',
          size === 'sm' ? 'size-3.5' : 'size-4.5',
          checked ? (size === 'sm' ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-[2px]',
        )}
      />
    </button>
  )
  if (!label) return <span className={className}>{toggle}</span>
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <label htmlFor={id} className="flex cursor-pointer flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {description && <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>}
      </label>
      {toggle}
    </div>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  count?: number
}

/** Radiogroup with a sliding ink pill. For 2–5 mutually exclusive, always-visible choices. */
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  label,
  size = 'md',
  className,
}: {
  value: T
  onValueChange: (v: T) => void
  options: SegmentOption<T>[]
  label: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex max-w-full overflow-x-auto rounded-xl border border-input bg-muted p-0.5 no-scrollbar', className)}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onValueChange(o.value)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-(--radius-chip) font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
              selected ? 'bg-card text-foreground shadow-elev-2 ring-1 ring-border' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {o.icon}
            {o.label}
            {o.count !== undefined && (
              <span className={cn('tabular rounded-full px-1.5 text-[11px]', selected ? 'bg-primary text-primary-foreground' : 'bg-background')}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export interface ChoiceCardOption<T extends string> {
  value: T
  label: ReactNode
  description?: ReactNode
  icon?: ReactNode
  badge?: ReactNode
  disabled?: boolean
}

/** Radio cards / checkbox cards for richer choices (payment method, role, channel). */
export function ChoiceCards<T extends string>({
  value,
  onValueChange,
  options,
  legend,
  columns = 2,
  glow,
  className,
}: {
  value: T
  onValueChange: (v: T) => void
  options: ChoiceCardOption<T>[]
  legend: string
  columns?: 2 | 3 | 4
  /** Selected card gets the "borda viva" (see GlowFrame) instead of the hard shadow. */
  glow?: 'theme' | 'aurora' | 'rainbow' | 'comet' | 'pulse' | 'mono' | 'line' | 'trace' | 'duo' | 'shimmer'
  className?: string
}) {
  const name = useId()
  return (
    <fieldset className={className}>
      <legend className="sr-only">{legend}</legend>
      <div className={cn('grid gap-2', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-3', columns === 4 && 'grid-cols-2 sm:grid-cols-4')}>
        {options.map((o) => {
          const selected = o.value === value
          return (
            <label
              key={o.value}
              data-glow={selected && glow ? glow : undefined}
              className={cn(
                'relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-[border-color,background-color,box-shadow] has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
                selected ? (glow ? 'mz-glow border-transparent bg-primary/[0.06]' : 'border-border-strong bg-card shadow-hard') : 'border-input bg-card hover:border-foreground/40',
                o.disabled && 'cursor-not-allowed opacity-50',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={selected}
                disabled={o.disabled}
                onChange={() => onValueChange(o.value)}
                className="sr-only"
              />
              {o.icon && (
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', selected ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                  {o.icon}
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {o.label}
                  {o.badge}
                </span>
                {o.description && <span className="text-xs leading-relaxed text-muted-foreground">{o.description}</span>}
              </span>
              <span
                className={cn(
                  'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                  selected ? 'border-border-strong bg-foreground' : 'border-input',
                )}
                aria-hidden="true"
              >
                {selected && <span className="size-1.5 rounded-full bg-background" />}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Labeled native range with the current value as a pill. Native input = keyboard + AT for free. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onValueChange,
  hint,
  className,
}: {
  label: ReactNode
  value: number
  min: number
  max: number
  step?: number
  display?: ReactNode
  onValueChange: (n: number) => void
  hint?: ReactNode
  className?: string
}) {
  const id = useId()
  const pct = ((value - min) / (max - min || 1)) * 100
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="flex items-center justify-between gap-2 text-sm font-medium">
        {label}
        <span className="tabular rounded-md bg-muted px-2 py-0.5 text-sm font-semibold">{display ?? value}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onValueChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[var(--primary)] [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-border-strong [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-(--hard-shadow-sm)"
        style={{ background: `linear-gradient(to right, var(--primary) ${pct}%, var(--muted) ${pct}%)` }}
      />
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function QuantityStepper({
  value,
  onValueChange,
  min = 0,
  max = 999,
  step = 1,
  label,
  size = 'md',
}: {
  value: number
  onValueChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  size?: 'sm' | 'md'
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 1000) / 1000))
  const btn = cn('flex items-center justify-center text-lg font-semibold transition-colors hover:bg-muted disabled:opacity-40', size === 'sm' ? 'size-7' : 'size-9')
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-input bg-card" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onValueChange(clamp(value - step))} disabled={value <= min} aria-label={`Diminuir ${label}`}>
        −
      </button>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(',', '.'))
          if (!Number.isNaN(n)) onValueChange(clamp(n))
        }}
        aria-label={label}
        className={cn('tabular w-10 border-x border-input bg-transparent text-center text-sm font-semibold outline-none', size === 'sm' ? 'h-7' : 'h-9')}
      />
      <button type="button" className={btn} onClick={() => onValueChange(clamp(value + step))} disabled={value >= max} aria-label={`Aumentar ${label}`}>
        +
      </button>
    </div>
  )
}
