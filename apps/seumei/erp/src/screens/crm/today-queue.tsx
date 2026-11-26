'use client'

import { ArrowRight, Check, CheckCircle2, Clock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import { erpActions, KIND_LABEL, rankActions, type TodayItem, type TodayUrgency, todayQueue, URGENCY_META } from '@/domain/crm/today'
import { customerRefsFromErp, erpSignalsFromErp } from '@/adapters/erp-crm-port'
import { useCrmMaybe } from '@/mocks/crm-store'
import { useErp, useNow } from '@/mocks/store'
import { Badge, Button } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

const TONE: Record<TodayUrgency, 'danger' | 'warning' | 'info' | 'neutral'> = { late: 'danger', now: 'warning', today: 'info', cold: 'neutral' }

/** CRM + ERP signals ranked into one list. Works without the CRM module (ERP signals only). */
export function useTodayActions(): TodayItem[] {
  const erp = useErp()
  const crm = useCrmMaybe()
  const now = useNow()
  return useMemo(() => {
    const refs = customerRefsFromErp(erp)
    const crmItems = crm ? todayQueue(crm, now, (id) => refs.find((c) => c.id === id)?.name ?? 'cliente') : []
    return [...crmItems, ...erpActions(erpSignalsFromErp(erp), now)]
  }, [erp, crm, now])
}

export interface TodayQueueListProps {
  items: readonly TodayItem[]
  /** Show only the first N (Início). */
  limit?: number
  nameOf?: (memberId: string) => string
  className?: string
}

/**
 * Keyboard-first list: J/K move, Enter does the action, E marks done for today, S snoozes to the end.
 * Done/snoozed live in this session only (honest: they come back if still pending tomorrow).
 */
export function TodayQueueList({ items, limit, nameOf, className }: TodayQueueListProps) {
  const router = useRouter()
  const [done, setDone] = useState<Set<string>>(() => new Set())
  const [snoozed, setSnoozed] = useState<Set<string>>(() => new Set())
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLLIElement | null)[]>([])
  const ranked = rankActions(items, { done, snoozed })
  const visible = limit ? ranked.slice(0, limit) : ranked

  const focus = (i: number) => {
    const next = Math.max(0, Math.min(visible.length - 1, i))
    setActive(next)
    refs.current[next]?.focus()
  }
  const markDone = (key: string) => setDone((s) => new Set(s).add(key))
  const snooze = (key: string) => setSnoozed((s) => new Set(s).add(key))

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const item = visible[active]
    const k = e.key.toLowerCase()
    if (k === 'j' || e.key === 'ArrowDown') {
      e.preventDefault()
      focus(active + 1)
    } else if (k === 'k' || e.key === 'ArrowUp') {
      e.preventDefault()
      focus(active - 1)
    } else if (e.key === 'Enter' && item) {
      e.preventDefault()
      router.push(item.href)
    } else if (k === 'e' && item) {
      e.preventDefault()
      markDone(item.key)
    } else if (k === 's' && item) {
      e.preventDefault()
      snooze(item.key)
    }
  }

  if (visible.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
        Nada pendente agora. Bom trabalho.
      </p>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <ul role="listbox" aria-label="Próximas ações" aria-activedescendant={visible[active] ? `today-${visible[active].key}` : undefined} className="flex flex-col" onKeyDown={onKeyDown}>
        {visible.map((i, idx) => (
          <li
            key={i.key}
            id={`today-${i.key}`}
            ref={(el) => {
              refs.current[idx] = el
            }}
            role="option"
            aria-selected={idx === active}
            tabIndex={idx === active ? 0 : -1}
            onFocus={() => setActive(idx)}
            className={cn('flex flex-wrap items-center gap-3 border-t border-border px-2 py-3 outline-none first:border-t-0 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring', snoozed.has(i.key) && 'opacity-60')}
          >
            <Badge tone={TONE[i.urgency]}>{KIND_LABEL[i.kind]}</Badge>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{i.title}</span>
              <span className="text-xs text-muted-foreground">
                <span className="sr-only">{URGENCY_META[i.urgency].label}. Motivo: </span>
                {i.reason}
                {nameOf && ` · ${i.ownerId ? nameOf(i.ownerId) : 'Sem responsável'}`}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <Button size="sm" variant="ghost" aria-label={`Adiar: ${i.title}`} title="Adiar (S)" onClick={() => snooze(i.key)} icon={<Clock aria-hidden="true" />} />
              <Button size="sm" variant="ghost" aria-label={`Feito: ${i.title}`} title="Feito (E)" onClick={() => markDone(i.key)} icon={<Check aria-hidden="true" />} />
              <Button size="sm" variant="secondary" onClick={() => router.push(i.href)} icon={<ArrowRight aria-hidden="true" />}>
                {i.action}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <p className="hidden text-xs text-muted-foreground sm:block">
        <kbd className="font-mono">J</kbd>/<kbd className="font-mono">K</kbd> navegar · <kbd className="font-mono">Enter</kbd> fazer · <kbd className="font-mono">E</kbd> feito · <kbd className="font-mono">S</kbd> adiar
      </p>
    </div>
  )
}
