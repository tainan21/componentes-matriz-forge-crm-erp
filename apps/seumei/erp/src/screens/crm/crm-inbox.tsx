'use client'

import { CheckCircle2, Clock3, ExternalLink, Info, MessageCircle, PanelRight, Pin, PinOff, PlugZap, RotateCcw, Smartphone } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { messageTemplatesFromErp } from '@/adapters/erp-crm-port'
import type { ChatMessage, Conversation, CustomerRef } from '@/domain/crm/contracts'
import { STAGE_META } from '@/domain/crm/contracts'
import {
  type ChannelHealth,
  CONVERSATION_STATUS_LABEL,
  INBOX_FILTERS,
  type InboxFilter,
  inboxCounts,
  matchesInboxFilter,
  messagesOf,
  serviceWindow,
  sortConversations,
  templateBlockReason,
  windowLabel,
} from '@/domain/crm/conversations'
import { customerSummary } from '@/domain/crm/pipeline'
import { TEMPLATE_CATEGORY_META } from '@/domain/messaging/templates'
import { dayKey, fmtDateLong, fmtTime, fmtWeekday, money } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useErp, useNow } from '@/mocks/store'
import { useConnectors } from '@/screens/suite/use-connectors'
import { useExperience } from '@/screens/suite/experience'
import { ChatThread, Composer, ContextPanel, ConversationList, type ConversationListItem, DaySeparator, Drawer, MessageBubble, ThreadBackLink, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, EmptyState, Select } from '@matriz/primitives'
import { cn, MzLink, useMediaQuery } from '@matriz/react-utils'
import { useCustomerRefs, useMembers } from './crm-dialogs'

const BASE = '/crm/inbox'

/** Inbox height = viewport minus the top bar (and the bottom nav on phones). */
const FRAME = 'h-[calc(100dvh-3.5rem-4.25rem)] md:h-[calc(100dvh-3.5rem)]'

function chatTime(iso: string, now: number): string {
  const today = dayKey(now)
  const day = dayKey(iso)
  if (day === today) return fmtTime(iso)
  if (day === dayKey(now - 86_400_000)) return 'Ontem'
  if (now - Date.parse(iso) < 6 * 86_400_000) return fmtWeekday(iso)
  return fmtDateLong(iso)
}

function dayLabel(iso: string, now: number): string {
  const day = dayKey(iso)
  if (day === dayKey(now)) return 'Hoje'
  if (day === dayKey(now - 86_400_000)) return 'Ontem'
  return fmtDateLong(iso)
}

/** WhatsApp health from the ONE installation registry: error/paused = messages cannot leave. */
function useChannel(): { health: ChannelHealth; installed: boolean; state: string } {
  const s = useConnectors().of('whatsapp')
  return { health: s.state === 'error' || s.state === 'paused' ? 'down' : 'ok', installed: s.installed, state: s.state }
}

export function CrmInbox({ conversationId }: { conversationId?: string }) {
  const crm = useCrmMaybe()
  const customers = useCustomerRefs()
  const { me, nameOf } = useMembers()
  const now = useNow(30_000)
  const [filter, setFilter] = useState<InboxFilter>('open')
  const [query, setQuery] = useState('')

  const byId = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers])
  if (!crm) return null
  const conversations = crm.conversations ?? []
  const counts = inboxCounts(conversations, me)
  const q = query.trim().toLowerCase()
  const visible = sortConversations(conversations).filter((c) => matchesInboxFilter(c, filter, me) && (!q || (byId.get(c.customerId)?.name ?? '').toLowerCase().includes(q) || c.preview.toLowerCase().includes(q)))
  const lastStatus = (c: Conversation) => (c.lastDirection === 'out' ? (messagesOf(crm, c.id).filter((m) => m.direction === 'out').at(-1)?.status ?? null) : null)

  const items: ConversationListItem[] = visible.map((c) => {
    const w = serviceWindow(c, now)
    return {
      id: c.id,
      href: `${BASE}/${c.id}`,
      name: byId.get(c.customerId)?.name ?? 'Cliente removido do ERP',
      preview: c.preview || 'Sem mensagens',
      time: chatTime(c.lastMessageAt, now),
      timeISO: c.lastMessageAt,
      unread: c.unread,
      pinned: c.pinned,
      lastStatus: lastStatus(c),
      meta: (
        <>
          <span className={cn('size-1.5 shrink-0 rounded-full', w.open ? 'bg-success' : 'bg-muted-foreground/50')} aria-hidden="true" />
          <span className="truncate">{`${w.open ? 'Janela aberta' : 'Janela fechada'} · ${c.assigneeId ? nameOf(c.assigneeId) : 'Sem dono'}`}</span>
        </>
      ),
    }
  })

  const selected = conversationId ? conversations.find((c) => c.id === conversationId) : undefined

  return (
    <div className={cn('flex min-h-0 overflow-hidden', FRAME)}>
      <div className={cn('w-full shrink-0 flex-col border-r border-border bg-card md:flex md:w-80 lg:w-96', conversationId ? 'hidden' : 'flex')}>
        <InboxHeader total={counts.open} />
        <ConversationList
          items={items}
          selectedId={conversationId}
          label="Conversas"
          search={{ value: query, onChange: setQuery, placeholder: 'Buscar por cliente ou mensagem' }}
          filters={INBOX_FILTERS.map((f) => ({ id: f.id, label: f.label, count: counts[f.id] }))}
          activeFilter={filter}
          onFilter={(id) => setFilter(id as InboxFilter)}
          empty={<ListEmpty hasAny={conversations.length > 0} />}
          className="min-h-0 flex-1"
        />
      </div>
      <div className={cn('min-w-0 flex-1', conversationId ? 'flex' : 'hidden md:flex')}>
        {conversationId ? (
          selected ? (
            <ConversationView key={selected.id} conversation={selected} customer={byId.get(selected.customerId) ?? null} />
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState icon={MessageCircle} title="Conversa não encontrada" description="Ela pode ter sido removida ou o link está incompleto." action={<MzLink href={BASE} className="text-sm font-semibold underline underline-offset-4">Ver todas as conversas</MzLink>} />
            </div>
          )
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-chat-bg p-6 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-card shadow-elev-1">
              <MessageCircle className="size-6 text-muted-foreground" aria-hidden="true" />
            </span>
            <p className="font-medium">Escolha uma conversa</p>
            <p className="max-w-xs text-pretty text-sm leading-relaxed text-muted-foreground">As respostas de campanhas do ERP também chegam aqui, para o responsável pelo cliente.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function InboxHeader({ total }: { total: number }) {
  const channel = useChannel()
  return (
    <div className="flex flex-col gap-2 border-b border-border px-3 pb-2 pt-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-lg font-bold tracking-tight">Conversas</h1>
        <Badge tone="simulation" className="xl:hidden">
          Demonstrativo
        </Badge>
      </div>
      {channel.health === 'down' ? (
        <p className="flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-foreground" role="alert">
          <PlugZap className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden="true" />
          <span>
            {'O WhatsApp está com problema. As mensagens ficam guardadas com "Tentar de novo". '}
            <MzLink href="/erp/apps/whatsapp" className="font-semibold underline underline-offset-2">
              Ver conexão
            </MzLink>
          </span>
        </p>
      ) : !channel.installed ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed">
          <Smartphone className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {'Conversas de exemplo. '}
            <MzLink href="/erp/apps/whatsapp" className="font-semibold underline underline-offset-2">
              Conecte o WhatsApp
            </MzLink>
            {' para receber as reais.'}
          </span>
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{`${total} aberta${total === 1 ? '' : 's'} no WhatsApp`}</p>
      )}
    </div>
  )
}

function ListEmpty({ hasAny }: { hasAny: boolean }) {
  return (
    <div className="p-4">
      <EmptyState
        icon={MessageCircle}
        title={hasAny ? 'Nada neste filtro' : 'Nenhuma conversa ainda'}
        description={hasAny ? 'Troque o filtro ou limpe a busca.' : 'Quando um cliente mandar mensagem no WhatsApp, ela aparece aqui.'}
        action={
          hasAny ? undefined : (
            <MzLink href="/erp/apps/whatsapp" className="text-sm font-semibold underline underline-offset-4">
              Conectar o WhatsApp
            </MzLink>
          )
        }
      />
    </div>
  )
}

/* ---------- Thread ---------- */

function ConversationView({ conversation: c, customer }: { conversation: Conversation; customer: CustomerRef | null }) {
  const crm = useCrmMaybe()
  const erp = useErp()
  const actions = useCrmActions()
  const { nameOf } = useMembers()
  const { snapshot } = useExperience()
  const { toast } = useToast()
  const channel = useChannel()
  const now = useNow(30_000)
  const wide = useMediaQuery('(min-width: 1280px)')
  const [panel, setPanel] = useState(true)
  const [sheet, setSheet] = useState(false)
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'reply' | 'note'>('reply')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (c.unread > 0) actions?.markConversationRead(c.id)
  }, [c.id, c.unread, actions])

  if (!crm || !actions) return null
  const messages = messagesOf(crm, c.id)
  const w = serviceWindow(c, now)
  const name = customer?.name ?? 'Cliente removido do ERP'
  const vars = { nome: customer?.name, empresa: snapshot.company.name }
  const templates = messageTemplatesFromErp(erp, snapshot.setup.businessType)
    .filter((t) => t.status !== 'rejected')
    .map((t) => ({
      id: t.id,
      name: t.name,
      category: TEMPLATE_CATEGORY_META[t.category].label,
      preview: t.body.replace(/\{nome\}/g, (customer?.name ?? 'cliente').split(' ')[0]).replace(/\{empresa\}/g, snapshot.company.name),
      disabledReason: templateBlockReason(t, customer?.consentMarketing ?? null),
      source: t,
    }))

  const report = (r: { ok: true } | { ok: false; message: string }) => {
    if (r.ok) return true
    toast({ title: r.message, tone: 'error' })
    return false
  }

  const send = () => {
    const r = actions.sendText({ conversationId: c.id, text, note: mode === 'note' }, channel.health)
    if (r.ok) {
      setText('')
      setError(null)
    } else setError(r.message)
  }

  const pickTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id)
    if (!t) return
    report(actions.sendTemplate({ conversationId: c.id, template: t.source, vars, consentMarketing: customer?.consentMarketing ?? null }, channel.health))
  }

  const details = <ConversationDetails conversation={c} customer={customer} />

  return (
    <div className="flex min-w-0 flex-1">
      <ChatThread
        className="min-w-0 flex-1"
        scrollKey={messages.length}
        header={
          <>
            <ThreadBackLink href={BASE} />
            <Avatar name={name} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col">
              <h1 className="truncate text-sm font-semibold">{name}</h1>
              <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                <span className={cn('size-1.5 shrink-0 rounded-full', w.open ? 'bg-success' : 'bg-muted-foreground/50')} aria-hidden="true" />
                {`${windowLabel(w)} · ${CONVERSATION_STATUS_LABEL[c.status]}`}
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => actions.togglePin(c.id)} aria-label={c.pinned ? 'Desafixar conversa' : 'Fixar conversa'} aria-pressed={c.pinned}>
              {c.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            </Button>
            {c.status === 'closed' ? (
              <Button variant="secondary" size="sm" icon={<RotateCcw aria-hidden="true" />} onClick={() => actions.setConversationStatus(c.id, 'open')}>
                Reabrir
              </Button>
            ) : (
              <Button variant="secondary" size="sm" icon={<CheckCircle2 aria-hidden="true" />} onClick={() => actions.setConversationStatus(c.id, 'closed')}>
                <span className="hidden sm:inline">Resolver</span>
                <span className="sr-only sm:hidden">Resolver</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => (wide ? setPanel((p) => !p) : setSheet(true))}
              aria-label="Dados do cliente"
              aria-expanded={wide ? panel : sheet}
            >
              <PanelRight aria-hidden="true" />
            </Button>
          </>
        }
        composer={
          <Composer
            value={text}
            onChange={(v) => {
              setText(v)
              if (error) setError(null)
            }}
            onSend={send}
            mode={mode}
            onModeChange={setMode}
            windowOpen={w.open}
            templates={templates}
            onPickTemplate={pickTemplate}
            error={error}
          />
        }
      >
        {messages.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda.</li>}
        {messages.map((m, i) => (
          <MessageRow key={m.id} m={m} prev={messages[i - 1]} now={now} authorName={m.authorId ? nameOf(m.authorId) : null} onRetry={() => report(actions.retryMessage(m.id, channel.health))} />
        ))}
      </ChatThread>
      {wide && panel && (
        <div className="w-80 shrink-0 border-l border-border">
          <ContextPanel title="Dados do cliente" onClose={() => setPanel(false)}>
            {details}
          </ContextPanel>
        </div>
      )}
      {!wide && (
        <Drawer open={sheet} onOpenChange={setSheet} title="Dados do cliente" width="sm">
          {details}
        </Drawer>
      )}
    </div>
  )
}

function MessageRow({ m, prev, now, authorName, onRetry }: { m: ChatMessage; prev?: ChatMessage; now: number; authorName: string | null; onRetry: () => void }) {
  const newDay = !prev || dayKey(prev.at) !== dayKey(m.at)
  return (
    <>
      {newDay && <DaySeparator label={dayLabel(m.at, now)} />}
      <MessageBubble direction={m.direction} text={m.text} time={fmtTime(m.at)} timeISO={m.at} status={m.status} authorName={m.direction === 'in' ? null : authorName} templateName={m.templateName} failureReason={m.failureReason} onRetry={onRetry} />
    </>
  )
}

/* ---------- Context ---------- */

function ConversationDetails({ conversation: c, customer }: { conversation: Conversation; customer: CustomerRef | null }) {
  const crm = useCrmMaybe()
  const actions = useCrmActions()
  const { members } = useMembers()
  const now = useNow(30_000)
  if (!crm || !actions) return null
  const summary = customerSummary(crm, c.customerId)
  const w = serviceWindow(c, now)
  const consent = customer?.consentMarketing
  const ltv = summary.ltvCents ?? customer?.totalCents ?? 0
  const orders = crm.customerFacts?.[c.customerId]?.orderCount ?? customer?.orderCount ?? 0

  return (
    <>
      <section className="flex flex-col items-center gap-2 text-center">
        <Avatar name={customer?.name ?? '?'} size="lg" />
        <div>
          <p className="font-semibold">{customer?.name ?? 'Cliente removido do ERP'}</p>
          <p className="text-sm text-muted-foreground">{customer?.phone ?? 'Sem telefone no cadastro'}</p>
        </div>
        <Badge tone={consent === true ? 'success' : consent === false ? 'danger' : 'neutral'}>{consent === true ? 'Aceita marketing' : consent === false ? 'Não aceita marketing' : 'Marketing: nunca perguntado'}</Badge>
      </section>

      <section className="flex flex-col gap-1.5 rounded-xl bg-muted p-3 text-sm">
        <p className="flex items-center gap-1.5 font-medium">
          <Clock3 className="size-4" aria-hidden="true" />
          {windowLabel(w)}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">{w.open ? 'Pode responder livremente até a janela fechar.' : 'Fora da janela, só modelos aprovados no ERP podem ser enviados.'}</p>
      </section>

      <section className="flex flex-col gap-2">
        <label htmlFor={`assign-${c.id}`} className="text-xs font-semibold text-muted-foreground">
          Responsável
        </label>
        <Select id={`assign-${c.id}`} size="sm" value={c.assigneeId ?? ''} onChange={(e) => actions.assignConversation(c.id, e.target.value || null)} placeholder="Sem dono" options={members.map((m) => ({ value: m.id, label: m.name }))} />
        {c.status !== 'closed' && (
          <Button size="sm" variant="ghost" onClick={() => actions.setConversationStatus(c.id, c.status === 'pending' ? 'open' : 'pending')}>
            {c.status === 'pending' ? 'Tirar de pendente' : 'Marcar como pendente'}
          </Button>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-muted-foreground">Compras (do ERP)</h3>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl border border-border p-2.5">
            <dt className="text-xs text-muted-foreground">Total gasto</dt>
            <dd className="font-semibold tabular-nums">{money(ltv)}</dd>
          </div>
          <div className="rounded-xl border border-border p-2.5">
            <dt className="text-xs text-muted-foreground">Pedidos</dt>
            <dd className="font-semibold tabular-nums">{orders}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-muted-foreground">Negócios abertos</h3>
        {summary.openDeals.length ? (
          <ul className="flex flex-col gap-1.5">
            {summary.openDeals.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 rounded-xl border border-border px-2.5 py-2 text-sm">
                <span className="min-w-0 truncate">{d.title}</span>
                <Badge tone="info">{STAGE_META[d.stage].label}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum negócio aberto.</p>
        )}
        {summary.nextTask && <p className="text-xs text-muted-foreground">{`Próxima tarefa: ${summary.nextTask.title}`}</p>}
      </section>

      <section className="flex flex-col gap-1.5 text-sm">
        <MzLink href={`/crm/customers/${c.customerId}`} className="inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline">
          <Info className="size-4" aria-hidden="true" />
          Abrir ficha do cliente
        </MzLink>
        <MzLink href={`/erp/customers/${c.customerId}`} className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          <ExternalLink className="size-4" aria-hidden="true" />
          Cadastro no ERP
        </MzLink>
      </section>

      <section className="flex flex-col gap-2 border-t border-border pt-4">
        <h3 className="text-xs font-semibold text-muted-foreground">Demonstração</h3>
        <Button size="sm" variant="secondary" onClick={() => actions.receiveInbound({ customerId: c.customerId, text: 'Oi! Ainda estou por aqui, consegue me ajudar?', at: new Date().toISOString() })}>
          Simular mensagem do cliente
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">Reabre a janela de 24 horas, como aconteceria com uma mensagem real.</p>
      </section>
    </>
  )
}
