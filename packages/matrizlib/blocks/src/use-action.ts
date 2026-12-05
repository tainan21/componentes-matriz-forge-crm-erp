'use client'

import { useCallback, useRef, useState } from 'react'
import { useToast, type ToastAction } from './toast'

type Message<T> = string | ((value: T) => string)

export interface UseActionOptions<TArgs extends unknown[], TResult> {
  /** Toast title shown while running. Omit for fast actions (button spinner is enough). */
  pending?: string
  success?: Message<TResult>
  successDescription?: Message<TResult>
  error?: string | ((error: unknown) => string)
  /** Adds "Desfazer" to the success toast. */
  undo?: (result: TResult, ...args: TArgs) => void | Promise<void>
  /** Adds a secondary action to the success toast, e.g. "Ver pedido". */
  view?: (result: TResult) => ToastAction
  onSuccess?: (result: TResult) => void
}

function resolve<T>(m: Message<T> | undefined, v: T): string | undefined {
  return typeof m === 'function' ? m(v) : m
}

function errorText(error: unknown): string | undefined {
  return error instanceof Error && error.message ? error.message : undefined
}

/**
 * Every button answers: blocks double submits, exposes `running` for the Button `loading` prop,
 * and reports success / error (with retry) / undo through the shared toast stack.
 */
export function useAction<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => TResult | Promise<TResult>,
  options: UseActionOptions<TArgs, TResult> = {},
) {
  const { toast, update } = useToast()
  const [running, setRunning] = useState(false)
  const inFlight = useRef(false)
  const opts = useRef(options)
  opts.current = options
  const fnRef = useRef(fn)
  fnRef.current = fn

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (inFlight.current) return undefined
      inFlight.current = true
      setRunning(true)
      const o = opts.current
      const toastId = o.pending ? toast({ title: o.pending, tone: 'loading' }) : undefined
      const show = (input: Parameters<typeof toast>[0]) => (toastId ? update(toastId, input) : toast(input))
      try {
        const result = await fnRef.current(...args)
        const title = resolve(o.success, result)
        if (title) {
          show({
            title,
            description: resolve(o.successDescription, result),
            tone: 'success',
            action: o.undo
              ? {
                  label: 'Desfazer',
                  onClick: () => {
                    void Promise.resolve(o.undo!(result, ...args)).then(() => toast({ title: 'Alteração desfeita', tone: 'info' }))
                  },
                }
              : undefined,
            secondaryAction: o.view?.(result),
          })
        } else if (toastId) {
          update(toastId, { title: 'Concluído', tone: 'success' })
        }
        o.onSuccess?.(result)
        return result
      } catch (error) {
        const title = typeof o.error === 'function' ? o.error(error) : (o.error ?? 'Não foi possível concluir')
        show({
          title,
          description: errorText(error),
          tone: 'error',
          action: { label: 'Tentar novamente', onClick: () => void run(...args) },
        })
        return undefined
      } finally {
        inFlight.current = false
        setRunning(false)
      }
    },
    [toast, update],
  )

  return { run, running }
}
