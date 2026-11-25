'use client'

import { ImagePlus, Loader2, type LucideIcon, Trash2 } from 'lucide-react'
import { ChoiceCard } from './choice-card'
import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useId, useRef, useState } from 'react'
import type { AssetRef } from '@/domain/onboarding/contracts'
import { ACCEPTED_IMAGE_TYPES, fileToImageUrl } from '@/adapters/images'
import { EASE } from '@matriz/tokens'
import { cn } from '@matriz/react-utils'

export type Requirement = 'required' | 'optional' | 'recommended'

const REQUIREMENT_LABEL: Record<Requirement, string> = {
  required: 'Obrigatório',
  optional: 'Opcional',
  recommended: 'Recomendado',
}

export function RequirementBadge({ requirement, className }: { requirement: Requirement; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold leading-none tracking-wide',
        requirement === 'required' && 'bg-foreground text-background',
        requirement === 'recommended' && 'border border-primary bg-primary text-primary-foreground',
        requirement === 'optional' && 'border border-dashed border-muted-foreground/60 text-muted-foreground',
        className,
      )}
    >
      {REQUIREMENT_LABEL[requirement]}
    </span>
  )
}

const inputBase =
  'w-full rounded-xl border border-border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-destructive'

interface FieldShellProps {
  id: string
  label: string
  requirement: Requirement
  hint?: string
  error?: string
  counter?: { value: number; max: number }
  children: ReactNode
}

function FieldShell({ id, label, requirement, hint, error, counter, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <span className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            {label}
          </label>
          <RequirementBadge requirement={requirement} />
        </span>
        {counter && (
          <span
            className={cn('text-xs tabular-nums text-muted-foreground', counter.value > counter.max && 'font-medium text-destructive')}
            aria-hidden="true"
          >
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.p
            key="error"
            id={`${id}-error`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-sm font-medium text-destructive"
            role="alert"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p key="hint" id={`${id}-hint`} initial={false} className="text-sm leading-relaxed text-muted-foreground">
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

interface TextFieldProps extends Omit<FieldShellProps, 'children' | 'counter'> {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  prefix?: string
  autoFocus?: boolean
  inputMode?: 'text' | 'numeric' | 'url' | 'decimal' | 'tel' | 'email'
  autoComplete?: string
  size?: 'lg' | 'md'
}

export function TextField({
  value,
  onChange,
  placeholder,
  maxLength,
  prefix,
  autoFocus,
  inputMode,
  autoComplete = 'off',
  size = 'md',
  ...shell
}: TextFieldProps) {
  const describedBy = shell.error ? `${shell.id}-error` : shell.hint ? `${shell.id}-hint` : undefined
  return (
    <FieldShell {...shell} counter={maxLength ? { value: value.length, max: maxLength } : undefined}>
      <div className="flex items-stretch">
        {prefix && (
          <span className="flex items-center rounded-l-xl border border-r-0 border-border bg-muted px-3 text-sm text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          id={shell.id}
          name={shell.id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          inputMode={inputMode}
          autoComplete={autoComplete}
          spellCheck={false}
          required={shell.requirement === 'required'}
          aria-invalid={Boolean(shell.error)}
          aria-describedby={describedBy}
          className={cn(
            inputBase,
            prefix && 'rounded-l-none',
            size === 'lg' && 'font-display text-2xl font-semibold tracking-tight md:text-3xl',
          )}
        />
      </div>
    </FieldShell>
  )
}

export function TextAreaField({
  value,
  onChange,
  placeholder,
  maxLength,
  ...shell
}: Omit<TextFieldProps, 'prefix' | 'size' | 'inputMode'>) {
  const describedBy = shell.error ? `${shell.id}-error` : shell.hint ? `${shell.id}-hint` : undefined
  return (
    <FieldShell {...shell} counter={maxLength ? { value: value.length, max: maxLength } : undefined}>
      <textarea
        id={shell.id}
        name={shell.id}
        value={value}
        rows={3}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={shell.requirement === 'required'}
        aria-invalid={Boolean(shell.error)}
        aria-describedby={describedBy}
        className={cn(inputBase, 'resize-none leading-relaxed')}
      />
    </FieldShell>
  )
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  ...shell
}: Omit<FieldShellProps, 'children' | 'counter'> & {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <FieldShell {...shell}>
      <select
        id={shell.id}
        name={shell.id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={cn(inputBase, 'appearance-none pr-10')}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}

interface ChoiceOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  hint?: string
  visual?: ReactNode
  badge?: ReactNode
}

interface ChoiceGridProps<T extends string> {
  name: string
  legend: string
  requirement: Requirement
  options: ChoiceOption<T>[]
  error?: string
  hint?: string
  columns?: 1 | 2 | 3
  srOnlyLegend?: boolean
  dense?: boolean
}

type SingleProps<T extends string> = ChoiceGridProps<T> & { multiple?: false; value: T | null; onChange: (v: T) => void }
type MultiProps<T extends string> = ChoiceGridProps<T> & { multiple: true; value: T[]; onChange: (v: T[]) => void }

export function ChoiceGrid<T extends string>(props: SingleProps<T> | MultiProps<T>) {
  const { name, legend, requirement, options, error, hint, columns = 2, srOnlyLegend, dense } = props
  const isSelected = (v: T) => (props.multiple ? props.value.includes(v) : props.value === v)
  const toggle = (v: T) => {
    if (props.multiple) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v])
    } else {
      props.onChange(v)
    }
  }

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}>
      <legend className="mb-3 flex w-full flex-wrap items-center gap-2">
        <span className={cn('text-sm font-medium text-foreground', srOnlyLegend && 'sr-only')}>{legend}</span>
        <RequirementBadge requirement={requirement} />
        {props.multiple && <span className="text-sm text-muted-foreground">Pode marcar mais de um</span>}
      </legend>
      <div className={cn('grid gap-3', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 xl:grid-cols-3')}>
        {options.map((option, i) => (
          <ChoiceCard
            key={option.value}
            type={props.multiple ? 'checkbox' : 'radio'}
            name={name}
            value={option.value}
            checked={isSelected(option.value)}
            onChange={() => toggle(option.value)}
            label={option.label}
            hint={option.hint}
            icon={option.icon}
            visual={option.visual}
            badge={option.badge}
            dense={dense}
            index={i}
          />
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-sm leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </fieldset>
  )
}

export function ToggleRow({
  id,
  label,
  hint,
  checked,
  onChange,
  requirement = 'optional',
}: {
  id: string
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
  requirement?: Requirement
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-sm font-medium">
            {label}
          </label>
          <RequirementBadge requirement={requirement} />
        </span>
        {hint && <p className="text-sm leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-border transition-colors',
          checked ? 'bg-primary' : 'bg-muted',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
          className={cn('block size-5 rounded-full bg-foreground', checked ? 'ml-5' : 'ml-0.5')}
        />
        <span className="sr-only">{checked ? 'Ativado' : 'Desativado'}</span>
      </button>
    </div>
  )
}

export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-dashed border-border p-4 open:border-solid open:bg-card">
      <summary className="cursor-pointer list-none text-sm font-medium marker:hidden">
        <span className="flex items-center justify-between">
          {title}
          <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">
            +
          </span>
        </span>
      </summary>
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </details>
  )
}

/** Single-image upload bound to the asset contract (company logo, store hero). */
export function ImageField({
  id,
  label,
  requirement,
  hint,
  value,
  onChange,
  error,
  aspect = 'square',
  size = 'md',
  altFallback,
}: {
  id: string
  label: string
  requirement: Requirement
  hint?: string
  value: AssetRef | null
  onChange: (value: AssetRef | null) => void
  error?: string
  aspect?: 'square' | 'wide'
  size?: 'md' | 'lg'
  altFallback: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const describedId = useId()

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setLocalError(null)
    try {
      const url = await fileToImageUrl(file, aspect === 'square' ? 512 : 1280)
      onChange({ url, alt: value?.alt || altFallback })
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Não conseguimos ler essa imagem.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const shownError = localError ?? error
  return (
    <div className="flex flex-col gap-2">
      <span className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <RequirementBadge requirement={requirement} />
      </span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void handleFile(e.dataTransfer.files[0])
          }}
          aria-describedby={describedId}
          className={cn(
            'group relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-card transition-colors hover:border-primary/50',
            aspect === 'square' ? (size === 'lg' ? 'size-32' : 'size-20') : 'aspect-[16/9] w-40',
            value && 'border-solid border-primary',
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {busy ? (
              <motion.span key="busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              </motion.span>
            ) : value ? (
              <motion.img
                key={value.url.slice(-24)}
                src={value.url}
                alt={value.alt || altFallback}
                initial={{ opacity: 0, scale: 1.1 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="absolute inset-0 size-full object-contain p-1"
              />
            ) : (
              <motion.span key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-muted-foreground group-hover:text-foreground">
                <ImagePlus className="size-6" aria-hidden="true" />
              </motion.span>
            )}
          </AnimatePresence>
          <span className="sr-only">{value ? 'Trocar imagem' : 'Enviar imagem'}</span>
        </button>
        <div className="flex flex-col items-start gap-2">
          <p id={describedId} className="text-sm leading-relaxed text-muted-foreground">
            {hint ?? 'PNG, JPG ou WebP. Arraste ou clique para enviar.'}
          </p>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-destructive hover:underline"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remover
            </button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      {shownError && (
        <p className="text-sm font-medium text-destructive" role="alert">
          {shownError}
        </p>
      )}
    </div>
  )
}
