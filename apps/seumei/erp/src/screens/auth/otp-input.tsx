'use client'

import { useRef } from 'react'
import { cn } from '@matriz/react-utils'

const LENGTH = 6

export function OtpInput({
  value,
  onChange,
  onComplete,
  invalid,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  onComplete: (v: string) => void
  invalid?: boolean
  disabled?: boolean
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '')

  const commit = (next: string, focusAt: number) => {
    const clean = next.replace(/\D/g, '').slice(0, LENGTH)
    onChange(clean)
    refs.current[Math.min(focusAt, LENGTH - 1)]?.focus()
    if (clean.length === LENGTH) onComplete(clean)
  }

  return (
    <div className={cn('flex w-full justify-between gap-2 sm:gap-3', invalid && 'animate-[otp-shake_0.4s]')} role="group" aria-label="Código de 6 números">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Dígito ${i + 1}`}
          aria-invalid={invalid || undefined}
          maxLength={LENGTH}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, '')
            if (!typed) return
            if (typed.length > 1) return commit(value.slice(0, i) + typed, i + typed.length)
            const arr = digits.slice()
            arr[i] = typed
            commit(arr.join(''), i + 1)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault()
              const arr = digits.slice()
              if (arr[i]) arr[i] = ''
              else if (i > 0) arr[i - 1] = ''
              onChange(arr.join('').slice(0, LENGTH))
              if (!digits[i] && i > 0) refs.current[i - 1]?.focus()
            } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
            else if (e.key === 'ArrowRight' && i < LENGTH - 1) refs.current[i + 1]?.focus()
          }}
          onPaste={(e) => {
            e.preventDefault()
            commit(e.clipboardData.getData('text'), LENGTH - 1)
          }}
          className={cn(
            'aspect-[4/5] w-full min-w-0 rounded-2xl border bg-card text-center font-mono text-2xl font-semibold text-foreground outline-none transition-all sm:text-3xl',
            'focus:border-primary focus:ring-4 focus:ring-primary/20',
            d ? 'border-primary/60 shadow-[0_0_0_1px_var(--primary)_inset]' : 'border-border',
            invalid && 'border-destructive focus:border-destructive focus:ring-destructive/20',
            disabled && 'opacity-60',
          )}
        />
      ))}
    </div>
  )
}
